import numpy as np
import pandas as pd
import pytest

from modules.planeacion import schemas as s
from modules.planeacion import service

CTX = s.Contexto(pais="Colombia", linea="Analgésicos", tipo_venta="Comercial", ano=2027)


MERCADO_DE = {"Marca A": "M1", "Marca B": "M1", "Marca C": "M2"}


def fijar(variable, entidad, valores):
    return s.FijarCeldas(tipo="fijar_celdas", variable=variable, mercado=MERCADO_DE.get(entidad), entidad=entidad, valores=valores)


def restriccion(variable, entidad, periodo, valor, metodo="estacionalidad", curva=None):
    return s.FijarRestriccion(tipo="fijar_restriccion", variable=variable, mercado=MERCADO_DE.get(entidad), entidad=entidad, periodo=periodo,
                              valor=valor, metodo=metodo, curva=curva)


def fila(bloque, clave):
    return next(f for f in bloque.filas if f.clave == clave)


def bloque(datos, operaciones, ctx=CTX):
    base, resultado = service.calcular(datos, ctx, operaciones)
    return service.armar_bloque(base, resultado)


def test_cv_01_01_el_mercado_del_total_linea_suma_sus_mercados(datos_plan):
    b = bloque(datos_plan, [fijar("mercado", "M1", {1: 400}), fijar("mercado", "M2", {1: 600})])

    assert fila(b, "linea|mercado").valores[0] == 1000


def test_cv_02_01_la_participacion_acumulada_pondera_por_el_mercado(datos_plan):
    b = bloque(datos_plan, [
        fijar("mercado", "M1", {1: 1000, 2: 3000, 3: 0}),
        fijar("participacion", "Marca A", {1: 0.10, 2: 0.20}),
    ])

    assert fila(b, "marca|Marca A|participacion").totales["T1"] == pytest.approx(0.175)


def test_cv_02_02_en_modo_alterno_la_participacion_se_despeja(datos_plan):
    b = bloque(datos_plan, [fijar("mercado", "M1", {1: 2000}), fijar("evacuacion", "Marca A", {1: 300})])

    assert fila(b, "marca|Marca A|participacion").valores[0] == pytest.approx(0.15)
    assert b.modos["Marca A"][0] == "participacion"


def test_cv_03_01_evacuacion_es_mercado_por_participacion(datos_plan):
    b = bloque(datos_plan, [fijar("participacion", "Marca A", {1: 0.125})])

    assert fila(b, "marca|Marca A|evacuacion").valores[0] == pytest.approx(125)
    assert fila(b, "marca|Marca A|participacion").estados[0] == "fijado"
    assert fila(b, "marca|Marca A|evacuacion").estados[0] == "calculado"


def test_cv_04_01_la_cobertura_acumulada_pondera_por_la_evacuacion(datos_plan):
    b = bloque(datos_plan, [
        fijar("mercado", "M1", {3: 0}),
        fijar("participacion", "Marca A", {1: 0.10, 2: 0.30}),
        fijar("cobertura", "Marca A", {1: 1.2, 2: 1.0}),
    ])

    assert fila(b, "marca|Marca A|cobertura").totales["T1"] == pytest.approx(1.05)


def test_cv_05_01_colocacion_es_evacuacion_por_cobertura(datos_plan):
    b = bloque(datos_plan, [fijar("participacion", "Marca A", {1: 0.125}), fijar("cobertura", "Marca A", {1: 1.10})])

    assert fila(b, "marca|Marca A|colocacion").valores[0] == pytest.approx(137.5)


def test_cv_05_02_el_llenado_de_piscina_suma_a_colocacion_inventario_y_cobertura(datos_plan):
    sin_evento = [fijar("participacion", "Marca A", {3: 0.10}), fijar("cobertura", "Marca A", {3: 1.10})]
    evento = s.RegistrarEvento(tipo="registrar_evento", mercado="M1", entidad="Marca A", mes=3, nombre="Llenado", monto=50)

    antes, despues = bloque(datos_plan, sin_evento), bloque(datos_plan, [*sin_evento, evento])

    assert fila(despues, "marca|Marca A|colocacion").valores[2] == pytest.approx(160)
    assert fila(despues, "marca|Marca A|cobertura").valores[2] == pytest.approx(1.6)
    diferencia = fila(despues, "marca|Marca A|inventario").valores[2] - fila(antes, "marca|Marca A|inventario").valores[2]
    assert diferencia == pytest.approx(50)


def test_cv_06_01_y_cv_07_01_inventario_y_dias_proyectados(datos_plan):
    b = bloque(datos_plan, [fijar("participacion", "Marca A", {1: 0.12}), fijar("cobertura", "Marca A", {1: 1.25})])

    inventario = fila(b, "marca|Marca A|inventario").valores
    assert inventario[0] == pytest.approx(230)
    assert fila(b, "marca|Marca A|dias_inventario").valores[0] == pytest.approx(57.5)
    assert inventario[1] == pytest.approx(230)


def test_rn_75_inventario_de_trimestre_y_ano_es_la_foto_del_ultimo_mes(datos_plan):
    b = bloque(datos_plan, [s.RegistrarEvento(tipo="registrar_evento", mercado="M1", entidad="Marca A", mes=2, nombre="Llenado", monto=30)])

    inventario = fila(b, "marca|Marca A|inventario")
    assert inventario.totales["T1"] == inventario.valores[2]
    assert inventario.totales["ano"] == inventario.valores[11]


def test_rn_77_el_total_linea_no_trae_inventario(datos_plan):
    assert not [f for f in bloque(datos_plan, []).filas if f.tipo == "linea" and f.variable in ("inventario", "dias_inventario")]


def test_cv_09_01_la_cobertura_por_defecto_es_la_historica_de_seis_meses(datos_plan):
    base = service.construir_base(datos_plan, CTX)

    assert base.cob_hist[base.nombres.index("Marca A")] == pytest.approx(1.0)


def test_cv_10_01_la_estacionalidad_sale_de_los_ultimos_12_meses(datos_plan):
    base = service.construir_base(datos_plan, CTX)
    pesos = base.estacionalidad_merc[base.mercados.index("M2")]

    assert pesos[0] == pytest.approx(0.10)
    assert pesos[11] == pytest.approx(0.20)
    assert pesos.sum() == pytest.approx(1.0)


def test_rn_08_la_restriccion_reparte_el_residual_solo_en_meses_no_fijados(datos_plan):
    b = bloque(datos_plan, [
        fijar("evacuacion", "Marca A", {1: 300}),
        restriccion("evacuacion", "Marca A", "T1", 900, metodo="iguales"),
    ])

    evac = fila(b, "marca|Marca A|evacuacion")
    assert evac.valores[:3] == [300, 300, 300]
    assert evac.estados[:3] == ["fijado", "restriccion", "restriccion"]


def test_rn_08_una_celda_fijada_despues_de_la_restriccion_mantiene_el_total(datos_plan):
    b = bloque(datos_plan, [
        restriccion("evacuacion", "Marca A", "T1", 900, metodo="iguales"),
        fijar("evacuacion", "Marca A", {1: 500}),
    ])

    assert fila(b, "marca|Marca A|evacuacion").valores[:3] == [500, 200, 200]


def test_rn_09_resto_de_ano_reparte_solo_en_meses_abiertos(datos_plan):
    b = bloque(datos_plan, [restriccion("evacuacion", "Marca A", "resto", 500, metodo="iguales")],
               ctx=CTX.model_copy(update={"ano": 2026}))

    evac = fila(b, "marca|Marca A|evacuacion")
    assert evac.estados[:10] == ["cerrado"] * 10
    assert evac.valores[10:] == [250, 250]
    assert evac.totales["resto"] == 500


@pytest.mark.parametrize("op", [
    fijar("participacion", "Marca A", {1: 0.2}),
    s.RegistrarEvento(tipo="registrar_evento", mercado="M1", entidad="Marca A", mes=1, nombre="Llenado", monto=50),
])
def test_rn_09_un_mes_cerrado_no_se_edita(datos_plan, op):
    simulacion = service.simular(datos_plan, CTX.model_copy(update={"ano": 2026}), [], [op])

    assert not simulacion.valida and "2026-01 está cerrado" in simulacion.errores[0]


def test_rn_131_el_real_manda_sobre_lo_que_ya_estaba_digitado_en_el_mes(datos_plan):
    ctx = CTX.model_copy(update={"ano": 2026})
    digitado = [fijar("mercado", "M1", {1: 9999}), fijar("evacuacion", "Marca A", {1: 1}), fijar("cobertura", "Marca A", {1: 5}),
                s.RegistrarEvento(tipo="registrar_evento", mercado="M1", entidad="Marca A", mes=1, nombre="Llenado", monto=50)]

    assert bloque(datos_plan, digitado, ctx=ctx) == bloque(datos_plan, [], ctx=ctx)


def test_rn_10_la_curva_personalizada_define_el_reparto(datos_plan):
    curva = [2, 1, 1] + [0] * 9
    b = bloque(datos_plan, [restriccion("mercado", "M1", "T1", 4000, metodo="curva", curva=curva)])

    assert fila(b, "mercado|M1").valores[:3] == [2000, 1000, 1000]


def test_rn_11_las_marcas_foco_dejan_el_residual_a_las_demas(datos_plan):
    op = s.RedistribuirMarcas(tipo="redistribuir_marcas", periodo="ano", focos=[{"mercado": "M1", "marca": "Marca A", "cifra": 2000}], total_linea=5000)

    b = bloque(datos_plan, [op])

    assert fila(b, "marca|Marca A|evacuacion").totales["ano"] == pytest.approx(2000)
    resto = fila(b, "marca|Marca B|evacuacion").totales["ano"] + fila(b, "marca|Marca C|evacuacion").totales["ano"]
    assert resto == pytest.approx(3000)
    assert fila(b, "linea|evacuacion").totales["ano"] == pytest.approx(5000)


def test_rn_12_marcas_foco_que_superan_el_total_linea_se_rechazan(datos_plan):
    op = s.RedistribuirMarcas(tipo="redistribuir_marcas", periodo="ano", focos=[{"mercado": "M1", "marca": "Marca A", "cifra": 6000}], total_linea=5000)

    with pytest.raises(service.ContradiccionError, match="superan el total línea"):
        bloque(datos_plan, [op])


def test_rn_12_participaciones_tq_de_un_mercado_sobre_100_se_rechazan(datos_plan):
    with pytest.raises(service.ContradiccionError, match="suman"):
        bloque(datos_plan, [fijar("participacion", "Marca A", {1: 0.7}), fijar("participacion", "Marca B", {1: 0.5})])


def test_rn_13_la_participacion_agregada_cuadra_con_la_curva_del_mercado(datos_plan):
    b = bloque(datos_plan, [
        fijar("mercado", "M1", {1: 1000, 2: 3000, 3: 2000}),
        fijar("participacion", "Marca A", {1: 0.10}),
        restriccion("participacion", "Marca A", "T1", 0.20),
    ])

    part = fila(b, "marca|Marca A|participacion")
    assert part.totales["T1"] == pytest.approx(0.20)
    assert part.valores[1] == pytest.approx(part.valores[2])


def test_rn_02_cambiar_el_modo_conserva_la_cifra_y_cambia_que_se_mantiene(datos_plan):
    ops = [fijar("participacion", "Marca A", {1: 0.12}),
           s.CambiarModo(tipo="cambiar_modo", mercado="M1", entidad="Marca A", deriva="participacion", meses=[1])]

    antes = fila(bloque(datos_plan, ops), "marca|Marca A|evacuacion").valores[0]
    despues = bloque(datos_plan, [*ops, fijar("mercado", "M1", {1: 2000})])

    assert antes == pytest.approx(120)
    assert fila(despues, "marca|Marca A|evacuacion").valores[0] == pytest.approx(120)
    assert fila(despues, "marca|Marca A|participacion").valores[0] == pytest.approx(0.06)


def test_una_restriccion_superada_por_otra_operacion_no_se_aplica(datos_plan):
    ops = [restriccion("participacion", "Marca A", "ano", 0.2),
           s.RedistribuirMarcas(tipo="redistribuir_marcas", periodo="ano", focos=[{"mercado": "M1", "marca": "Marca A", "cifra": 2000}], total_linea=5000)]

    assert fila(bloque(datos_plan, ops), "marca|Marca A|evacuacion").totales["ano"] == pytest.approx(2000)


def test_liberar_una_celda_vuelve_al_valor_calculado(datos_plan):
    b = bloque(datos_plan, [fijar("participacion", "Marca A", {1: 0.3}), fijar("participacion", "Marca A", {1: None})])

    assert fila(b, "marca|Marca A|participacion").estados[0] == "calculado"
    assert fila(b, "marca|Marca A|participacion").valores[0] == pytest.approx(0.10)


def test_rn_17_alerta_cuando_los_dias_salen_del_rango_historico(datos_plan):
    b = bloque(datos_plan, [s.RegistrarEvento(tipo="registrar_evento", mercado="M1", entidad="Marca A", mes=1, nombre="Llenado", monto=500)])

    assert any(a.marca == "Marca A" and a.mes == 1 for a in b.alertas)


def test_un_contexto_sin_datos_se_rechaza(datos_plan):
    with pytest.raises(service.ContextoInvalido):
        service.calcular(datos_plan, CTX.model_copy(update={"pais": "Perú"}), [])


def test_contextos_ofrece_los_anos_completos_desde_el_ultimo_real(datos_plan):
    assert service.contextos(datos_plan).anos == [2026, 2027]


def test_ca_09_22_la_seleccion_inicial_es_el_primer_mercado_y_marca_tq_con_datos():
    datos = pd.DataFrame(
        [
            ("Ecuador", "Comercial", "L0", "M0", "Marca 0", True), ("Colombia", "Comercial", "L2", "M2", "Marca Z", True),
            ("Colombia", "Comercial", "L2", "M2", "Marca Y", True), ("Colombia", "Comercial", "L2", "M2", "Comp 1", False),
            ("Colombia", "Institucional", "L1", "M1", "Marca X", True),
        ],
        columns=["pais", "tipo_venta", "linea", "mercado", "marca", "es_tq"],
    )

    inicial = service._seleccion_inicial(datos)
    sin_marca_tq = service._seleccion_inicial(datos[datos["marca"] == "Comp 1"])

    assert inicial.model_dump() == {"pais": "Colombia", "tipo_venta": "Comercial", "linea": "L2", "mercado": "M2", "marca": "Marca Y"}
    assert sin_marca_tq.marca is None


def test_la_simulacion_lista_el_antes_y_el_despues_sin_cambiar_el_plan(datos_plan):
    simulacion = service.simular(datos_plan, CTX, [], [fijar("participacion", "Marca A", {1: 0.2})])

    evac = next(i for i in simulacion.impactos if i.entidad == "Marca A" and i.variable == "evacuacion")
    assert simulacion.valida
    assert (evac.antes[0], evac.despues[0]) == (pytest.approx(100), pytest.approx(200))


def test_una_simulacion_contradictoria_vuelve_invalida(datos_plan):
    op = s.RedistribuirMarcas(tipo="redistribuir_marcas", periodo="ano", focos=[{"mercado": "M1", "marca": "Marca A", "cifra": 6000}], total_linea=5000)

    simulacion = service.simular(datos_plan, CTX, [], [op])

    assert not simulacion.valida
    assert simulacion.errores


def test_el_puente_de_colocacion_cuadra_del_forecast_al_plan(datos_plan):
    ops = [fijar("mercado", "M1", {1: 1500}), fijar("participacion", "Marca B", {2: 0.25}), fijar("cobertura", "Marca A", {3: 1.3}),
           s.RegistrarEvento(tipo="registrar_evento", mercado="M2", entidad="Marca C", mes=4, nombre="Llenado", monto=40)]
    grafico = service.tablero(datos_plan, CTX, ops, "puente_colocacion", None)

    inicio, *efectos, fin = grafico.series[0].valores
    assert inicio + sum(efectos) == pytest.approx(fin)
    assert all(np.isfinite(efectos))


@pytest.mark.parametrize("vista", ["mercado", "competidores", "plan_vs_forecast", "inventario"])
def test_cada_vista_del_catalogo_trae_series_alineadas_con_sus_categorias(datos_plan, vista):
    grafico = service.tablero(datos_plan, CTX, [], vista, None)

    assert grafico.series
    assert all(len(serie.valores) == len(grafico.categorias) for serie in grafico.series)
    assert "corte 2026-10" in grafico.fuente
