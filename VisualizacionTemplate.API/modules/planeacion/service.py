import logging
import os
from collections import Counter
from dataclasses import dataclass, field
from functools import lru_cache
from typing import NamedTuple

import numpy as np
import pandas as pd
from pydantic import TypeAdapter, ValidationError
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from modules.planeacion import schemas as s
from modules.planeacion.models import Plan

logger = logging.getLogger(__name__)

N_MESES = 12
VENTANA_COBERTURA = 6
VENTANA_ESTACIONALIDAD = 12
DIAS_MES = 30
TOLERANCIA = 1e-6
COLUMNAS_REALES = ["mercado_real", "evacuacion_real", "colocacion_real", "inventario_real"]
MESES_PERIODO = {
    "T1": np.arange(N_MESES) < 3,
    "T2": (np.arange(N_MESES) >= 3) & (np.arange(N_MESES) < 6),
    "T3": (np.arange(N_MESES) >= 6) & (np.arange(N_MESES) < 9),
    "T4": np.arange(N_MESES) >= 9,
    "ano": np.ones(N_MESES, dtype=bool),
}


class ContradiccionError(ValueError):
    def __init__(self, errores: list[str]):
        super().__init__("; ".join(errores))
        self.errores = errores


class ContextoInvalido(ValueError):
    pass


class PlanDesactualizado(ValueError):
    pass


_OPERACIONES = TypeAdapter(s.Operaciones)


def _plan_guardado(fila: Plan) -> s.PlanGuardado:
    return s.PlanGuardado(
        contexto=s.Contexto(pais=fila.pais, linea=fila.linea, tipo_venta=fila.tipo_venta, ano=fila.ano),
        operaciones=_OPERACIONES.validate_json(fila.operaciones),
        version=fila.version,
    )


def planes_guardados(db: Session) -> list[s.PlanGuardado]:
    planes = []
    for fila in db.scalars(select(Plan).order_by(Plan.id)):
        try:
            planes.append(_plan_guardado(fila))
        except ValidationError:
            logger.error("El plan %s no cumple el esquema vigente y no se muestra", fila.id)
    return planes


def guardar_planes(db: Session, planes: list[s.PlanGuardado]) -> list[s.PlanGuardado]:
    filas = []
    for plan in planes:
        c = plan.contexto
        fila = db.scalars(
            select(Plan)
            .where(Plan.pais == c.pais, Plan.linea == c.linea, Plan.tipo_venta == c.tipo_venta, Plan.ano == c.ano)
            .with_for_update()
        ).one_or_none()
        if (fila.version if fila else 0) != plan.version:
            db.rollback()
            raise PlanDesactualizado(
                f"El plan {c.pais} · {c.linea} · {c.tipo_venta} · {c.ano} cambió desde que lo abrió: recargue la página para ver lo guardado."
            )
        if fila is None:
            fila = Plan(pais=c.pais, linea=c.linea, tipo_venta=c.tipo_venta, ano=c.ano, version=0)
            db.add(fila)
        fila.operaciones = _OPERACIONES.dump_json(plan.operaciones).decode()
        fila.version += 1
        filas.append(fila)
    try:
        db.commit()
    except IntegrityError as e:
        db.rollback()
        raise PlanDesactualizado("Otro usuario guardó el mismo plan al mismo tiempo: recargue la página para ver lo guardado.") from e
    return [_plan_guardado(fila) for fila in filas]


def ruta_base(parquet_dir: str) -> str:
    return os.path.join(parquet_dir, "data", "base_plana.parquet")


@lru_cache(maxsize=4)
def _leer(ruta: str, _modificado: float, corte: str | None) -> pd.DataFrame:
    df = pd.read_parquet(ruta, engine="pyarrow")
    return df if corte is None else aplicar_corte(df, corte)


def aplicar_corte(df: pd.DataFrame, corte: str) -> pd.DataFrame:
    df = df.copy()
    df.loc[df["periodo"] > corte, COLUMNAS_REALES] = np.nan
    return df


def ultimo_periodo_real(df: pd.DataFrame) -> str:
    return df.loc[df["mercado_real"].notna(), "periodo"].max()


def ano_en_curso(df: pd.DataFrame) -> int:
    return int(ultimo_periodo_real(df)[:4])


def leer_base(parquet_dir: str, corte: str | None = None) -> pd.DataFrame:
    ruta = ruta_base(parquet_dir)
    if not os.path.exists(ruta):
        raise FileNotFoundError("No hay datos cargados: ejecute scripts/datos_demo.py.")
    return _leer(ruta, os.path.getmtime(ruta), corte)


def _dividir(num, den):
    num, den = np.asarray(num, dtype=float), np.asarray(den, dtype=float)
    with np.errstate(divide="ignore", invalid="ignore"):
        return np.where(den != 0, num / den, np.nan)


def _combinaciones(df: pd.DataFrame, indice: list[str]) -> pd.MultiIndex:
    return pd.MultiIndex.from_frame(df[indice].drop_duplicates().sort_values(indice))


def _matriz(df: pd.DataFrame, indice: list[str], columna: str, filas: pd.MultiIndex, periodos: list[str]) -> np.ndarray:
    return df.groupby([*indice, "periodo"])[columna].first().unstack().reindex(index=filas, columns=periodos).to_numpy(float)


def _pesos_calendario(df: pd.DataFrame, indice: list[str], columna: str, filas: pd.MultiIndex, periodos: list[str]) -> np.ndarray:
    valores = _matriz(df, indice, columna, filas, periodos)
    meses = np.array([int(p[-2:]) - 1 for p in periodos])
    pesos = np.zeros((len(filas), N_MESES))
    np.add.at(pesos.T, meses, np.nan_to_num(valores).T)
    return _dividir(pesos, pesos.sum(axis=1, keepdims=True))


def _seleccion_inicial(df: pd.DataFrame) -> s.SeleccionInicial:
    d = df[df["pais"] == df["pais"].min()]
    d = d[d["tipo_venta"] == ("Comercial" if (d["tipo_venta"] == "Comercial").any() else d["tipo_venta"].min())]
    for nivel in ("linea", "mercado"):
        d = d[d[nivel] == d[nivel].min()]
    propias = d.loc[d["es_tq"], "marca"]
    primera = d.iloc[0]
    return s.SeleccionInicial(
        pais=primera["pais"], tipo_venta=primera["tipo_venta"], linea=primera["linea"], mercado=primera["mercado"],
        marca=None if propias.empty else propias.min(),
    )


def _mercados_por_linea(df: pd.DataFrame) -> list[s.MercadoDeLinea]:
    unicas = df[["pais", "linea", "mercado", "marca", "es_tq"]].drop_duplicates()
    return [
        s.MercadoDeLinea(pais=pais, linea=linea, nombre=mercado, marcas=sorted(d.loc[d["es_tq"], "marca"]))
        for (pais, linea, mercado), d in unicas.groupby(["pais", "linea", "mercado"])
    ]


def contextos(df: pd.DataFrame) -> s.Contextos:
    ultimo_real = ultimo_periodo_real(df)
    meses_por_ano = df.groupby(df["periodo"].str[:4].astype(int))["periodo"].nunique()
    anos = sorted(int(a) for a, n in meses_por_ano.items() if n == N_MESES and int(ultimo_real[:4]) <= a <= int(ultimo_real[:4]) + 1)
    return s.Contextos(
        paises=sorted(df["pais"].unique()), lineas=sorted(df["linea"].unique()),
        tipos_venta=sorted(df["tipo_venta"].unique()), anos=anos, mercados=_mercados_por_linea(df), inicial=_seleccion_inicial(df),
    )


class Marca(NamedTuple):
    mercado: str
    marca: str


@dataclass
class Base:
    ano: int
    meses: list[str]
    cerrado: np.ndarray
    ultimo_real: str
    marcas: list[Marca]
    mercados: list[str]
    idx_mercado: np.ndarray
    merc: np.ndarray
    merc_fcst: np.ndarray
    evac: np.ndarray
    evac_fcst: np.ndarray
    coloc_fcst: np.ndarray
    coloc_real: np.ndarray
    inv_real: np.ndarray
    cob_hist: np.ndarray
    inv_inicial: np.ndarray
    estacionalidad_merc: np.ndarray
    estacionalidad_evac: np.ndarray
    peso_hist: np.ndarray
    rango_dias: np.ndarray
    epm: np.ndarray
    datos: pd.DataFrame = field(repr=False)

    @property
    def nombres(self) -> list[str]:
        veces = Counter(m.marca for m in self.marcas)
        return [m.marca if veces[m.marca] == 1 else f"{m.marca} ({m.mercado})" for m in self.marcas]


def construir_base(df: pd.DataFrame, contexto: s.Contexto) -> Base:
    d = df[(df["pais"] == contexto.pais) & (df["linea"] == contexto.linea) & (df["tipo_venta"] == contexto.tipo_venta)]
    meses = _meses_ano(contexto.ano)
    if d.empty or not set(meses) <= set(d["periodo"]):
        raise ContextoInvalido("No hay datos para el país, la línea, el tipo venta y el año elegidos.")
    tq = d[d["es_tq"]]
    reales = sorted(d.loc[d["mercado_real"].notna(), "periodo"].unique())
    ultimo_real = reales[-1]
    cerrado = np.array([m <= ultimo_real for m in meses])
    filas_marca = _combinaciones(tq, ["marca", "mercado"])
    filas_mercado = _combinaciones(tq, ["mercado"])
    marcas = [Marca(mercado, marca) for marca, mercado in filas_marca]
    mercados = list(filas_mercado.get_level_values("mercado"))

    def de_mercado(columna: str, periodos: list[str]) -> np.ndarray:
        return _matriz(d, ["mercado"], columna, filas_mercado, periodos)

    def de_marca(columna: str, periodos: list[str]) -> np.ndarray:
        return _matriz(tq, ["marca", "mercado"], columna, filas_marca, periodos)

    merc_fcst = de_mercado("mercado_fcst", meses)
    merc = np.where(cerrado, de_mercado("mercado_real", meses), merc_fcst)
    evac_real = de_marca("evacuacion_real", meses)
    evac_fcst = de_marca("evacuacion_fcst", meses)
    ventana = reales[-VENTANA_COBERTURA:]
    coloc_v = de_marca("colocacion_real", ventana)
    evac_v = de_marca("evacuacion_real", ventana)
    estacional = reales[-VENTANA_ESTACIONALIDAD:]
    inv_e = de_marca("inventario_real", estacional)
    evac_e = de_marca("evacuacion_real", estacional)
    dias_hist = _dividir(inv_e, evac_e / DIAS_MES)

    anterior = f"{contexto.ano - 1}-12"
    if anterior <= ultimo_real:
        inv_inicial = de_marca("inventario_real", [anterior])[:, 0]
    else:
        # shortcut: el inventario entre el último real y el año del plan se proyecta con el forecast, no con el plan del año anterior.
        puente = [p for p in sorted(d["periodo"].unique()) if ultimo_real < p <= anterior]
        flujo = de_marca("colocacion_fcst", puente) - de_marca("evacuacion_fcst", puente)
        inv_inicial = de_marca("inventario_real", [ultimo_real])[:, 0] + np.nansum(flujo, axis=1)

    return Base(
        ano=contexto.ano, meses=meses, cerrado=cerrado, ultimo_real=ultimo_real,
        marcas=marcas, mercados=mercados,
        idx_mercado=np.array([mercados.index(m.mercado) for m in marcas]),
        merc=merc, merc_fcst=merc_fcst,
        evac=np.where(cerrado, evac_real, evac_fcst), evac_fcst=evac_fcst,
        coloc_fcst=de_marca("colocacion_fcst", meses),
        coloc_real=de_marca("colocacion_real", meses),
        inv_real=de_marca("inventario_real", meses),
        cob_hist=_dividir(np.nansum(coloc_v, axis=1), np.nansum(evac_v, axis=1)),
        inv_inicial=inv_inicial,
        estacionalidad_merc=_pesos_calendario(d, ["mercado"], "mercado_real", filas_mercado, estacional),
        estacionalidad_evac=_pesos_calendario(tq, ["marca", "mercado"], "evacuacion_real", filas_marca, estacional),
        peso_hist=np.nansum(evac_e, axis=1),
        rango_dias=np.column_stack([np.nanmin(dias_hist, axis=1), np.nanmax(dias_hist, axis=1)]),
        epm=de_marca("epm_colocacion", meses),
        datos=d,
    )


@dataclass
class Estado:
    fijos: dict[tuple[str, str | Marca, int], float] = field(default_factory=dict)
    modos: dict[tuple[Marca, int], bool] = field(default_factory=dict)
    restricciones: list = field(default_factory=list)
    eventos: list[s.RegistrarEvento] = field(default_factory=list)


@dataclass
class Resultado:
    merc: np.ndarray
    est_merc: np.ndarray
    part: np.ndarray
    evac: np.ndarray
    cob_entrada: np.ndarray
    cob: np.ndarray
    coloc: np.ndarray
    eventos: np.ndarray
    inv: np.ndarray
    dias: np.ndarray
    alterno: np.ndarray
    est_part: np.ndarray
    est_evac: np.ndarray
    est_cob: np.ndarray


def _meses_de(base: Base, periodo: str) -> np.ndarray:
    return ~base.cerrado if periodo == "resto" else MESES_PERIODO[periodo]


def _indice(lista: list[str], entidad: str, que: str) -> int:
    if entidad not in lista:
        raise ContradiccionError([f"«{entidad}» no es {que} del contexto elegido."])
    return lista.index(entidad)


def _marca_valida(base: Base, op: s.CambiarModo | s.RegistrarEvento | s.FijarCeldas | s.FijarRestriccion | s.Foco) -> Marca:
    marca = Marca(op.mercado, op.marca if isinstance(op, s.Foco) else op.entidad)
    if marca not in base.marcas:
        raise ContradiccionError([f"«{marca.marca}» no es una marca TQ de {marca.mercado} en el contexto elegido."])
    return marca


def _entidad_valida(base: Base, op: s.FijarCeldas | s.FijarRestriccion) -> str | Marca:
    return base.mercados[_indice(base.mercados, op.entidad, "un mercado")] if op.variable == "mercado" else _marca_valida(base, op)


def _entidad(op: s.FijarRestriccion) -> str | Marca:
    return op.entidad if op.variable == "mercado" else Marca(op.mercado, op.entidad)


def aplicar(base: Base, operaciones: list) -> Estado:
    estado = Estado()
    abiertos = [m for m in range(N_MESES) if not base.cerrado[m]]
    for op in operaciones:
        if isinstance(op, s.FijarCeldas):
            entidad = _entidad_valida(base, op)
            for mes, valor in op.valores.items():
                m = mes - 1
                if base.cerrado[m]:
                    continue
                if op.variable == "participacion" and valor is not None and valor > 1:
                    raise ContradiccionError(["La participación no puede superar 100 %."])
                if valor is None:
                    estado.fijos.pop((op.variable, entidad, m), None)
                    continue
                estado.fijos[(op.variable, entidad, m)] = valor
                if op.variable in ("participacion", "evacuacion"):
                    otra = "evacuacion" if op.variable == "participacion" else "participacion"
                    estado.fijos.pop((otra, entidad, m), None)
                    estado.modos[(entidad, m)] = op.variable == "evacuacion"
        elif isinstance(op, s.FijarRestriccion):
            entidad = _entidad_valida(base, op)
            if op.variable == "participacion" and op.valor > 1:
                raise ContradiccionError(["La participación no puede superar 100 %."])
            estado.restricciones = [
                r for r in estado.restricciones
                if not (isinstance(r, s.FijarRestriccion) and (r.variable, _entidad(r), r.periodo) == (op.variable, entidad, op.periodo))
            ] + [op]
            if op.variable in ("participacion", "evacuacion"):
                _marcar_modo(base, estado, [entidad], op.periodo, op.variable == "evacuacion")
        elif isinstance(op, s.RedistribuirMarcas):
            for foco in op.focos:
                _marca_valida(base, foco)
            estado.restricciones = [
                r for r in estado.restricciones if not (isinstance(r, s.RedistribuirMarcas) and r.periodo == op.periodo)
            ] + [op]
            _marcar_modo(base, estado, base.marcas, op.periodo, True)
        elif isinstance(op, s.CambiarModo):
            marca = _marca_valida(base, op)
            b = base.marcas.index(marca)
            actual = resolver(base, estado)
            alterno = op.deriva == "participacion"
            for m in [mes - 1 for mes in op.meses] or abiertos:
                if base.cerrado[m]:
                    continue
                fija_part = estado.fijos.pop(("participacion", marca, m), None)
                fija_evac = estado.fijos.pop(("evacuacion", marca, m), None)
                if alterno and fija_part is not None:
                    estado.fijos[("evacuacion", marca, m)] = float(actual.evac[b, m])
                elif not alterno and fija_evac is not None:
                    estado.fijos[("participacion", marca, m)] = float(actual.part[b, m])
                elif fija_part is not None:
                    estado.fijos[("participacion", marca, m)] = fija_part
                elif fija_evac is not None:
                    estado.fijos[("evacuacion", marca, m)] = fija_evac
                estado.modos[(marca, m)] = alterno
        elif isinstance(op, s.RegistrarEvento):
            _marca_valida(base, op)
            if not base.cerrado[op.mes - 1]:
                estado.eventos.append(op)
    return estado


def _errores_en_cerrados(base: Base, operaciones: list) -> list[str]:
    meses = {
        mes for op in operaciones
        for mes in ([m for m, v in op.valores.items() if v is not None] if isinstance(op, s.FijarCeldas)
                    else [op.mes] if isinstance(op, s.RegistrarEvento) else [])
        if base.cerrado[mes - 1]
    }
    return [f"{base.meses[mes - 1]} está cerrado: tiene el real y no se edita." for mes in sorted(meses)]


def _marcar_modo(base: Base, estado: Estado, marcas: list[Marca], periodo: str, alterno: bool) -> None:
    for marca in marcas:
        for m in np.flatnonzero(_meses_de(base, periodo) & ~base.cerrado):
            if ("participacion", marca, m) not in estado.fijos and ("evacuacion", marca, m) not in estado.fijos:
                estado.modos[(marca, int(m))] = alterno


def _pesos(base: Base, metodo: str, i: int, variable: str, curva) -> np.ndarray:
    if metodo == "iguales":
        return np.ones(N_MESES)
    if metodo == "curva":
        return np.asarray(curva, dtype=float)
    if metodo == "forecast":
        fuente = base.merc_fcst if variable == "mercado" else base.evac_fcst
        return np.nan_to_num(fuente[i])
    fuente = base.estacionalidad_merc if variable == "mercado" else base.estacionalidad_evac
    return np.nan_to_num(fuente[i])


def _repartir(destino: np.ndarray, estados: np.ndarray, actual: np.ndarray, en_periodo: np.ndarray, libres: np.ndarray,
              objetivo: float, pesos: np.ndarray, etiqueta: str) -> None:
    ya = float(np.nansum(actual[en_periodo & ~libres]))
    residual = objetivo - ya
    if residual < -TOLERANCIA:
        raise ContradiccionError([f"{etiqueta}: la cifra {objetivo:,.0f} es menor que lo ya fijado o cerrado ({ya:,.0f})."])
    if not libres.any():
        if abs(residual) > TOLERANCIA:
            raise ContradiccionError([f"{etiqueta}: no quedan meses libres para repartir {residual:,.0f}."])
        return
    w = np.where(libres, pesos, 0.0)
    if w.sum() <= 0:
        w = libres.astype(float)
    destino[libres] = residual * w[libres] / w.sum()
    estados[libres] = "restriccion"


def resolver(base: Base, estado: Estado) -> Resultado:
    abierto = ~base.cerrado
    n_marcas = len(base.marcas)
    base_estado = np.where(base.cerrado, "cerrado", "calculado")

    merc = base.merc.copy()
    est_merc = np.tile(base_estado, (len(base.mercados), 1)).astype(object)
    fijo_merc = np.zeros_like(merc, dtype=bool)
    for (variable, entidad, m), valor in estado.fijos.items():
        if variable == "mercado":
            i = base.mercados.index(entidad)
            merc[i, m], est_merc[i, m], fijo_merc[i, m] = valor, "fijado", True
    for r in estado.restricciones:
        if isinstance(r, s.FijarRestriccion) and r.variable == "mercado":
            i = base.mercados.index(r.entidad)
            en_periodo = _meses_de(base, r.periodo)
            _repartir(merc[i], est_merc[i], merc[i], en_periodo, en_periodo & abierto & ~fijo_merc[i], r.valor,
                      _pesos(base, r.metodo, i, "mercado", r.curva), f"Mercado de {r.entidad} ({r.periodo})")

    merc_marca = merc[base.idx_mercado]
    part_in = _dividir(base.evac, base.merc[base.idx_mercado])
    evac_in = base.evac.copy()
    est_part = np.tile(base_estado, (n_marcas, 1)).astype(object)
    est_evac = est_part.copy()
    fijo = np.zeros((n_marcas, N_MESES), dtype=bool)
    alterno = np.tile(base.cerrado, (n_marcas, 1))
    for (marca, m), valor in estado.modos.items():
        alterno[base.marcas.index(marca), m] = valor
    for (variable, entidad, m), valor in estado.fijos.items():
        if variable in ("participacion", "evacuacion"):
            b = base.marcas.index(entidad)
            (part_in if variable == "participacion" else evac_in)[b, m] = valor
            (est_part if variable == "participacion" else est_evac)[b, m] = "fijado"
            fijo[b, m] = True

    def evac_actual():
        return np.where(alterno, evac_in, merc_marca * part_in)

    def restriccion_evac(b: int, periodo: str, objetivo: float, pesos: np.ndarray):
        en_periodo = _meses_de(base, periodo)
        if _superada(en_periodo & abierto & ~fijo[b], alterno[b]):
            return
        _repartir(evac_in[b], est_evac[b], evac_actual()[b], en_periodo, en_periodo & abierto & ~fijo[b] & alterno[b],
                  objetivo, pesos, f"Evacuación de {base.nombres[b]} ({periodo})")

    for r in estado.restricciones:
        if isinstance(r, s.RedistribuirMarcas):
            for b, objetivo in _objetivos_por_marca(base, r).items():
                restriccion_evac(b, r.periodo, objetivo, _pesos(base, "estacionalidad", b, "evacuacion", None))
        elif r.variable == "evacuacion":
            b = base.marcas.index(_entidad(r))
            restriccion_evac(b, r.periodo, r.valor, _pesos(base, r.metodo, b, "evacuacion", r.curva))
        elif r.variable == "participacion":
            b = base.marcas.index(_entidad(r))
            en_periodo = _meses_de(base, r.periodo)
            libres = en_periodo & abierto & ~fijo[b] & ~alterno[b]
            if _superada(en_periodo & abierto & ~fijo[b], ~alterno[b]):
                continue
            ev = evac_actual()[b]
            residual = r.valor * merc_marca[b, en_periodo].sum() - ev[en_periodo & ~libres].sum()
            denominador = merc_marca[b, libres].sum()
            etiqueta = f"Participación de {base.nombres[b]} ({r.periodo})"
            if residual < -TOLERANCIA or (libres.any() and denominador <= 0):
                raise ContradiccionError([f"{etiqueta}: {r.valor:.1%} no se alcanza con lo ya fijado o cerrado."])
            if not libres.any():
                if abs(residual) > TOLERANCIA:
                    raise ContradiccionError([f"{etiqueta}: no quedan meses libres para ajustarla."])
                continue
            part_in[b, libres] = residual / denominador
            est_part[b, libres] = "restriccion"

    evac = evac_actual()
    part = _dividir(evac, merc_marca)
    est_evac = np.where(alterno | base.cerrado, est_evac, "calculado")
    est_part = np.where(~alterno | base.cerrado, est_part, "calculado")

    eventos = np.zeros((n_marcas, N_MESES))
    for e in estado.eventos:
        eventos[base.marcas.index((e.mercado, e.entidad)), e.mes - 1] += e.monto
    cob_in = np.tile(base.cob_hist[:, None], (1, N_MESES))
    est_cob = np.tile(base_estado, (n_marcas, 1)).astype(object)
    fijo_cob = np.zeros((n_marcas, N_MESES), dtype=bool)
    for (variable, entidad, m), valor in estado.fijos.items():
        if variable == "cobertura":
            b = base.marcas.index(entidad)
            cob_in[b, m], est_cob[b, m], fijo_cob[b, m] = valor, "fijado", True

    def coloc_actual():
        return np.where(base.cerrado, base.coloc_real, evac * cob_in + eventos)

    for r in estado.restricciones:
        if isinstance(r, s.FijarRestriccion) and r.variable == "cobertura":
            b = base.marcas.index(_entidad(r))
            en_periodo = _meses_de(base, r.periodo)
            libres = en_periodo & abierto & ~fijo_cob[b]
            co = coloc_actual()[b]
            residual = r.valor * evac[b, en_periodo].sum() - co[en_periodo & ~libres].sum() - eventos[b, libres].sum()
            denominador = evac[b, libres].sum()
            etiqueta = f"Cobertura de {base.nombres[b]} ({r.periodo})"
            if residual < -TOLERANCIA or (libres.any() and denominador <= 0):
                raise ContradiccionError([f"{etiqueta}: {r.valor:.2f} no se alcanza con lo ya fijado, cerrado y los eventos."])
            if libres.any():
                cob_in[b, libres] = residual / denominador
                est_cob[b, libres] = "restriccion"

    coloc = coloc_actual()
    cob = _dividir(coloc, evac)
    ultimo_cerrado = np.flatnonzero(base.cerrado)
    inicio = base.inv_real[:, ultimo_cerrado[-1]] if ultimo_cerrado.size else base.inv_inicial
    proyectado = inicio[:, None] + np.cumsum(np.where(abierto, coloc - evac, 0.0), axis=1)
    inv = np.where(base.cerrado, base.inv_real, proyectado)

    errores = []
    suma_part = np.zeros((len(base.mercados), N_MESES))
    np.add.at(suma_part, base.idx_mercado, np.nan_to_num(part))
    for i, m in zip(*np.nonzero(suma_part > 1 + TOLERANCIA)):
        errores.append(f"Las marcas TQ de {base.mercados[i]} suman {suma_part[i, m]:.1%} de participación en {base.meses[m]}.")
    if errores:
        raise ContradiccionError(errores)

    return Resultado(
        merc=merc, est_merc=est_merc, part=part, evac=evac, cob_entrada=cob_in, cob=cob, coloc=coloc, eventos=eventos,
        inv=inv, dias=_dividir(inv, evac / DIAS_MES), alterno=alterno,
        est_part=est_part, est_evac=est_evac, est_cob=est_cob,
    )


def _superada(sin_fijar: np.ndarray, en_su_modo: np.ndarray) -> bool:
    """Una operación posterior pasó todos sus meses sin fijar a la otra variable de entrada: esa operación manda."""
    return bool(sin_fijar.any() and not (sin_fijar & en_su_modo).any())


def _objetivos_por_marca(base: Base, r: s.RedistribuirMarcas) -> dict[int, float]:
    focos = {base.marcas.index((f.mercado, f.marca)): f.cifra for f in r.focos}
    residual = r.total_linea - sum(focos.values())
    if residual < -TOLERANCIA:
        raise ContradiccionError([
            f"Las marcas foco suman {sum(focos.values()):,.0f} y superan el total línea {r.total_linea:,.0f}."
        ])
    resto = [b for b in range(len(base.marcas)) if b not in focos]
    if not resto:
        if abs(residual) > TOLERANCIA:
            raise ContradiccionError(["Todas las marcas son foco y no suman el total línea."])
        return focos
    if r.metodo == "forecast":
        pesos = np.nansum(base.evac_fcst[:, _meses_de(base, r.periodo)], axis=1)[resto]
    else:
        pesos = base.peso_hist[resto]
    if pesos.sum() <= 0:
        pesos = np.ones(len(resto))
    return focos | {b: residual * w / pesos.sum() for b, w in zip(resto, pesos)}


def _lista(valores) -> list:
    return [None if not np.isfinite(v) else round(float(v), 6) for v in np.asarray(valores, dtype=float)]


def _escalar(valor) -> float | None:
    return None if valor is None or not np.isfinite(valor) else round(float(valor), 6)


def _totales(base: Base, como: str, valores, numerador=None, denominador=None) -> dict[str, float | None]:
    periodos = {**MESES_PERIODO, "resto": ~base.cerrado}
    salida = {}
    for nombre, meses in periodos.items():
        if not meses.any():
            salida[nombre] = None
        elif como == "suma":
            parte = np.asarray(valores, dtype=float)[meses]
            salida[nombre] = _escalar(np.nansum(parte)) if np.isfinite(parte).any() else None
        elif como == "razon":
            den = np.nansum(np.asarray(denominador, dtype=float)[meses])
            salida[nombre] = _escalar(np.nansum(np.asarray(numerador, dtype=float)[meses]) / den) if den else None
        else:
            salida[nombre] = _escalar(np.asarray(valores, dtype=float)[np.flatnonzero(meses)[-1]])
    return salida


def armar_bloque(base: Base, res: Resultado) -> s.Bloque:
    filas: list[s.Fila] = []
    calculado = np.where(base.cerrado, "cerrado", "calculado").tolist()
    for i, mercado in enumerate(base.mercados):
        filas.append(s.Fila(
            clave=f"mercado|{mercado}", tipo="mercado", entidad=mercado, variable="mercado",
            valores=_lista(res.merc[i]), estados=list(res.est_merc[i]), totales=_totales(base, "suma", res.merc[i]),
        ))
    for b, marca in enumerate(base.nombres):
        merc_b = res.merc[base.idx_mercado[b]]
        variables = [
            ("participacion", res.part[b], list(res.est_part[b]), _totales(base, "razon", None, res.evac[b], merc_b)),
            ("evacuacion", res.evac[b], list(res.est_evac[b]), _totales(base, "suma", res.evac[b])),
            ("cobertura", res.cob[b], list(res.est_cob[b]), _totales(base, "razon", None, res.coloc[b], res.evac[b])),
            ("colocacion", res.coloc[b], calculado, _totales(base, "suma", res.coloc[b])),
            ("inventario", res.inv[b], calculado, _totales(base, "foto", res.inv[b])),
            ("dias_inventario", res.dias[b], calculado, _totales(base, "foto", res.dias[b])),
        ]
        for variable, valores, estados, totales in variables:
            filas.append(s.Fila(clave=f"marca|{marca}|{variable}", tipo="marca", entidad=marca, variable=variable,
                                valores=_lista(valores), estados=estados, totales=totales))
    merc_linea, evac_linea, coloc_linea = res.merc.sum(axis=0), res.evac.sum(axis=0), res.coloc.sum(axis=0)
    linea = [
        ("mercado", merc_linea, _totales(base, "suma", merc_linea)),
        ("participacion", _dividir(evac_linea, merc_linea), _totales(base, "razon", None, evac_linea, merc_linea)),
        ("evacuacion", evac_linea, _totales(base, "suma", evac_linea)),
        ("cobertura", _dividir(coloc_linea, evac_linea), _totales(base, "razon", None, coloc_linea, evac_linea)),
        ("colocacion", coloc_linea, _totales(base, "suma", coloc_linea)),
    ]
    for variable, valores, totales in linea:
        filas.append(s.Fila(clave=f"linea|{variable}", tipo="linea", entidad="Total línea", variable=variable,
                            valores=_lista(valores), estados=calculado, totales=totales))

    alertas = [
        s.Alerta(marca=base.nombres[b], mes=int(m) + 1, dias=round(float(res.dias[b, m]), 1),
                 minimo=round(float(base.rango_dias[b, 0]), 1), maximo=round(float(base.rango_dias[b, 1]), 1))
        for b, m in zip(*np.nonzero(~base.cerrado & np.isfinite(res.dias)
                                    & ((res.dias < base.rango_dias[:, :1]) | (res.dias > base.rango_dias[:, 1:]))))
    ]
    return s.Bloque(
        meses=base.meses, cerrados=base.cerrado.tolist(), marcas={n: s.MarcaDelBloque(**m._asdict()) for n, m in zip(base.nombres, base.marcas)},
        modos={m: ["participacion" if a else "evacuacion" for a in res.alterno[b]] for b, m in enumerate(base.nombres)},
        filas=filas, alertas=alertas,
    )


def calcular(df: pd.DataFrame, contexto: s.Contexto, operaciones: list) -> tuple[Base, Resultado]:
    base = construir_base(df, contexto)
    return base, resolver(base, aplicar(base, operaciones))


def simular(df: pd.DataFrame, contexto: s.Contexto, operaciones: list, propuesta: list) -> s.Simulacion:
    base, antes = calcular(df, contexto, operaciones)
    if errores := _errores_en_cerrados(base, propuesta):
        return s.Simulacion(valida=False, errores=errores, impactos=[])
    try:
        despues = resolver(base, aplicar(base, [*operaciones, *propuesta]))
    except ContradiccionError as e:
        return s.Simulacion(valida=False, errores=e.errores, impactos=[])
    filas_antes = {f.clave: f for f in armar_bloque(base, antes).filas}
    impactos = []
    for f in armar_bloque(base, despues).filas:
        previa = filas_antes[f.clave]
        a, d = np.array(previa.valores, dtype=float), np.array(f.valores, dtype=float)
        if np.nanmax(np.abs(np.nan_to_num(a) - np.nan_to_num(d)), initial=0) > TOLERANCIA:
            impactos.append(s.Impacto(entidad=f.entidad, variable=f.variable, antes=previa.valores, despues=f.valores,
                                      total_antes=previa.totales["ano"], total_despues=f.totales["ano"]))
    return s.Simulacion(valida=True, errores=[], impactos=impactos)


def _fuente(base: Base) -> str:
    return f"Mercados TQ sintético · corte {base.ultimo_real}"


def tablero(df: pd.DataFrame, contexto: s.Contexto, operaciones: list, vista: str, entidad: str | None) -> s.EspecificacionGrafico:
    base, plan = calcular(df, contexto, operaciones)
    meses = base.meses
    if vista == "mercado":
        historia = [p for p in sorted(base.datos["periodo"].unique()) if f"{base.ano - 1}-01" <= p < meses[0]]
        reales = base.datos.dropna(subset=["mercado_real"])
        series = []
        for i, mercado in enumerate(base.mercados):
            real = reales[reales["mercado"] == mercado].groupby("periodo")["mercado_real"].first()
            series.append(s.Serie(nombre=f"{mercado} · real", valores=_lista(real.reindex(historia + meses).to_numpy(float))))
            series.append(s.Serie(nombre=f"{mercado} · plan", valores=[None] * len(historia) + _lista(plan.merc[i])))
        return s.EspecificacionGrafico(vista=vista, titulo="Evolución del mercado", tipo="lineas",
                                       categorias=historia + meses, series=series, fuente=_fuente(base))
    if vista == "competidores":
        mercado = entidad or base.mercados[0]
        _indice(base.mercados, mercado, "un mercado")
        datos = base.datos[(base.datos["mercado"] == mercado) & base.datos["mercado_real"].notna()]
        periodos = sorted(datos["periodo"].unique())[-VENTANA_ESTACIONALIDAD:]
        cuota = datos.assign(cuota=datos["evacuacion_real"] / datos["mercado_real"]).pivot_table(
            index="marca", columns="periodo", values="cuota", aggfunc="first").reindex(columns=periodos)
        series = [s.Serie(nombre=marca, valores=_lista(fila.to_numpy(float))) for marca, fila in cuota.iterrows()]
        return s.EspecificacionGrafico(vista=vista, titulo=f"Participación por competidor · {mercado}", tipo="lineas",
                                       categorias=periodos, series=series, formato="porcentaje", fuente=_fuente(base))
    forecast = resolver(base, Estado())
    if vista == "plan_vs_forecast":
        series = [
            s.Serie(nombre="Colocación plan", valores=_lista(plan.coloc.sum(axis=0)), tipo="barra"),
            s.Serie(nombre="Colocación forecast", valores=_lista(forecast.coloc.sum(axis=0))),
            s.Serie(nombre="Evacuación plan", valores=_lista(plan.evac.sum(axis=0)), tipo="barra"),
            s.Serie(nombre="Evacuación forecast", valores=_lista(forecast.evac.sum(axis=0))),
        ]
        return s.EspecificacionGrafico(vista=vista, titulo="Plan vs. forecast · total línea", tipo="combinado",
                                       categorias=meses, series=series, fuente=_fuente(base))
    if vista == "puente_colocacion":
        return s.EspecificacionGrafico(
            vista=vista, titulo=f"Puente de colocación {base.ano} · total línea", tipo="cascada",
            categorias=["Forecast", "Mercado", "Participación", "Cobertura", "Eventos", "Plan"],
            series=[s.Serie(nombre="Colocación", valores=_lista(puente_colocacion(base, forecast, plan)), tipo="barra")],
            fuente=_fuente(base),
        )
    marca = entidad or base.nombres[0]
    b = _indice(base.nombres, marca, "una marca TQ")
    series = [
        s.Serie(nombre="Inventario", valores=_lista(plan.inv[b]), tipo="barra"),
        s.Serie(nombre="Días de inventario", valores=_lista(plan.dias[b]), eje="derecho"),
        s.Serie(nombre="Mínimo histórico", valores=[_escalar(base.rango_dias[b, 0])] * N_MESES, eje="derecho"),
        s.Serie(nombre="Máximo histórico", valores=[_escalar(base.rango_dias[b, 1])] * N_MESES, eje="derecho"),
    ]
    return s.EspecificacionGrafico(vista=vista, titulo=f"Inventario y días de inventario · {marca}", tipo="combinado",
                                   categorias=meses, series=series, fuente=_fuente(base))


def puente_colocacion(base: Base, forecast: Resultado, plan: Resultado) -> list[float]:
    m0, m1 = forecast.merc[base.idx_mercado], plan.merc[base.idx_mercado]
    p0, p1 = np.nan_to_num(forecast.part), np.nan_to_num(plan.part)
    c0, c1 = forecast.cob_entrada, plan.cob_entrada
    abierto = ~base.cerrado
    efectos = [
        np.sum(((m1 - m0) * p0 * c0)[:, abierto]),
        np.sum((m1 * (p1 - p0) * c0)[:, abierto]),
        np.sum((m1 * p1 * (c1 - c0))[:, abierto]),
        np.sum(plan.eventos),
    ]
    inicio = float(np.nansum(forecast.coloc))
    return [inicio, *map(float, efectos), float(np.nansum(plan.coloc))]


ORDINALES = ["1RA", "2DA", "3RA", "4TA"]
ROMANOS = ["I", "II", "III", "IV"]
ANOS_HISTORIA = 5
MESES_TENDENCIA_CORTA = 13
MESES_TENDENCIA_LARGA = 36
VENTANA_NORMALIZADA = 3
MAX_MARCAS_GRAFICA = 10
SERIE_ESCENARIO = {"PPTO": "ppto", **{f"{o}. REV.": f"rev{n}" for n, o in enumerate(ORDINALES, 1)}}
POR_MERCADO = ["linea", "mercado"]
POR_MARCA = ["linea", "mercado", "marca"]
SERIES_SO_MOVIL = ["real", "fcst", *SERIE_ESCENARIO.values()]


def _meses_ano(ano: int) -> list[str]:
    return [f"{ano}-{m:02d}" for m in range(1, N_MESES + 1)]


def _con_escenario(datos: pd.DataFrame, escenario: str, ano: int) -> pd.DataFrame:
    en_ano = datos["periodo"].str[:4] == str(ano)
    return datos.assign(**{
        f"{v}_fcst": datos[f"{v}_{SERIE_ESCENARIO[escenario]}"].where(en_ano, datos[f"{v}_fcst"]) for v in ("mercado", "evacuacion")
    })


def _estimado_en_curso(df: pd.DataFrame, sol: s.SolicitudSoMovil, d: pd.DataFrame, tq: pd.DataFrame, ano: int) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Mercado y evacuación del año en curso; solo valen los meses abiertos: el escenario con lo digitado encima."""
    del_pais = df[(df["pais"] == sol.pais) & (df["tipo_venta"] == sol.tipo_venta)]
    base, d, tq = (_con_escenario(x, sol.escenario, ano) for x in (del_pais, d, tq))
    mercado, evacuacion, _ = _plan_del_ano(base, sol, d, tq, ano)
    return mercado, evacuacion


def _plan_del_ano(df: pd.DataFrame, sol: s.SolicitudSoMovil, d: pd.DataFrame, tq: pd.DataFrame, ano: int) -> tuple[pd.DataFrame, pd.DataFrame, pd.DataFrame]:
    def forecast(datos: pd.DataFrame, indice: list[str], columna: str) -> pd.DataFrame:
        filas = _combinaciones(datos, indice)
        return pd.DataFrame(_matriz(datos, indice, columna, filas, _meses_ano(ano)), index=filas)

    mercado = forecast(d, POR_MERCADO, "mercado_fcst")
    evacuacion = forecast(tq, POR_MARCA, "evacuacion_fcst")
    colocacion = forecast(tq, POR_MARCA, "colocacion_fcst")
    for p in sol.planes:
        c = p.contexto
        if (c.ano, c.pais, c.tipo_venta) != (ano, sol.pais, sol.tipo_venta) or not p.operaciones:
            continue
        if c.linea not in set(d["linea"]):
            continue
        base, res = calcular(df, c, p.operaciones)
        for plan, nombres, valores in (
            (mercado, [(m,) for m in base.mercados], res.merc), (evacuacion, base.marcas, res.evac), (colocacion, base.marcas, res.coloc),
        ):
            for i, nombre in enumerate(nombres):
                if (c.linea, *nombre) in plan.index:
                    plan.loc[(c.linea, *nombre), :] = valores[i]
    return mercado, evacuacion, colocacion


def _sumar(plan: pd.DataFrame) -> np.ndarray:
    return plan.to_numpy(float).sum(axis=0)


def _sumar_estimado(plan: pd.DataFrame) -> np.ndarray:
    return plan.sum(min_count=1).to_numpy(float)


def _columnas_so_movil(serie: pd.DataFrame, escenario: str, ano: int, corte: int, estimado: np.ndarray,
                        plan: np.ndarray, editable: bool) -> list[s.ColumnaSoMovil]:
    def meses(columna: str, a: int) -> np.ndarray:
        return serie[columna].reindex(_meses_ano(a)).to_numpy(float)

    cerrado = np.arange(1, N_MESES + 1) <= corte
    columnas: list[s.ColumnaSoMovil] = []

    def cifra(clave, titulo, subtitulo, valores, comparar_con=None, **extra):
        columnas.append(s.ColumnaSoMovil(clave=clave, tipo="cifra", titulo=titulo, subtitulo=subtitulo,
                                         valores=_lista(valores), comparar_con=comparar_con, **extra))

    def derivada(tipo, clave, titulo, subtitulo, base, referencia):
        columnas.append(s.ColumnaSoMovil(clave=clave, tipo=tipo, titulo=titulo, subtitulo=subtitulo,
                                         base=base, referencia=referencia))

    for k in range(ANOS_HISTORIA, 0, -1):
        cifra(f"real_{k}", "AÑO", str(ano - k), meses("real", ano - k),
              f"real_{k + 1}" if k < ANOS_HISTORIA else None, historica=True)
    cifra("ppto", "PPTO", str(ano), meses("ppto", ano), "real_1")
    for n, o in enumerate(ORDINALES, 1):
        pendiente = np.where(np.arange(N_MESES) >= 3 * (n - 1), meses(f"rev{n}", ano), np.nan)
        cifra(f"rev{n}", f"{o}. REV.", "PTE. AÑO", pendiente, "real_1")
        derivada("cumplimiento", f"cump_rev{n}", "Cump. %", "(Ppto)", f"rev{n}", "ppto")
        cifra(f"aprox{n}", f"{o}. APROX.", "PROX. AÑO", meses(f"rev{n}", ano + 1), f"rev{n}")
    vigente = min(4, -(-corte // 3))
    cifra("real", "REAL", str(ano), meses("real", ano), "real_1")
    derivada("cumplimiento", "cump_real", "Cump. %", "(Ppto)", "real", "ppto")
    derivada("variacion", "var_real", "% ∆ +(-)", "", "real", "real_1")
    derivada("cumplimiento", "cump_real_rev", "Cump. %", f"(Rev.{vigente})", "real", f"rev{vigente}")

    nueva = np.where(cerrado, meses("real", ano), estimado)
    if escenario == "PPTO":
        titulos = [("REAL", str(ano)), ("PPTO", str(ano + 1))]
    else:
        o = escenario.split(".")[0]
        titulos = [(f"{o}. REV.", "PTE. AÑO"), (f"{o}. APROX.", "PROX. AÑO")]
    cifra("ppto_1", "PPTO", str(ano + 1), meses("ppto", ano + 1), "nueva_0")
    cifra("nueva_0", *titulos[0], nueva, "real_1", editable=editable)
    cifra("nueva_1", *titulos[1], plan, "nueva_0", editable=editable)
    pronostico = np.where(cerrado, meses("real", ano), meses("fcst", ano))
    cifra("pron_0", *titulos[0], pronostico, "real_1")
    cifra("pron_1", *titulos[1], meses("fcst", ano + 1), "pron_0")

    return columnas


@dataclass
class Filtrado:
    datos: pd.DataFrame
    tq: pd.DataFrame
    mercados: list[str]
    marcas: list[str]
    linea_del_mercado: str | None
    ano: int
    corte: int

    @property
    def revision_visible(self) -> int:
        return min(4, self.corte // 3 + 1)


def _filtrar(df: pd.DataFrame, sol: s.SolicitudSoMovil) -> Filtrado:
    d = df[(df["pais"] == sol.pais) & (df["tipo_venta"] == sol.tipo_venta)]
    if sol.linea is not None:
        d = d[d["linea"] == sol.linea]
    opciones = sorted(d["mercado"].unique())
    if sol.mercado is not None:
        if sol.mercado not in opciones:
            raise ContextoInvalido(f"«{sol.mercado}» no es un mercado de la línea elegida.")
        d = d[d["mercado"] == sol.mercado]
    if d.empty:
        raise ContextoInvalido("No hay datos para el país, el tipo venta y la línea elegidos.")
    tq = d[d["es_tq"]]
    marcas = sorted(tq["marca"].unique()) if sol.mercado is not None else []
    if sol.marca is not None:
        if sol.marca not in marcas:
            raise ContextoInvalido(f"«{sol.marca}» no es una marca TQ del mercado elegido.")
        tq = tq[tq["marca"] == sol.marca]

    ultimo_real = ultimo_periodo_real(df)
    lineas = d["linea"].unique()
    return Filtrado(
        datos=d, tq=tq, mercados=opciones, marcas=marcas,
        linea_del_mercado=str(lineas[0]) if sol.mercado is not None and len(lineas) == 1 else None,
        ano=int(ultimo_real[:4]), corte=int(ultimo_real[5:]),
    )


def _serie_total(datos: pd.DataFrame, variable: str, indice: list[str]) -> pd.DataFrame:
    serie = datos.rename(columns={f"{variable}_{x}": x for x in SERIES_SO_MOVIL})
    return serie.groupby([*indice, "periodo"])[SERIES_SO_MOVIL].first().groupby("periodo").sum(min_count=1)


def so_movil(df: pd.DataFrame, sol: s.SolicitudSoMovil) -> s.SoMovil:
    f = _filtrar(df, sol)
    plan_mercado, plan_evacuacion, _ = _plan_del_ano(df, sol, f.datos, f.tq, f.ano + 1)
    est_mercado, est_evacuacion = _estimado_en_curso(df, sol, f.datos, f.tq, f.ano)

    def columnas(datos: pd.DataFrame, variable: str, indice: list[str], estimado: pd.DataFrame, plan: pd.DataFrame, editable: bool) -> list[s.ColumnaSoMovil]:
        return _columnas_so_movil(_serie_total(datos, variable, indice), sol.escenario, f.ano, f.corte,
                                  _sumar_estimado(estimado), _sumar(plan), editable)

    return s.SoMovil(
        ano=f.ano, mes_corte=f.corte, escenario=sol.escenario, revision_visible=f.revision_visible,
        linea_del_mercado=f.linea_del_mercado, mercados=f.mercados, marcas=f.marcas, editable=f.linea_del_mercado is not None,
        columnas=columnas(f.datos, "mercado", POR_MERCADO, est_mercado, plan_mercado, f.linea_del_mercado is not None),
        evacuacion=columnas(f.tq, "evacuacion", POR_MARCA, est_evacuacion, plan_evacuacion,
                            sol.marca is not None and f.linea_del_mercado is not None),
    )


def _por_ano(numerador: np.ndarray, denominador: np.ndarray | None = None) -> np.ndarray:
    """Promedio mensual del año o, con denominador, Σ ÷ Σ de los meses que tienen ambas cifras."""
    den = np.ones_like(numerador) if denominador is None else denominador
    presentes = np.isfinite(numerador) & np.isfinite(den)
    num, den = (np.where(presentes, x, 0.0).reshape(-1, N_MESES).sum(axis=1) for x in (numerador, den))
    return _dividir(num, den)


def _tendencia(valores: np.ndarray, ultimos: int) -> np.ndarray:
    eje = np.arange(len(valores))
    puntos = np.flatnonzero(np.isfinite(valores))[-ultimos:]
    if len(puntos) < 2:
        return np.full(len(valores), np.nan)
    pendiente, origen = np.polyfit(puntos, valores[puntos], 1)
    return np.where(eje >= puntos[0], pendiente * eje + origen, np.nan)


def grafica(df: pd.DataFrame, sol: s.SolicitudSoMovil) -> s.Grafica:
    f = _filtrar(df, sol)
    ano, d = f.ano, f.datos
    tq_total = d[d["es_tq"]]
    clave = SERIE_ESCENARIO[sol.escenario]
    revision = None if sol.escenario == "PPTO" else int(clave[-1])
    nombre_escenario = f"Ppto {ano + 1}" if revision is None else f"{ROMANOS[revision - 1]} Rev"

    periodos = [p for a in range(ano - ANOS_HISTORIA, ano + 2) for p in _meses_ano(a)]
    eje = np.arange(len(periodos))
    en_curso, siguiente = ANOS_HISTORIA * N_MESES, (ANOS_HISTORIA + 1) * N_MESES
    cierre = en_curso + f.corte
    inicio = siguiente if revision is None else en_curso + 3 * (revision - 1)
    visibles = slice(en_curso - 6, None)

    est_mercado, est_evacuacion = _estimado_en_curso(df, sol, d, tq_total, ano)

    def serie(datos: pd.DataFrame, variable: str) -> dict[str, np.ndarray]:
        indice, plan = (POR_MERCADO, est_mercado) if variable == "mercado" else (POR_MARCA, est_evacuacion)
        tabla = _serie_total(datos, variable, indice).reindex(periodos)
        escenario = tabla[clave].to_numpy(float).copy()
        escenario[cierre:siguiente] = _sumar_estimado(plan.loc[_combinaciones(datos, indice)])[f.corte:]
        return {c: tabla[c].to_numpy(float) for c in SERIES_SO_MOVIL} | {"escenario": escenario}

    def con_plan(valores: np.ndarray, plan: np.ndarray) -> np.ndarray:
        return np.concatenate([valores[:siguiente], plan])

    def objetivo(tabla: dict[str, np.ndarray], plan: np.ndarray) -> np.ndarray:
        return np.where(eje >= inicio, con_plan(tabla["escenario"], plan), np.nan)

    def presupuesto(tabla: dict[str, np.ndarray]) -> np.ndarray:
        return np.where((eje >= en_curso) & (eje < siguiente), tabla["ppto"], np.nan)

    def estimado(tabla: dict[str, np.ndarray]) -> np.ndarray:
        return np.where(eje < cierre, tabla["real"], np.where(eje < siguiente, tabla["escenario"], np.nan))

    filas: list[s.FilaGrafica] = []
    forecast: list[s.FilaGrafica] = []

    def fila(grupo: str, nombre: str, valores: np.ndarray, denominador: np.ndarray | None = None, anual: np.ndarray | None = None,
             editable: bool = False, destino: list[s.FilaGrafica] = filas) -> None:
        mensual = valores if denominador is None else _dividir(valores, denominador)
        destino.append(s.FilaGrafica(
            grupo=grupo, nombre=nombre, editable=editable, mensual=_lista(mensual[visibles]),
            anual=_lista(_por_ano(valores, denominador) if anual is None else anual),
        ))

    plan_mercado, plan_evacuacion, plan_colocacion = map(_sumar, _plan_del_ano(df, sol, d, f.tq, ano + 1))
    mercado, foco = serie(d, "mercado"), serie(f.tq, "evacuacion")
    mercado_objetivo, evacuacion_objetivo = objetivo(mercado, plan_mercado), objetivo(foco, plan_evacuacion)
    mercado_ppto, mercado_estimado = presupuesto(mercado), estimado(mercado)

    fila("real", "Mcdo", mercado["real"], anual=_por_ano(mercado_estimado))
    fila("ppto", f"Mcdo Ppto {ano}", mercado_ppto)
    # En el año en curso la barra anual del escenario es el estimado de la fila Mcdo, como en el original.
    fila("escenario", f"Mcdo {nombre_escenario}", mercado_objetivo, editable=f.linea_del_mercado is not None,
         anual=np.where(np.arange(ANOS_HISTORIA + 2) == ANOS_HISTORIA, np.nan, _por_ano(mercado_objetivo)))

    colocacion = f.tq.groupby("periodo")[["colocacion_real", "colocacion_fcst"]].sum(min_count=1).reindex(periodos)
    colocacion = con_plan(colocacion["colocacion_real"].fillna(colocacion["colocacion_fcst"]).to_numpy(float), plan_colocacion)
    normalizada = pd.Series(colocacion).rolling(VENTANA_NORMALIZADA, min_periods=1).mean().to_numpy()
    fila("normalizada", "Vta Normalizada", normalizada, con_plan(mercado_estimado, plan_mercado))

    evacuacion = d.pivot_table(index="marca", columns="periodo", values="evacuacion_real", aggfunc="sum").reindex(columns=periodos)
    reciente = evacuacion.iloc[:, cierre - N_MESES:cierre].sum(axis=1).sort_values(ascending=False, kind="stable")
    propias = [m for m in reciente.index if m in set(tq_total["marca"])]
    competidores = [m for m in reciente.index if m not in propias][:max(0, MAX_MARCAS_GRAFICA - len(propias))]
    mostradas = [m for m in reciente.index if m in {*propias, *competidores}]

    def participacion_propia(grupo: str, nombre: str, datos: pd.DataFrame) -> None:
        tabla = serie(datos, "evacuacion")
        fila(grupo, nombre, tabla["real"], mercado["real"], anual=_por_ano(estimado(tabla), mercado_estimado))

    def participacion_competidor(grupo: str, nombre: str, real: np.ndarray) -> None:
        hasta_el_ano_anterior = np.where(eje < en_curso, real, np.nan)
        fila(grupo, nombre, real, mercado["real"], anual=_por_ano(hasta_el_ano_anterior, mercado["real"]))

    for marca in mostradas:
        if marca in propias:
            participacion_propia("tq", marca, tq_total[tq_total["marca"] == marca])
        else:
            participacion_competidor("competidor", marca, evacuacion.loc[marca].to_numpy(float))
    participacion_competidor("resto", "Resto de Competidores", mercado["real"] - evacuacion.loc[mostradas].sum(axis=0).to_numpy(float))
    participacion_propia("total_tq", "Total TQ Corp", tq_total)

    nombre_foco = sol.marca or "Total TQ"
    fila("obj_ppto", f"{nombre_foco} (Obj Ppto {ano})", presupuesto(foco), mercado_ppto)
    fila("obj_escenario", f"{nombre_foco} (Obj {nombre_escenario})", evacuacion_objetivo, mercado_objetivo,
         editable=sol.marca is not None and f.linea_del_mercado is not None)

    mercado_fcst, evacuacion_fcst = (np.where(eje >= cierre, tabla["fcst"], np.nan) for tabla in (mercado, foco))

    def solo_ano_siguiente(anual: np.ndarray) -> np.ndarray:
        return np.where(np.arange(len(anual)) == ANOS_HISTORIA + 1, anual, np.nan)

    fila("forecast", "Mcdo Forecast", mercado_fcst, anual=solo_ano_siguiente(_por_ano(mercado_fcst)), destino=forecast)
    fila("obj_forecast", f"{nombre_foco} (Forecast)", evacuacion_fcst, mercado_fcst,
         anual=solo_ano_siguiente(_por_ano(evacuacion_fcst, mercado_fcst)), destino=forecast)

    anual = _por_ano(mercado_estimado)
    return s.Grafica(
        ano=ano, mes_corte=f.corte, escenario=sol.escenario, linea_del_mercado=f.linea_del_mercado, mercados=f.mercados, marcas=f.marcas,
        anos=list(range(ano - ANOS_HISTORIA, ano + 2)), periodos=periodos[visibles], filas=filas, forecast=forecast,
        tendencia_corta=_lista(_tendencia(mercado["real"], MESES_TENDENCIA_CORTA)[visibles]),
        tendencia_larga=_lista(_tendencia(mercado["real"], MESES_TENDENCIA_LARGA)[visibles]),
        tendencia_anual=_lista(np.where(np.isfinite(anual), _tendencia(anual, len(anual)), np.nan)),
        total_ano=_escalar(np.nansum(mercado_estimado[en_curso:siguiente])),
    )
