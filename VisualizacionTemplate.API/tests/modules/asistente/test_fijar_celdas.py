import pytest

from modules.planeacion.schemas import FijarCeldas

CTX = {"pais": "Colombia", "linea": "Analgésicos", "tipo_venta": "Comercial", "ano": 2027}
DEL_2026 = {"contexto": {"ano": 2026}}


@pytest.fixture
def fijar(conversar):
    def _fijar(mensaje="pon cifras", variable="mercado", mercado="M1", datos=None, contexto=None, operaciones=(), escenario=None, planes=(), **pedido):
        r, _ = conversar(mensaje, planificador=[("fijar_celdas", {"variable": variable, **pedido})], mercado=mercado, datos=datos,
                         contexto=contexto or {}, operaciones=list(operaciones), escenario=escenario, planes=list(planes))
        return r

    return _fijar


@pytest.fixture
def datos_escenarios(datos_plan):
    revisiones = {f"{variable}_rev{n}": 0.0 for variable in ("mercado", "evacuacion") for n in range(1, 5)}
    return datos_plan.assign(mercado_ppto=3000.0, evacuacion_ppto=300.0, **revisiones)


def valores_de(r):
    return r.propuesta.operaciones[0].valores


def trimestre(n, **valor):
    return {"alcance": "trimestre", "trimestre": n, **valor}


def ano(**valor):
    return {"alcance": "ano", **valor}


def test_rn_102_una_instruccion_de_cifras_llega_simulada_sin_escribir(fijar):
    r = fijar("Pon 1.200 en noviembre y 1.350 en diciembre", valores={"11": 1200, "12": 1350})

    op = r.propuesta.operaciones[0]
    assert (op.tipo, op.variable, op.entidad, op.valores) == ("fijar_celdas", "mercado", "M1", {11: 1200, 12: 1350})
    assert r.propuesta.simulacion.valida
    assert r.texto == "M1: noviembre 1.200, diciembre 1.350. Queda pendiente hasta «Guardar»."


@pytest.mark.parametrize("variable, valor, guardado, texto", [
    ("evacuacion", 50, 50, "Evacuación de Marca A: marzo 50."),
    ("cobertura", 1.2, 1.2, "Cobertura de Marca A: marzo 1,20."),
    ("participacion", 15, 0.15, "Participación de Marca A: marzo 15,0 %."),
])
def test_rn_102_fija_cualquiera_de_las_cuatro_variables_en_su_unidad(fijar, variable, valor, guardado, texto):
    r = fijar("pon Marca A en marzo", variable, marca="Marca A", valores={"3": valor})

    assert valores_de(r) == pytest.approx({3: guardado})
    assert r.propuesta.simulacion.valida and r.texto.startswith(texto)


def test_rn_57_fijar_una_participacion_trae_su_viabilidad(fijar):
    r = fijar("Fija el SOM de Marca A en 18 %", "participacion", marca="Marca A", periodos=[ano(total=18)])

    assert valores_de(r) == pytest.approx({m: 0.18 for m in range(1, 13)})
    assert r.viabilidad.semaforo == "rojo"
    assert [(x.agente, x.herramienta) for x in r.acciones] == [("planificador", "fijar_celdas"), ("analista", "evaluar_viabilidad")]


def test_rn_57_una_participacion_de_mas_de_cien_se_rechaza_con_su_motivo(fijar):
    r = fijar("Fija el SOM de Marca A en 150 %", "participacion", marca="Marca A", valores={"3": 150})

    assert not r.propuesta.simulacion.valida and r.texto.startswith("No se pudo aplicar:")


def test_rn_135_cada_mes_pone_la_misma_cifra_solo_en_los_meses_abiertos(fijar):
    assert valores_de(fijar("todos los meses en 40 mil millones", cada_mes=40000)) == {m: 40000 for m in range(1, 13)}
    assert valores_de(fijar("todos los meses en 5", cada_mes=5, contexto={"ano": 2026})) == {11: 5, 12: 5}


def test_rn_102_un_mes_cerrado_se_rechaza_en_la_simulacion(fijar):
    r = fijar("pon 100 en enero", valores={"1": 100}, **DEL_2026)

    assert not r.propuesta.simulacion.valida
    assert r.texto.startswith("No se pudo aplicar:") and "cerrado" in r.texto


@pytest.mark.parametrize("pedido, pregunta", [
    ({"variable": "mercado"}, "¿En qué mercado? Opciones: M1 o M2."),
    ({"variable": "mercado", "mercado": "M1"}, "¿En qué mercado? Opciones: M1 o M2."),
    ({"variable": "evacuacion"}, "¿De qué marca? Opciones: Marca A o Marca B o Marca C."),
    ({"variable": "evacuacion", "marca": "Marca A"}, "¿De qué marca? Opciones: Marca A o Marca B o Marca C."),
])
def test_rn_102_lo_que_el_planner_no_nombro_se_pregunta_aunque_el_modelo_lo_complete(conversar, pedido, pregunta):
    r, _ = conversar("pon 5 en noviembre", planificador=[("fijar_celdas", {**pedido, "valores": {"11": 5}})])

    assert (r.propuesta, r.texto) == (None, pregunta)


def test_rn_137_vale_la_marca_que_el_planner_nombro_antes_en_la_conversacion(conversar):
    r, _ = conversar("y en abril 600", planificador=[("fijar_celdas", {"variable": "evacuacion", "marca": "marca a", "valores": {"4": 60}})],
                     historial=[{"mensaje": "pon la evacuación de Marca A en 50 en marzo"}])

    assert r.propuesta.operaciones[0].entidad == "Marca A"


def test_con_un_mercado_filtrado_no_hace_falta_nombrarlo(fijar):
    assert fijar("pon 5 en noviembre", valores={"11": 5}).propuesta.operaciones[0].entidad == "M1"


@pytest.mark.parametrize("pedido", [{"mercado": "M2"}, {"variable": "evacuacion", "marca": "Marca C"}])
def test_con_un_mercado_filtrado_pedir_otro_no_deja_propuesta(conversar, pedido):
    r, _ = conversar("pon 5 en noviembre para M2 Marca C", mercado="M1",
                     planificador=[("fijar_celdas", {"variable": "mercado", "valores": {"11": 5}, **pedido})])

    assert r.propuesta is None and "Solo puedo trabajar con" in r.texto


def test_un_mercado_que_no_es_del_plan_que_se_ve_se_dice_sin_llamar_al_modelo(conversar):
    r, cliente = conversar("pon 5 en noviembre", mercado="Otro")

    assert (r.propuesta, cliente.pedidos) == (None, []) and "no es un mercado del plan que se ve" in r.texto


@pytest.mark.parametrize("filtro, valor", [("ano", 2026), ("pais", "Ecuador"), ("linea", "Vitaminas"), ("tipo_venta", "Institucional")])
def test_una_instruccion_de_otro_filtro_no_deja_propuesta_y_lo_dice(fijar, filtro, valor):
    r = fijar("pon 5 en noviembre", valores={"11": 5}, **{filtro: valor})

    assert r.propuesta is None
    assert "otro filtro" in r.texto and str(valor) in r.texto


def test_un_filtro_igual_al_de_la_pantalla_no_estorba(fijar):
    assert valores_de(fijar("pon 5 en noviembre de 2027", valores={"11": 5}, ano=2027, pais="colombia")) == {11: 5}


def test_rn_104_el_trimestre_se_reparte_proporcional_a_lo_que_se_ve_incluidos_los_meses_ya_digitados(fijar):
    digitado = FijarCeldas(tipo="fijar_celdas", variable="mercado", entidad="M1", valores={4: 500})

    r = fijar("pon el trimestre 2 en 5.000", periodos=[trimestre(2, total=5000)], operaciones=[digitado])

    assert valores_de(r) == pytest.approx({4: 1000, 5: 2000, 6: 2000})
    assert r.propuesta.simulacion.valida
    assert r.texto.startswith("M1: trimestre 2 5.000, repartido proporcionalmente entre los meses")


def test_rn_104_el_total_ano_se_reparte_entre_los_doce_meses(fijar):
    r = fijar("pon el año en 24.000", periodos=[ano(total=24000)])

    assert valores_de(r) == pytest.approx({m: 2000 for m in range(1, 13)})
    assert "total año 24.000" in r.texto


def test_rn_104_el_crecimiento_ajusta_el_total_año_sobre_el_año_en_curso_que_se_ve(fijar, datos_escenarios):
    r = fijar("crezca el año 10 %", periodos=[ano(crecimiento_pct=10)], datos=datos_escenarios, escenario="PPTO")

    assert sum(valores_de(r).values()) == pytest.approx(17600)
    assert valores_de(r)[1] == pytest.approx(17600 / 12)
    assert "total año 17.600 (+10,0 % frente a 16.000)" in r.texto


def test_rn_104_la_evacuacion_de_una_marca_crece_sobre_su_propia_base(fijar, datos_escenarios):
    r = fijar("que la evacuación de Marca A crezca 10 % en el T3", "evacuacion", marca="Marca A", periodos=[trimestre(3, crecimiento_pct=10)],
              datos=datos_escenarios, escenario="PPTO")

    assert valores_de(r) == pytest.approx({7: 110, 8: 110, 9: 110})
    assert "frente a 300" in r.texto


def test_rn_104_el_crecimiento_cuenta_los_estimados_digitados(fijar, datos_escenarios):
    digitado = FijarCeldas(tipo="fijar_celdas", variable="mercado", entidad="M1", valores={11: 5000})

    r = fijar("crezca el año 10 %", periodos=[ano(crecimiento_pct=10)], datos=datos_escenarios, escenario="PPTO",
              planes=[{"contexto": {**CTX, "ano": 2026}, "operaciones": [digitado]}])

    assert "frente a 18.000" in r.texto


def test_rn_104_el_crecimiento_sigue_el_escenario_de_la_pantalla(fijar, datos_escenarios):
    datos = datos_escenarios.assign(mercado_rev2=lambda d: d["mercado_ppto"] * 2)

    r = fijar("no crezca el año", periodos=[ano(crecimiento_pct=0)], datos=datos, escenario="2DA. REV.")

    assert sum(valores_de(r).values()) == pytest.approx(10 * 1000 + 2 * 6000)


@pytest.mark.parametrize("contexto, escenario, frase", [
    ({}, None, "solo se puede pedir desde SO Móvil"),
    ({"ano": 2026}, "PPTO", "año siguiente al año en curso"),
])
@pytest.mark.parametrize("periodo", [ano(crecimiento_pct=10), trimestre(4, crecimiento_pct=2)])
def test_el_crecimiento_sin_la_pantalla_de_so_movil_se_rechaza_con_su_motivo(fijar, datos_escenarios, contexto, escenario, frase, periodo):
    r = fijar("crezca", periodos=[periodo], datos=datos_escenarios, contexto=contexto, escenario=escenario)

    assert r.propuesta is None and frase in r.texto


def test_un_crecimiento_de_participacion_se_rechaza_con_su_motivo(fijar):
    r = fijar("crezca el SOM de Marca A 2 %", "participacion", marca="Marca A", periodos=[ano(crecimiento_pct=2)])

    assert r.propuesta is None and "solo se puede pedir para el mercado y la evacuación" in r.texto


def test_un_total_menor_que_lo_ya_cerrado_se_rechaza(fijar):
    r = fijar("pon el trimestre 4 en 500", periodos=[trimestre(4, total=500)], **DEL_2026)

    assert r.propuesta is None and "menor que lo ya cerrado" in r.texto


def test_el_trimestre_con_meses_cerrados_solo_reparte_en_los_abiertos(fijar):
    r = fijar("pon el trimestre 4 en 4.000", periodos=[trimestre(4, total=4000)], **DEL_2026)

    assert valores_de(r) == pytest.approx({11: 1500, 12: 1500})


@pytest.mark.parametrize("periodos", [
    [], [trimestre(2)], [trimestre(2, total=100, crecimiento_pct=5)], [ano()], [ano(total=100, crecimiento_pct=5)], [{"alcance": "trimestre", "total": 5}],
])
def test_una_instruccion_incompleta_pide_el_dato_con_un_ejemplo(fijar, periodos):
    r = fijar("pon algo", periodos=periodos)

    assert r.propuesta is None and r.texto.startswith("Indíqueme el mes, el trimestre o el año")


def test_un_crecimiento_de_menos_cien_por_ciento_o_peor_se_rechaza(fijar):
    r = fijar("baje el año 100 %", periodos=[ano(crecimiento_pct=-100)])

    assert r.propuesta is None and "-100 %" in r.texto


def test_rn_104_el_crecimiento_de_un_trimestre_se_mide_contra_el_mismo_trimestre_del_año_en_curso(fijar, datos_escenarios):
    r = fijar("pon el crecimiento del trimestre 3 en 2 %", periodos=[trimestre(3, crecimiento_pct=2)], datos=datos_escenarios, escenario="PPTO")

    assert valores_de(r) == pytest.approx({7: 1020, 8: 1020, 9: 1020})
    assert "trimestre 3 3.060 (+2,0 % frente a 3.000)" in r.texto


def test_el_trimestre_con_meses_cerrados_crece_sobre_su_base_y_reparte_solo_en_los_abiertos(fijar, datos_escenarios):
    r = fijar("el trimestre 4 crece 10 %", periodos=[trimestre(4, crecimiento_pct=10)], datos=datos_escenarios, escenario="PPTO")

    assert sum(valores_de(r).values()) == pytest.approx(7700)
    assert set(valores_de(r)) == {10, 11, 12}
    assert "frente a 7.000" in r.texto


def test_rn_104_dos_trimestres_con_crecimiento_distinto_se_aplican_en_una_sola_propuesta(fijar, datos_escenarios):
    r = fijar("el T2 crece 5 % y el T3 3 %", periodos=[trimestre(2, crecimiento_pct=5), trimestre(3, crecimiento_pct=3)],
              datos=datos_escenarios, escenario="PPTO")

    assert len(r.propuesta.operaciones) == 1
    assert valores_de(r) == pytest.approx({4: 1050, 5: 1050, 6: 1050, 7: 1030, 8: 1030, 9: 1030})
    assert "trimestre 2 3.150 (+5,0 %" in r.texto and "trimestre 3 3.090 (+3,0 %" in r.texto


def test_rn_104_un_trimestre_en_porcentaje_y_otro_en_valor_se_aplican_juntos(fijar, datos_escenarios):
    r = fijar("el T2 crece 5 % y el T3 en 6.000", periodos=[trimestre(2, crecimiento_pct=5), trimestre(3, total=6000)],
              datos=datos_escenarios, escenario="PPTO")

    assert valores_de(r) == pytest.approx({4: 1050, 5: 1050, 6: 1050, 7: 2000, 8: 2000, 9: 2000})


def test_rn_104_un_trimestre_y_un_mes_suelto_se_aplican_juntos(fijar):
    r = fijar("T2 en 9.000 y noviembre 700", periodos=[trimestre(2, total=9000)], valores={"11": 700})

    assert valores_de(r) == pytest.approx({4: 3000, 5: 3000, 6: 3000, 11: 700})


@pytest.mark.parametrize("pedido", [
    {"periodos": [trimestre(2, total=100), ano(total=100)]},
    {"periodos": [trimestre(2, total=100), trimestre(2, total=200)]},
    {"periodos": [trimestre(2, total=100)], "valores": {"4": 5}},
])
def test_rn_104_los_periodos_solapados_se_rechazan_sin_propuesta(fijar, pedido):
    r = fijar("pon varios", **pedido)

    assert r.propuesta is None and "se solapan" in r.texto


def test_un_periodo_repetido_o_vacio_junto_a_los_meses_no_estorba(fijar):
    r = fijar("SOM de Marca A en 10 %", "participacion", marca="Marca A", cada_mes=10, periodos=[ano(total=10), ano()])

    assert valores_de(r) == pytest.approx({m: 0.10 for m in range(1, 13)})


def test_rn_104_si_un_periodo_falla_no_se_aplica_ninguno(fijar, datos_escenarios):
    r = fijar("dos periodos", periodos=[trimestre(2, total=5000), trimestre(3, total=1000, crecimiento_pct=2)], datos=datos_escenarios, escenario="PPTO")

    assert r.propuesta is None and r.texto.startswith("Indíqueme el mes, el trimestre o el año")
