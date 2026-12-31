import pandas as pd
import pytest

from modules.asistente import herramientas as h
from modules.asistente import service
from modules.planeacion import schemas as s
from modules.planeacion import service as plan

CTX = s.Contexto(pais="Colombia", linea="Analgésicos", tipo_venta="Comercial", ano=2027)
EVACUACION = {"nivel": "linea", "total_evacuacion": 620, "mes": 3}


@pytest.fixture
def pedir(conversar):
    def _pedir(mensaje, *llamadas, **solicitud):
        return conversar(mensaje, planificador=[x if isinstance(x, tuple) else ("distribuir_total", x) for x in llamadas], **solicitud)[0]

    return _pedir


@pytest.fixture
def en_dos_mercados(datos_plan) -> pd.DataFrame:
    return pd.concat([datos_plan, datos_plan[datos_plan["marca"] == "Marca C"].assign(marca="Marca A")], ignore_index=True)


def marzo(datos, r, ano=2027, previas=(), mes=3):
    base, res = plan.calcular(datos, CTX.model_copy(update={"ano": ano}), [*previas, *r.propuesta.operaciones])
    return dict(zip(base.mercados, res.merc[:, mes - 1])), dict(zip(base.nombres, res.evac[:, mes - 1])), dict(zip(base.nombres, res.part[:, mes - 1]))


def test_rn_168_reparte_la_evacuacion_de_la_linea_por_el_peso_actual_y_recalcula_el_som(pedir, datos_plan):
    r = pedir("evacuación de la línea en 620 en marzo", EVACUACION)

    mercado, evacuacion, som = marzo(datos_plan, r)
    assert evacuacion == pytest.approx({"Marca A": 200, "Marca B": 400, "Marca C": 20})
    assert mercado == pytest.approx({"M1": 1000, "M2": 100})
    assert som == pytest.approx({"Marca A": 0.2, "Marca B": 0.4, "Marca C": 0.2})
    assert {m for op in r.propuesta.operaciones for m in op.valores} == {3}
    assert r.texto.startswith("Evacuación total línea en marzo: 310 → 620. Marca A 100 → 200; Marca B 200 → 400; Marca C 10 → 20.")


def test_rn_169_lo_congelado_conserva_su_cifra_y_la_diferencia_va_a_las_demas(pedir, datos_plan):
    r = pedir("evacuación de la línea en 520 en marzo sin tocar Marca A", {**EVACUACION, "total_evacuacion": 520, "congelar": [{"marca": "Marca A"}]})

    assert marzo(datos_plan, r)[1] == pytest.approx({"Marca A": 100, "Marca B": 400, "Marca C": 20})
    assert "Marca A" not in {op.entidad for op in r.propuesta.operaciones} and "Sin tocar: Marca A." in r.texto


def test_rn_169_congelar_un_mercado_congela_todas_sus_marcas(pedir, datos_plan):
    r = pedir("evacuación de la línea en 330 en marzo sin tocar M1", {**EVACUACION, "total_evacuacion": 330, "congelar": [{"mercado": "M1"}]})

    assert marzo(datos_plan, r)[1] == pytest.approx({"Marca A": 100, "Marca B": 200, "Marca C": 30})


def test_rn_170_al_cambiar_solo_el_mercado_la_evacuacion_se_mantiene_y_cambia_el_som(pedir, datos_plan):
    previas = [s.FijarCeldas(tipo="fijar_celdas", variable="participacion", mercado="M1", entidad="Marca A", valores={3: 0.18})]
    r = pedir("mercado de la línea en 2.200 en marzo", {"nivel": "linea", "total_mercado": 2200, "mes": 3}, operaciones=previas)

    mercado, evacuacion, som = marzo(datos_plan, r, previas=previas)
    assert mercado == pytest.approx({"M1": 2000, "M2": 200})
    assert evacuacion == pytest.approx({"Marca A": 180, "Marca B": 200, "Marca C": 10})
    assert som["Marca A"] == pytest.approx(0.09)
    assert "La evacuación se mantiene" in r.texto


def test_mercado_y_evacuacion_en_una_misma_orden(pedir, datos_plan):
    r = pedir("línea: mercado en 2.200 y evacuación en 620 en marzo", {**EVACUACION, "total_mercado": 2200})

    mercado, evacuacion, som = marzo(datos_plan, r)
    assert (sum(mercado.values()), sum(evacuacion.values())) == pytest.approx((2200, 620))
    assert som == pytest.approx({"Marca A": 0.1, "Marca B": 0.2, "Marca C": 0.1})


def test_rn_168_el_total_de_un_mercado_solo_mueve_sus_marcas(pedir, datos_plan):
    r = pedir("evacuación de M1 en 600 en marzo", {**EVACUACION, "nivel": "mercado", "mercado": "M1", "total_evacuacion": 600})

    assert marzo(datos_plan, r)[1] == pytest.approx({"Marca A": 200, "Marca B": 400, "Marca C": 10})


def test_los_meses_cerrados_no_se_tocan_y_se_descuentan_del_total(pedir, datos_plan):
    base, antes = plan.calcular(datos_plan, CTX.model_copy(update={"ano": 2026}), [])
    cerrado = float(antes.evac[:, base.cerrado].sum())
    r = pedir("evacuación de la línea del año", {"nivel": "linea", "total_evacuacion": cerrado + 1240}, contexto={"ano": 2026})

    _, res = plan.calcular(datos_plan, CTX.model_copy(update={"ano": 2026}), r.propuesta.operaciones)
    assert float(res.evac.sum()) == pytest.approx(cerrado + 1240)
    assert res.evac[:, base.cerrado] == pytest.approx(antes.evac[:, base.cerrado])
    assert {m for op in r.propuesta.operaciones for m in op.valores} == {11, 12}


def test_rn_168_el_total_de_una_marca_se_reparte_entre_sus_mercados(pedir, en_dos_mercados):
    r = pedir("total de Marca A en todos sus mercados en 220 en marzo", {**EVACUACION, "nivel": "marca", "marca": "Marca A", "total_evacuacion": 220}, datos=en_dos_mercados)

    evacuacion = marzo(en_dos_mercados, r)[1]
    assert (evacuacion["Marca A (M1)"], evacuacion["Marca A (M2)"], evacuacion["Marca B"]) == pytest.approx((200, 20, 200))


def test_rn_167_si_no_dice_todos_sus_mercados_pregunta_en_cual(pedir, en_dos_mercados):
    r = pedir("evacuación de Marca A en 220 en marzo", {**EVACUACION, "nivel": "marca", "marca": "Marca A", "total_evacuacion": 220}, datos=en_dos_mercados)

    assert (r.propuesta, r.pregunta) == (None, "planificador") and "¿En cuál? Opciones: M1 o M2." in r.texto


@pytest.mark.parametrize("mensaje, congelado, quietas", [
    ("sin tocar Marca A", {"marca": "Marca A"}, {"Marca A (M1)", "Marca A (M2)"}),
    ("sin tocar Marca A de M2", {"marca": "Marca A", "mercado": "M2"}, {"Marca A (M2)"}),
])
def test_rn_169_una_marca_se_congela_en_todos_sus_mercados_salvo_que_se_nombre_uno(pedir, en_dos_mercados, mensaje, congelado, quietas):
    r = pedir(f"evacuación de la línea en 900 en marzo {mensaje}", {**EVACUACION, "total_evacuacion": 900, "congelar": [congelado]}, datos=en_dos_mercados)

    evacuacion, antes = marzo(en_dos_mercados, r)[1], {"Marca A (M1)": 100, "Marca A (M2)": 10, "Marca B": 200, "Marca C": 10}
    assert {n for n in antes if evacuacion[n] == pytest.approx(antes[n])} == quietas
    assert sum(evacuacion.values()) == pytest.approx(900)


def test_rn_168_con_un_mercado_filtrado_la_linea_completa_cambia_y_lo_dice(pedir, datos_plan):
    r = pedir("evacuación de la línea en 620 en marzo", EVACUACION, mercado="M1")

    assert marzo(datos_plan, r)[1]["Marca C"] == pytest.approx(20)
    assert "También cambia lo que no se ve con el filtro: M2." in r.texto


def test_rn_168_el_total_de_las_marcas_sin_nombrar_una_es_el_de_la_linea(pedir, datos_plan):
    r = pedir("el total de las marcas en 620 en marzo", {**EVACUACION, "nivel": "marca"})

    assert marzo(datos_plan, r)[1] == pytest.approx({"Marca A": 200, "Marca B": 400, "Marca C": 20})


@pytest.mark.parametrize("mensaje, nivel", [("evacuación en 620 en marzo", None), ("evacuación en 620 en marzo", "linea")])
def test_rn_168_si_no_se_dice_el_nivel_lo_pregunta_aunque_el_modelo_lo_suponga(pedir, mensaje, nivel):
    r = pedir(mensaje, {**EVACUACION, "nivel": nivel})

    assert (r.propuesta, r.texto, r.pregunta) == (None, h.FALTA_NIVEL, "planificador")


@pytest.mark.parametrize("mensaje, pedido, frase", [
    ("la línea en 50 en marzo sin tocar Marca A", {"total_evacuacion": 50, "congelar": [{"marca": "Marca A"}]}, "50 es menor que lo cerrado y lo que no se toca en marzo (100)."),
    ("la línea en 500 en marzo sin tocar M1 ni M2", {"congelar": [{"mercado": "M1"}, {"mercado": "M2"}]}, "no hay dónde repartir"),
    ("la línea en marzo", {"total_evacuacion": None}, h.FALTA_TOTAL),
    ("mercado de la línea en 2.000 sin tocar Marca A", {"total_evacuacion": None, "total_mercado": 2000, "congelar": [{"marca": "Marca A"}]}, "Para dejar algo igual, nombre un mercado."),
    ("la línea crece 5 %", {"total_evacuacion": None, "crecimiento_evacuacion_pct": 5}, "solo se puede pedir desde SO Móvil"),
])
def test_rn_171_si_no_se_puede_repartir_no_aplica_nada_y_dice_por_que(pedir, mensaje, pedido, frase):
    r = pedir(mensaje, {**EVACUACION, **pedido})

    assert r.propuesta is None and frase in r.texto


def test_rn_171_un_mes_cerrado_y_un_plan_en_cero_no_se_reparten(pedir):
    ceros = [s.FijarCeldas(tipo="fijar_celdas", variable="evacuacion", mercado=m, entidad=x, valores={3: 0}) for m, x in (("M1", "Marca A"), ("M1", "Marca B"), ("M2", "Marca C"))]

    assert "No hay meses abiertos en marzo" in pedir("la línea en marzo", EVACUACION, contexto={"ano": 2026}).texto
    assert "No hay cifras actuales" in pedir("la línea en marzo", EVACUACION, operaciones=ceros).texto


def test_rn_171_un_som_mayor_que_100_no_se_aplica(pedir):
    r = pedir("evacuación de la línea en 9.000 en marzo", {**EVACUACION, "total_evacuacion": 9000})

    assert not r.propuesta.simulacion.valida and r.texto.startswith("No se pudo aplicar: Las marcas TQ de M1 suman")


def test_rn_171_un_total_y_una_cifra_de_lo_que_lo_compone_se_piden_por_separado(pedir):
    marca = ("fijar_celdas", {"variable": "participacion", "marca": "Marca A", "valores": {"3": 15}})

    r = pedir("evacuación de la línea en 620 y SOM de Marca A en 15 en marzo", EVACUACION, marca)

    assert (r.propuesta, r.texto) == (None, service.EN_DOS_REPARTOS)


def test_un_cambio_explicito_manda_sobre_la_evacuacion_que_se_mantiene(pedir, datos_plan):
    marca = ("fijar_celdas", {"variable": "participacion", "marca": "Marca A", "valores": {"3": 15}})

    r = pedir("SOM de Marca A en 15 y mercado de la línea en 2.200 en marzo", marca, {"nivel": "linea", "total_mercado": 2200, "mes": 3})

    assert marzo(datos_plan, r)[1:] == (pytest.approx({"Marca A": 300, "Marca B": 200, "Marca C": 10}), pytest.approx({"Marca A": 0.15, "Marca B": 0.1, "Marca C": 0.05}))


def test_el_modelo_que_reparte_un_solo_mercado_recibe_el_error(conversar, cliente_falso):
    malo = ("distribuir_total", {"nivel": "mercado", "mercado": "M1", "total_mercado": 2000})
    bueno = ("fijar_celdas", {"variable": "mercado", "mercado": "M1", "valores": {"3": 2000}})
    cliente = cliente_falso(orquestador=[[("delegar_planificador", {"continua": False})]], planificador=[[malo], [bueno]])

    r, _ = conversar("mercado M1 en 2.000 en marzo", cliente=cliente)

    assert "fijar_celdas" in cliente.de("planificador")[1]["messages"][-1]["content"][0]["content"]
    assert [x.herramienta for x in r.acciones] == ["fijar_celdas"]


def test_el_crecimiento_se_mide_contra_el_ano_anterior_de_toda_la_linea(pedir, datos_plan):
    informe = plan.so_movil(datos_plan, s.SolicitudSoMovil(escenario="PPTO", pais="Colombia", tipo_venta="Comercial", linea="Analgésicos"))
    previo = sum(next(c for c in informe.evacuacion if c.clave == "nueva_0").valores[:3])

    r = pedir("la evacuación de la línea crece 10 % en el trimestre 1", {"nivel": "linea", "crecimiento_evacuacion_pct": 10, "periodo": "T1"}, escenario="PPTO")

    _, res = plan.calcular(datos_plan, CTX, r.propuesta.operaciones)
    assert float(res.evac[:, :3].sum()) == pytest.approx(previo * 1.1)
    assert "+10,0 % frente a" in r.texto


def test_un_plan_que_pasaria_del_limite_de_cambios_no_se_aplica(pedir):
    llenas = [s.FijarCeldas(tipo="fijar_celdas", variable="mercado", entidad="M1", valores={1: 1000})] * (s.MAX_OPERACIONES - 2)

    r = pedir("evacuación de la línea en 620 en marzo", EVACUACION, operaciones=llenas)

    assert (r.propuesta, r.texto) == (None, service.PLAN_LLENO)


def test_rn_171_unas_marcas_foco_previas_que_lo_contradicen_se_explican(pedir):
    previas = [s.RedistribuirMarcas(tipo="redistribuir_marcas", periodo="ano", focos=[s.Foco(mercado="M1", marca="Marca A", cifra=1200)], total_linea=4000)]

    r = pedir("evacuación de la línea en 4.400", {"nivel": "linea", "total_evacuacion": 4400}, operaciones=previas)

    assert not r.propuesta.simulacion.valida and r.texto.startswith("No se pudo aplicar: Evacuación de Marca A (ano)")
