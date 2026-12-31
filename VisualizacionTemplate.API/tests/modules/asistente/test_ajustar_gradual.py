import numpy as np
import pytest

from modules.asistente import herramientas as h
from modules.planeacion import schemas as s
from modules.planeacion import service as plan

CTX = s.Contexto(pais="Colombia", linea="Analgésicos", tipo_venta="Comercial", ano=2027)
SOM = {"variable": "participacion", "marca": "Marca A", "cierre": 16}


@pytest.fixture
def pedir(conversar):
    def _pedir(mensaje, *llamadas, **solicitud):
        return conversar(mensaje, planificador=[x if isinstance(x, tuple) else ("ajustar_gradual", x) for x in llamadas], **solicitud)[0]

    return _pedir


def del_plan(datos, r, previas=(), ano=2027):
    base, res = plan.calcular(datos, CTX.model_copy(update={"ano": ano}), [*previas, *r.propuesta.operaciones])
    return res, base.nombres.index("Marca A") if "Marca A" in base.nombres else 0


def test_rn_173_el_som_parte_del_ultimo_real_y_sube_los_mismos_puntos_hasta_diciembre(pedir, datos_plan):
    r = pedir("SOM de Marca A cerrando el año en 16 % y sube proporcionalmente", SOM)

    res, a = del_plan(datos_plan, r)
    assert res.part[a] == pytest.approx(0.10 + 0.005 * np.arange(1, 13))
    assert res.evac[a] == pytest.approx(res.merc[0] * res.part[a])
    assert r.propuesta.simulacion.valida
    assert r.texto.startswith("Participación de Marca A: de 10,0 % en octubre de 2026, el último real, a 16,0 % en diciembre de 2027; +0,50 puntos cada mes desde enero. "
                              "Con el mercado actual del plan, el total del año queda en 13,2 %.")
    assert r.viabilidad is not None


def test_rn_173_parte_del_real_aunque_el_plan_ya_tenga_otra_cifra(pedir, datos_plan):
    previas = [s.FijarCeldas(tipo="fijar_celdas", variable="participacion", mercado="M1", entidad="Marca A", valores={1: 0.3, 7: 0.3})]

    r = pedir("SOM de Marca A cerrando el año en 16 %", SOM, operaciones=previas)

    res, a = del_plan(datos_plan, r, previas)
    assert res.part[a] == pytest.approx(0.10 + 0.005 * np.arange(1, 13))


def test_rn_173_tambien_baja(pedir, datos_plan):
    r = pedir("SOM de Marca A cerrando el año en 4 %", {**SOM, "cierre": 4})

    res, a = del_plan(datos_plan, r)
    assert res.part[a] == pytest.approx(0.10 - 0.005 * np.arange(1, 13))
    assert "-0,50 puntos cada mes" in r.texto


def test_rn_173_en_el_ano_en_curso_solo_cambian_los_meses_abiertos(pedir, datos_plan):
    r = pedir("SOM de Marca A cerrando el año en 16 %", SOM, contexto={"ano": 2026})

    assert r.propuesta.operaciones[0].valores == pytest.approx({11: 0.13, 12: 0.16})
    assert "cada mes desde noviembre" in r.texto


def test_rn_173_respeta_el_corte_configurado(pedir, datos_plan):
    r = pedir("SOM de Marca A cerrando el año en 16 %", SOM, contexto={"ano": 2026}, datos=plan.aplicar_corte(datos_plan, "2026-08"))

    assert r.propuesta.operaciones[0].valores == pytest.approx({9: 0.115, 10: 0.13, 11: 0.145, 12: 0.16})
    assert "en agosto de 2026, el último real" in r.texto


def test_rn_173_la_cobertura_parte_del_ultimo_real(pedir, datos_plan):
    datos_plan.loc[(datos_plan["marca"] == "Marca A") & (datos_plan["periodo"] == "2026-10"), "colocacion_real"] = 80.0

    r = pedir("cobertura de Marca A cerrando el año en 1,4", {"variable": "cobertura", "marca": "Marca A", "cierre": 1.4})

    res, a = del_plan(datos_plan, r)
    assert res.cob[a] == pytest.approx(0.8 + 0.05 * np.arange(1, 13))
    assert "de 0,80 en octubre de 2026" in r.texto and "+0,050 cada mes" in r.texto


def test_rn_174_el_mercado_conserva_su_estacionalidad(pedir, datos_plan):
    meses = {m: 1000.0 + 100 * (m % 3) for m in range(1, 13)}
    previas = [s.FijarCeldas(tipo="fijar_celdas", variable="mercado", entidad="M1", valores=meses)]

    r = pedir("mercado M1 cerrando el año en 1.240 y sube de a poco", {"variable": "mercado", "mercado": "M1", "cierre": 1240}, operaciones=previas)

    res, _ = del_plan(datos_plan, r, previas)
    assert res.merc[0] == pytest.approx([v * (1 + 0.24 * m / 12) for m, v in meses.items()])
    assert "en diciembre: 1.000 → 1.240." in r.texto


def test_rn_174_la_evacuacion_recalcula_el_som(pedir, datos_plan):
    r = pedir("evacuación de Marca A cerrando el año en 220", {"variable": "evacuacion", "marca": "Marca A", "cierre": 220})

    res, a = del_plan(datos_plan, r)
    assert res.evac[a] == pytest.approx(100 + 10 * np.arange(1, 13))
    assert res.part[a, -1] == pytest.approx(0.22)
    assert "Total del año: 1.200 → 1.980." in r.texto


def test_rn_175_sin_ultimo_real_no_se_aplica(pedir, datos_plan):
    datos_plan.loc[(datos_plan["marca"] == "Marca A") & (datos_plan["periodo"] == "2026-10"), "evacuacion_real"] = np.nan

    r = pedir("SOM de Marca A cerrando el año en 16 %", SOM, datos=datos_plan)

    assert r.propuesta is None and "no tiene participación real en octubre de 2026" in r.texto


def test_rn_175_sin_cifra_en_diciembre_no_se_aplica(pedir):
    previas = [s.FijarCeldas(tipo="fijar_celdas", variable="mercado", entidad="M1", valores={12: 0})]

    r = pedir("mercado M1 cerrando el año en 1.240", {"variable": "mercado", "mercado": "M1", "cierre": 1240}, operaciones=previas)

    assert r.propuesta is None and "no tiene cifra en diciembre" in r.texto


@pytest.mark.parametrize("cierre", [90, 120])
def test_rn_175_un_som_de_tq_mayor_que_100_no_se_aplica(pedir, cierre):
    r = pedir(f"SOM de Marca A cerrando el año en {cierre} %", {**SOM, "cierre": cierre})

    assert not r.propuesta.simulacion.valida and r.texto.startswith("No se pudo aplicar: ")


def test_rn_175_una_meta_previa_que_lo_contradice_se_explica(pedir):
    previas = [s.FijarRestriccion(tipo="fijar_restriccion", variable="participacion", mercado="M1", entidad="Marca A", periodo="ano", valor=0.3)]

    r = pedir("SOM de Marca A cerrando el año en 16 %", SOM, operaciones=previas)

    assert not r.propuesta.simulacion.valida and "no quedan meses libres" in r.texto


def test_rn_175_con_otra_cifra_para_los_mismos_meses_se_piden_por_separado(pedir):
    marzo = ("fijar_celdas", {"variable": "participacion", "marca": "Marca A", "valores": {"3": 15}})

    r = pedir("SOM de Marca A cerrando el año en 16 % y marzo en 15 %", SOM, marzo)

    assert (r.propuesta, r.texto) == (None, h.EN_DOS_GRADUAL)


def test_dos_variables_distintas_van_en_la_misma_orden(pedir, datos_plan):
    r = pedir("SOM de Marca A cerrando en 16 % y mercado M1 cerrando en 1.200", SOM, {"variable": "mercado", "mercado": "M1", "cierre": 1200})

    res, a = del_plan(datos_plan, r)
    assert (res.merc[0, -1], res.part[a, -1]) == pytest.approx((1200, 0.16))


def test_sin_marca_o_sin_cifra_pregunta(pedir):
    sin_marca = pedir("SOM cerrando el año en 16 %", {"variable": "participacion", "cierre": 16})
    sin_cifra = pedir("sube el SOM de Marca A de a poco", {"variable": "participacion", "marca": "Marca A"})

    assert sin_marca.texto.startswith("¿De qué marca?") and sin_marca.pregunta == "planificador"
    assert (sin_cifra.texto, sin_cifra.pregunta) == (h.FALTA_CIERRE, "planificador")
