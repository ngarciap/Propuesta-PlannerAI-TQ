import pytest
from sqlalchemy import func, select

from modules.cargue.models import FechaCargue

pytestmark = pytest.mark.integracion


def test_registrar_cargue_toma_la_fecha_del_servidor_y_avanza_la_version(sesion_bd):
    cargue = FechaCargue(origen="PRUEBA")

    sesion_bd.add(cargue)
    sesion_bd.commit()
    sesion_bd.refresh(cargue)

    assert cargue.fecha is not None
    assert sesion_bd.scalar(select(func.max(FechaCargue.fecha))) == cargue.fecha
