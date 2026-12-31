import pandas as pd
import pytest

VISIBLE = {"pais": "Colombia", "tipo_venta": "Comercial", "linea": "Analgésicos", "mercado": None, "marca": None}
TABLA = {"pantalla": "/planeacion", "seleccion": VISIBLE}


@pytest.fixture
def datos(datos_plan) -> pd.DataFrame:
    return pd.concat([datos_plan, datos_plan[datos_plan["marca"] == "Marca C"].assign(marca="Marca A")], ignore_index=True)


@pytest.fixture
def pedir(conversar, datos):
    def _pedir(mensaje, herramienta, pedido, **solicitud):
        return conversar(mensaje, planificador=[(herramienta, pedido)], datos=datos, **solicitud)[0]

    return _pedir


CELDAS = {"variable": "evacuacion", "marca": "Marca A", "valores": {"1": 50}}


def test_rn_167_si_no_se_dice_el_mercado_lo_pregunta_y_no_propone(pedir):
    r = pedir("evacuación de Marca A en 50 en enero", "fijar_celdas", CELDAS)

    assert (r.propuesta, r.pregunta) == (None, "planificador")
    assert r.texto == "Marca A está en varios mercados. ¿En cuál? Opciones: M1 o M2."


@pytest.mark.parametrize("herramienta, pedido", [
    ("fijar_celdas", CELDAS),
    ("cambiar_modo_calculo", {"marca": "Marca A", "deriva": "participacion"}),
    ("registrar_evento", {"marca": "Marca A", "mes": 1, "monto": 5}),
])
def test_rn_167_con_el_mercado_dicho_o_filtrado_la_operacion_lo_lleva(pedir, herramienta, pedido):
    dicho = pedir("Marca A en M2", herramienta, {**pedido, "mercado": "M2"})
    filtrado = pedir("Marca A", herramienta, pedido, mercado="M2")

    for r in (dicho, filtrado):
        assert [(o.mercado, o.entidad) for o in r.propuesta.operaciones] == [("M2", "Marca A")]
        assert "Marca A (M2)" in r.texto


def test_rn_167_las_marcas_foco_llevan_su_mercado(pedir):
    foco = {"marca": "Marca A", "cifra": 240}
    assert "¿En cuál?" in pedir("foco Marca A en 240, total 4.000", "redistribuir_marcas", {"focos": [foco], "total_linea": 4000}).texto

    r = pedir("foco Marca A de M2 en 240, total 4.000", "redistribuir_marcas", {"focos": [{**foco, "mercado": "M2"}], "total_linea": 4000})
    assert [(f.mercado, f.marca, f.cifra) for f in r.propuesta.operaciones[0].focos] == [("M2", "Marca A", 240)]


def test_rn_167_copiar_el_forecast_de_todo_copia_la_marca_en_sus_dos_mercados(pedir):
    r = pedir("copia el forecast de evacuación", "copiar_forecast", {"variables": ["evacuacion"]})

    assert [(o.mercado, o.entidad) for o in r.propuesta.operaciones if o.entidad == "Marca A"] == [("M1", "Marca A"), ("M2", "Marca A")]


def test_rn_167_al_navegar_tambien_pregunta_el_mercado(conversar, datos):
    def navegar(mensaje, pedido, **seleccion):
        voz = {**TABLA, "seleccion": {**VISIBLE, **seleccion}}
        return conversar(mensaje, orquestador=[("navegar", pedido)], datos=datos, voz=voz)[0]

    r = navegar("filtra la marca A", {"marca": "Marca A"})
    assert (r.navegacion, r.texto) == (None, "Marca A está en varios mercados. ¿En cuál? Opciones: M1 o M2.")
    assert navegar("filtra la marca A de M2", {"marca": "Marca A", "mercado": "M2"}).navegacion.filtros["mercado"] == "M2"
    assert navegar("filtra la marca A", {"marca": "Marca A"}, mercado="M2").navegacion.filtros["mercado"] == "M2"
    inventario = navegar("inventario de la marca A de M2", {"dashboard": "inventario", "marca": "Marca A", "mercado": "M2"}).navegacion
    assert (inventario.entidad, inventario.filtros["mercado"], inventario.filtros["marca"]) == (None, "M2", "Marca A")


def test_rn_166_al_navegar_a_un_mercado_en_dos_lineas_no_elige_una(conversar, datos_plan):
    datos = pd.concat([datos_plan, datos_plan[datos_plan["mercado"] == "M1"].assign(linea="Vitaminas")], ignore_index=True)
    voz = {"pantalla": "/grafica", "seleccion": {**VISIBLE, "linea": None}}

    r, _ = conversar("filtra el mercado M1", orquestador=[("navegar", {"mercado": "M1"})], datos=datos, voz=voz)

    assert r.navegacion.filtros == {"linea": None, "mercado": "M1", "marca": None}
