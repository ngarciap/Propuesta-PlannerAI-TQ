from dataclasses import dataclass

import numpy as np
import pandas as pd
from sqlalchemy import Float, cast, delete, insert, select
from sqlalchemy.orm import Session

from modules.cargue.models import (
    DimLinea, DimMarca, DimMercado, DimPais, DimTipoVenta, Dimension, ESCENARIOS, FactMarca, FactMercado, FechaCargue,
)

DIMENSIONES: dict[str, type[Dimension]] = {
    "pais": DimPais, "linea": DimLinea, "mercado": DimMercado, "marca": DimMarca, "tipo_venta": DimTipoVenta,
}
LLAVE_MERCADO = ["periodo", "pais", "linea", "mercado", "tipo_venta"]
LLAVE_MARCA = [*LLAVE_MERCADO, "marca"]
PRODUCTO = ["linea", "mercado", "marca"]
MERCADO = {e: f"mercado_{e.lower()}" for e in ESCENARIOS if e != "EPM"}
MEDIDAS_MARCA = {
    **{("evacuacion", e): f"evacuacion_{e.lower()}" for e in MERCADO},
    ("colocacion", "REAL"): "colocacion_real", ("colocacion", "FCST"): "colocacion_fcst", ("colocacion", "EPM"): "epm_colocacion",
    ("inventario", "REAL"): "inventario_real",
}
MEDIDAS = [*MERCADO.values(), *MEDIDAS_MARCA.values()]
COLUMNAS = [*LLAVE_MARCA, "es_tq", *MEDIDAS]
MAXIMO = 10**14


class CargueInvalido(ValueError):
    def __init__(self, errores: list[str]):
        super().__init__(" ".join(errores))
        self.errores = errores


@dataclass
class Resumen:
    cargue_id: int
    filas_mercado: int
    filas_marca: int
    combinaciones_nuevas: list[tuple[str, str, str]]
    combinaciones_retiradas: list[tuple[str, str, str]]
    marcas_sin_mercado: int


def validar(df: pd.DataFrame) -> None:
    faltan = [c for c in COLUMNAS if c not in df]
    if faltan:
        raise CargueInvalido([f"Faltan columnas: {', '.join(faltan)}."])
    if df.empty:
        raise CargueInvalido(["No hay filas para cargar."])

    errores = []
    for c in LLAVE_MARCA:
        valores = df[c].drop_duplicates()
        if not all(isinstance(v, str) and v and v == v.strip() and len(v) <= 80 for v in valores):
            errores.append(f"«{c}» tiene valores vacíos, con espacios sobrantes, de más de 80 caracteres o que no son texto.")
        elif valores.str.casefold().duplicated().any():
            errores.append(f"«{c}» tiene el mismo nombre escrito con mayúsculas distintas.")
    if not pd.api.types.is_bool_dtype(df["es_tq"]):
        errores.append("«es_tq» debe ser verdadero o falso.")
    for c in MEDIDAS:
        if not pd.api.types.is_numeric_dtype(df[c]):
            errores.append(f"«{c}» no es numérica.")
        elif (df[c].abs() >= MAXIMO).any() or (c != "inventario_real" and (df[c] < 0).any()):
            errores.append(f"«{c}» tiene cifras negativas o fuera de rango.")
    if errores:
        raise CargueInvalido(errores)

    if not df["periodo"].str.fullmatch(r"[12]\d{3}-(0[1-9]|1[0-2])").all():
        errores.append("«periodo» debe tener el formato AAAA-MM.")
    if df.duplicated(LLAVE_MARCA).any():
        errores.append("Hay filas repetidas para el mismo periodo, país, línea, mercado, marca y tipo de venta.")
    if (df.groupby("marca")["es_tq"].nunique() > 1).any():
        errores.append("Hay marcas que aparecen como TQ y como competencia.")
    if (df.groupby(LLAVE_MERCADO)[list(MERCADO.values())].nunique() > 1).any(axis=None):
        errores.append("Hay mercados con cifras distintas entre sus marcas.")
    if errores:
        raise CargueInvalido(errores)


def _hechos(df: pd.DataFrame) -> tuple[pd.DataFrame, pd.DataFrame]:
    mercados = df.groupby(LLAVE_MERCADO)[list(MERCADO.values())].first().rename(columns={c: e for e, c in MERCADO.items()})
    mercados = mercados.rename_axis(columns="escenario").stack().dropna().rename("tamano").reset_index()

    partes = []
    for escenario in ESCENARIOS:
        parte = df[LLAVE_MARCA].assign(escenario=escenario)
        for medida in ("evacuacion", "colocacion", "inventario"):
            columna = MEDIDAS_MARCA.get((medida, escenario))
            parte[medida] = df[columna].astype(float) if columna else np.nan
        # La fila se guarda aunque la marca no tenga cifras: es lo único que dice que la marca está en ese mercado.
        presente = parte[["evacuacion", "colocacion", "inventario"]].notna().any(axis=1)
        if escenario in MERCADO:
            presente |= df[MERCADO[escenario]].notna()
        partes.append(parte[presente])
    return mercados, pd.concat(partes, ignore_index=True)


def _guardar_dimensiones(db: Session, df: pd.DataFrame) -> dict[str, dict[str, int]]:
    ids = {}
    for columna, modelo in DIMENSIONES.items():
        filas = {f.nombre.casefold(): f for f in db.scalars(select(modelo))}
        for nombre in sorted(df[columna].unique()):
            fila = filas.setdefault(nombre.casefold(), modelo())
            fila.nombre = nombre
            if modelo is DimMarca:
                fila.es_tq = bool(df.loc[df["marca"] == nombre, "es_tq"].iloc[0])
            db.add(fila)
        db.flush()
        ids[columna] = {f.nombre: f.id for f in filas.values()}
    return ids


def _combinaciones(db: Session) -> set[tuple[str, str, str]]:
    consulta = (
        select(DimLinea.nombre, DimMercado.nombre, DimMarca.nombre).distinct().select_from(FactMarca)
        .join(DimLinea, DimLinea.id == FactMarca.linea_id).join(DimMercado, DimMercado.id == FactMarca.mercado_id)
        .join(DimMarca, DimMarca.id == FactMarca.marca_id)
    )
    return {tuple(fila) for fila in db.execute(consulta)}


def _insertar(db: Session, modelo: type, hechos: pd.DataFrame, ids: dict[str, dict[str, int]], cargue_id: int) -> None:
    for columna in DIMENSIONES:
        if columna in hechos:
            hechos[f"{columna}_id"] = hechos.pop(columna).map(ids[columna])
    hechos = hechos.assign(cargue_id=cargue_id)
    db.execute(insert(modelo), hechos.astype(object).where(hechos.notna(), None).to_dict(orient="records"))


def cargar(db: Session, df: pd.DataFrame, origen: str) -> Resumen:
    """Reemplaza todos los hechos en una transacción. Si algo falla, quedan los datos anteriores."""
    validar(df)
    mercados, marcas = _hechos(df)
    try:
        antes = _combinaciones(db)
        db.execute(delete(FactMarca))
        db.execute(delete(FactMercado))
        cargue = FechaCargue(origen=origen)
        db.add(cargue)
        ids = _guardar_dimensiones(db, df)
        _insertar(db, FactMercado, mercados, ids, cargue.id)
        _insertar(db, FactMarca, marcas, ids, cargue.id)
        ahora = _combinaciones(db)
        resumen = Resumen(
            cargue_id=cargue.id, filas_mercado=len(mercados), filas_marca=len(marcas),
            combinaciones_nuevas=sorted(ahora - antes), combinaciones_retiradas=sorted(antes - ahora),
            marcas_sin_mercado=int(sum((df[f"evacuacion_{e.lower()}"].notna() & df[c].isna()).sum() for e, c in MERCADO.items())),
        )
        db.commit()
    except Exception:
        db.rollback()
        raise
    return resumen


def leer(db: Session) -> pd.DataFrame:
    def tabla(modelo: type, llave: list[str], medidas: list[str]) -> pd.DataFrame:
        ids = [getattr(modelo, c if c == "periodo" else f"{c}_id") for c in llave]
        filas = db.execute(select(*ids, modelo.escenario, *(cast(getattr(modelo, m), Float) for m in medidas))).all()
        return pd.DataFrame(filas, columns=[*llave, "escenario", *medidas]).pivot(index=llave, columns="escenario", values=medidas)

    mercados = tabla(FactMercado, LLAVE_MERCADO, ["tamano"]).reindex(columns=[("tamano", e) for e in MERCADO])
    mercados.columns = list(MERCADO.values())
    marcas = tabla(FactMarca, LLAVE_MARCA, ["evacuacion", "colocacion", "inventario"]).reindex(columns=list(MEDIDAS_MARCA))
    marcas.columns = list(MEDIDAS_MARCA.values())
    datos = marcas.reset_index().merge(mercados.reset_index(), on=LLAVE_MERCADO, how="left")
    datos[MEDIDAS] = datos[MEDIDAS].astype(float)

    datos["es_tq"] = datos["marca"].map(dict(db.execute(select(DimMarca.id, DimMarca.es_tq)).all())).astype(bool)
    for columna, modelo in DIMENSIONES.items():
        datos[columna] = datos[columna].map(dict(db.execute(select(modelo.id, modelo.nombre)).all()))
    return datos[COLUMNAS].sort_values(LLAVE_MARCA, ignore_index=True)
