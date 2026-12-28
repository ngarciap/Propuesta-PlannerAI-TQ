import pandas as pd
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from modules.configuracion import schemas as s
from modules.configuracion.models import CorteReales
from modules.planeacion import service as plan
from modules.planeacion.schemas import PlanGuardado

ID_CORTE = 1


class CorteInvalido(ValueError):
    pass


class CorteEnConflicto(ValueError):
    pass


def leer_base(parquet_dir: str, db: Session | None) -> pd.DataFrame:
    fila = db.get(CorteReales, ID_CORTE) if db is not None else None
    return plan.leer_base(parquet_dir, fila.periodo if fila else None)


def _corte(completa: pd.DataFrame, fila: CorteReales | None, se_puede_guardar: bool) -> s.Corte:
    ultimo_real = plan.ultimo_periodo_real(completa)
    periodo = fila.periodo if fila else None
    vigente = min(periodo or ultimo_real, ultimo_real)
    return s.Corte(
        periodo=periodo, vigente=vigente, ultimo_real=ultimo_real, disponibles=_disponibles(ultimo_real),
        version=fila.version if fila else 0, se_puede_guardar=se_puede_guardar,
        actualizado_por=fila.actualizadoPor if fila else None, actualizado_en=fila.actualizadoEn if fila else None,
    )


def _disponibles(ultimo_real: str) -> list[str]:
    return [f"{ultimo_real[:4]}-{m:02d}" for m in range(1, int(ultimo_real[5:]) + 1)]


def obtener_corte(parquet_dir: str, db: Session | None) -> s.Corte:
    fila = db.get(CorteReales, ID_CORTE) if db is not None else None
    return _corte(plan.leer_base(parquet_dir), fila, db is not None)


def _motivo_de_falla(datos: pd.DataFrame, guardado: PlanGuardado) -> str | None:
    try:
        plan.calcular(datos, guardado.contexto, guardado.operaciones)
    except plan.ContradiccionError as e:
        return " ".join(e.errores)
    except plan.ContextoInvalido as e:
        return str(e)
    return None


def planes_que_dejarian_de_calcularse(actual: pd.DataFrame, nueva: pd.DataFrame, planes: list[PlanGuardado]) -> list[str]:
    fallas = []
    for p in planes:
        motivo = _motivo_de_falla(nueva, p)
        if motivo and _motivo_de_falla(actual, p) is None:
            c = p.contexto
            fallas.append(f"{c.pais} · {c.linea} · {c.tipo_venta} · {c.ano} ({motivo})")
    return fallas


def guardar_corte(parquet_dir: str, db: Session, solicitud: s.SolicitudCorte) -> s.Corte:
    completa = plan.leer_base(parquet_dir)
    if solicitud.periodo is not None and solicitud.periodo not in _disponibles(plan.ultimo_periodo_real(completa)):
        raise CorteInvalido("El corte debe ser un mes del año en curso que ya tenga el real cargado.")
    fila = db.get(CorteReales, ID_CORTE, with_for_update=True)
    if (fila.version if fila else 0) != solicitud.version:
        db.rollback()
        raise CorteEnConflicto("Otro usuario cambió el corte: recargue la página para ver el vigente.")
    fallas = planes_que_dejarian_de_calcularse(
        plan.leer_base(parquet_dir, fila.periodo if fila else None), plan.leer_base(parquet_dir, solicitud.periodo),
        plan.planes_guardados(db),
    )
    if fallas:
        db.rollback()
        raise CorteEnConflicto(
            "No se cambió el corte porque estos planes guardados dejarían de calcularse: " + "; ".join(fallas)
            + ". Borre esas cifras en Planeación Tabla y guarde el plan antes de cambiar el corte."
        )
    if fila is None:
        fila = CorteReales(id=ID_CORTE, version=0)
        db.add(fila)
    fila.periodo = solicitud.periodo
    fila.version += 1
    try:
        db.commit()
    except IntegrityError as e:
        db.rollback()
        raise CorteEnConflicto("Otro usuario cambió el corte al mismo tiempo: recargue la página para ver el vigente.") from e
    return _corte(completa, fila, True)
