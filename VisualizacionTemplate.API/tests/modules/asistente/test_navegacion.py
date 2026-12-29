import re
from pathlib import Path

import pandas as pd
import pytest

from auth.roles import ADMINISTRADOR, PLANNER
from modules.asistente import service
from modules.asistente.navegacion import PANTALLAS

VISIBLE = {"pais": "Colombia", "tipo_venta": "Comercial", "linea": "Analgésicos", "mercado": "M1", "marca": "Marca A"}
GRAFICA = {"pantalla": "/grafica", "seleccion": VISIBLE}
INICIO = {"pantalla": "/"}


@pytest.fixture
def datos(datos_plan):
    vitaminas = datos_plan[datos_plan["mercado"] == "M2"].assign(linea="Vitaminas", mercado="Multivitamínicos", marca="Marca D")
    colombia = pd.concat([datos_plan, vitaminas])
    return pd.concat([colombia, colombia.assign(pais="Ecuador")], ignore_index=True)


@pytest.fixture
def pedir(conversar, datos):
    def _pedir(mensaje, pedido, voz=GRAFICA, mas=(), **solicitud):
        respuesta, _ = conversar(mensaje, orquestador=[("navegar", pedido), *mas], datos=datos, voz=voz, **solicitud)
        return respuesta

    return _pedir


def test_rn_139_abre_la_pantalla_con_los_filtros_dichos_y_no_toca_el_plan(pedir):
    r = pedir("llévame a la gráfica de Ecuador, línea vitaminas", {"pantalla": "/grafica", "pais": "Ecuador", "linea": "Vitaminas"}, INICIO)

    assert r.navegacion.model_dump(include={"pantalla", "filtros"}) == {"pantalla": "/grafica", "filtros": {"pais": "Ecuador", "linea": "Vitaminas", "mercado": None, "marca": None}}
    assert (r.texto, r.propuesta) == ("Abro Gráfica con Ecuador · Vitaminas.", None)
    assert [(x.agente, x.herramienta) for x in r.acciones] == [("orquestador", "navegar")]


@pytest.mark.parametrize("mensaje, pedido, filtros", [
    ("filtra la marca D", {"marca": "Marca D"}, {"linea": "Vitaminas", "mercado": "Multivitamínicos", "marca": "Marca D"}),
    ("muestra multi vitamínicos", {"mercado": "multi vitamínicos"}, {"linea": "Vitaminas", "mercado": "Multivitamínicos", "marca": None}),
    ("quita la marca", {"marca": "todas"}, {"marca": None}),
    ("todas las líneas", {"linea": "todas"}, {"linea": None, "mercado": None, "marca": None}),
    ("pon la segunda revisión", {"escenario": "2DA. REV."}, {"escenario": "2DA. REV."}),
])
def test_rn_140_un_filtro_arrastra_a_los_que_dependen_de_el_y_se_queda_en_la_pantalla(pedir, mensaje, pedido, filtros):
    assert pedir(mensaje, pedido).navegacion.model_dump(include={"pantalla", "filtros"}) == {"pantalla": None, "filtros": filtros}


def test_rn_140_un_filtro_que_el_modelo_copio_de_la_pantalla_se_ignora(pedir):
    r = pedir("cambia a la marca B", {"pais": "Colombia", "mercado": "M1", "marca": "Marca B"})

    assert r.navegacion.filtros == {"linea": "Analgésicos", "mercado": "M1", "marca": "Marca B"}


def test_rn_140_un_filtro_que_el_modelo_invento_se_pregunta_y_un_si_lo_confirma(pedir):
    pedido = {"pantalla": "/grafica", "marca": "Marca D"}
    r = pedir("abre la gráfica de la marca de", pedido)
    assert (r.texto, r.navegacion) == ("¿Quiere filtrar la marca Marca D?", None)

    historial = [{"mensaje": "abre la gráfica de la marca de", "acciones": [x.model_dump() for x in r.acciones]}]
    assert pedir("sí", pedido, historial=historial).navegacion.filtros["marca"] == "Marca D"


@pytest.mark.parametrize("mensaje, pedido, voz, texto", [
    ("filtra Perú", {"pais": "Perú"}, GRAFICA, "No encontré el país «Perú». Opciones: Colombia, Ecuador."),
    ("la tabla de 2031", {"pantalla": "/planeacion", "ano": 2031}, GRAFICA, "No hay plan de 2031. Opciones: 2026, 2027."),
    ("cambia a Ecuador", {"pais": "Ecuador"}, INICIO, "¿En qué pantalla aplico esos filtros: Gráfica, SOMóvil o Tabla?"),
    ("llévame allá", {}, GRAFICA, "¿A qué pantalla quiere ir o qué filtro cambio?"),
])
def test_rn_140_si_falta_algo_o_no_existe_lo_pregunta_y_no_navega(pedir, mensaje, pedido, voz, texto):
    r = pedir(mensaje, pedido, voz)

    assert (r.texto, r.navegacion) == (texto, None)


def test_rn_140_el_ano_solo_viaja_a_la_tabla(pedir):
    assert pedir("abre la tabla de 2026", {"pantalla": "/planeacion", "ano": 2026}).navegacion.filtros == {"ano": 2026}
    assert pedir("abre la gráfica de 2026", {"pantalla": "/grafica", "ano": 2026}).navegacion.filtros == {}


TABLA = {"pantalla": "/planeacion", "seleccion": VISIBLE}


@pytest.mark.parametrize("pedido, voz, pantalla, texto", [
    ({"forecast": True}, GRAFICA, None, "Muestro el forecast."),
    ({"forecast": False}, GRAFICA, None, "Oculto el forecast."),
    ({"forecast": True}, INICIO, "/grafica", "Abro Gráfica. Muestro el forecast."),
    ({"dashboard": "puente_colocacion"}, TABLA, None, "Muestro el dashboard Puente de colocación."),
    ({"dashboard": "mercado"}, GRAFICA, "/planeacion", "Abro Tabla. Muestro el dashboard Evolución del mercado."),
    ({"dashboard": "cuadricula"}, TABLA, None, "Vuelvo a la cuadrícula."),
])
def test_rn_144_un_control_de_la_vista_abre_su_pantalla_si_no_es_la_que_se_ve(pedir, pedido, voz, pantalla, texto):
    r = pedir("muestra eso", pedido, voz)

    assert (r.navegacion.pantalla, r.texto) == (pantalla, texto)
    assert r.navegacion.model_dump(include=set(pedido)) == pedido
    assert (r.navegacion.filtros, r.propuesta) == ({}, None)


@pytest.mark.parametrize("pedido, texto", [
    ({"forecast": True, "pantalla": "/so-movil"}, "El forecast se muestra y se oculta en la Gráfica. ¿La abro?"),
    ({"dashboard": "mercado", "pantalla": "/grafica"}, "Los dashboards están en la Tabla. ¿La abro?"),
    ({"dashboard": "mercado", "forecast": True}, "¿Quiere ver el forecast en la Gráfica o el dashboard en la Tabla?"),
])
def test_rn_144_un_control_que_no_es_de_la_pantalla_pedida_se_pregunta(pedir, pedido, texto):
    r = pedir("muestra eso", pedido)

    assert (r.texto, r.navegacion) == (texto, None)


def test_rn_144_la_marca_de_un_dashboard_solo_cambia_los_filtros_si_no_se_ve(pedir):
    pedido = {"dashboard": "inventario", "marca": "Marca B"}
    sin_marca = {"pantalla": "/planeacion", "seleccion": {**VISIBLE, "marca": None}}
    de_linea = {"pantalla": "/planeacion", "seleccion": {**VISIBLE, "marca": None, "mercado": None}}

    for voz in (sin_marca, de_linea):
        r = pedir("inventario de la marca B", pedido, voz)
        assert (r.navegacion.filtros, r.navegacion.entidad) == ({}, "Marca B")
    r = pedir("inventario de la marca B", pedido, TABLA)
    assert (r.navegacion.filtros["marca"], r.navegacion.entidad) == ("Marca B", None)
    r = pedir("competidores de multivitamínicos", {"dashboard": "competidores", "mercado": "Multivitamínicos"}, de_linea)
    assert (r.navegacion.filtros["linea"], r.navegacion.entidad) == ("Vitaminas", None)


def test_rn_144_un_control_tambien_respeta_el_rol(pedir):
    assert pedir("muestra el forecast", {"forecast": True}, INICIO, roles=[ADMINISTRADOR]).texto == "Su rol no tiene acceso a Gráfica."


def test_rn_139_solo_abre_pantallas_del_rol(pedir):
    pedido = {"pantalla": "/configuracion"}

    r = pedir("abre la configuración de meses", pedido)
    assert (r.texto, r.navegacion) == ("Su rol no tiene acceso a Configuración meses.", None)
    assert pedir("abre la configuración de meses", pedido, roles=[PLANNER, ADMINISTRADOR]).navegacion.pantalla == "/configuracion"


CIFRA = ("delegar_planificador", {"continua": False, "parte": "pon marzo en 500"})


def test_rn_146_navega_y_devuelve_pendiente_la_cifra_sin_aplicarla(pedir):
    r = pedir("ve a Ecuador y pon marzo en 500", {"pais": "Ecuador"}, mas=[CIFRA])

    assert (r.navegacion.filtros["pais"], r.texto, r.propuesta) == ("Ecuador", "Aplico los filtros: Ecuador.", None)
    assert [e.model_dump() for e in r.pendiente] == [{"agente": "planificador", "parte": "pon marzo en 500", "continua": False}]


def test_rn_146_lo_pendiente_va_directo_a_su_agente_sobre_el_plan_nuevo(conversar, datos, cliente_falso):
    cliente = cliente_falso(planificador=[[("fijar_celdas", {"variable": "mercado", "valores": {"3": 500}})]])
    r, _ = conversar("ve a Ecuador y pon marzo en 500", cliente=cliente, datos=datos, contexto={"pais": "Ecuador"}, mercado="M1",
                     encargos=[{"agente": "planificador", "parte": "pon marzo en 500"}])

    assert [n for n, _ in cliente.pedidos] == ["planificador"]
    assert cliente.de("planificador")[0]["messages"][0]["content"] == "pon marzo en 500"
    assert "país Ecuador" in cliente.de("planificador")[0]["system"]
    assert (r.propuesta.operaciones[0].entidad, r.propuesta.operaciones[0].valores, r.navegacion) == ("M1", {3: 500}, None)


@pytest.mark.parametrize("mensaje, pedido, parte, texto", [
    ("ve a inicio y pon marzo en 500", {"pantalla": "/"}, "pon marzo en 500", service.SIN_PLAN_ABIERTO),
    ("quita la línea y pon marzo en 500", {"linea": "todas"}, "pon marzo en 500", service.SIN_PLAN_ABIERTO),
    ("ve a Ecuador y pon marzo en 500", {"pais": "Ecuador"}, "pon abril en 900", service.REPITA),
    ("ve a Ecuador y pon marzo en 500", {"pais": "Ecuador"}, "", service.REPITA),
])
def test_rn_146_si_no_hay_plan_o_el_modelo_cambio_lo_dicho_solo_navega_y_lo_dice(pedir, mensaje, pedido, parte, texto):
    r = pedir(mensaje, pedido, mas=[("delegar_planificador", {"continua": False, "parte": parte})])

    assert r.navegacion is not None and r.pendiente == []
    assert r.texto.endswith(texto)


@pytest.mark.parametrize("mensaje, pedido, agente", [
    ("abre so móvil y dime cómo está el mercado", {"pantalla": "/so-movil"}, "analista"),
    ("ve a Ecuador y dime cómo está el mercado", {"pais": "Ecuador"}, "analista"),
    ("muestra el sugerido de TI y cópialo al mercado", {"forecast": True}, "planificador"),
])
@pytest.mark.parametrize("parte", ["", "una versión del modelo"])
def test_rn_146_sin_el_trozo_literal_el_agente_recibe_la_frase_del_planner(pedir, mensaje, pedido, agente, parte):
    r = pedir(mensaje, pedido, mas=[(f"delegar_{agente}", {"continua": False, "parte": parte})])

    assert [(e.agente, e.parte) for e in r.pendiente] == [(agente, mensaje)]


def test_rn_146_si_no_se_puede_navegar_tampoco_hace_el_resto(pedir):
    r = pedir("ve a Perú y pon marzo en 500", {"pais": "Perú"}, mas=[CIFRA])

    assert (r.navegacion, r.pendiente) == (None, [])
    assert r.texto.endswith(service.SIN_HACER)


@pytest.mark.parametrize("mensaje, pedido, navega", [
    ("pon marzo en 500 y luego ve a Ecuador", {"pais": "Ecuador"}, False),
    ("pon marzo en 500 en la gráfica de Ecuador", {"pantalla": "/grafica", "pais": "Ecuador"}, True),
    ("pon marzo en 500 y muestra el forecast", {"forecast": True}, True),
])
def test_rn_146_una_cifra_dicha_antes_de_cambiar_de_plan_no_cae_en_el_otro(pedir, mensaje, pedido, navega):
    r = pedir(mensaje, pedido, mas=[CIFRA])

    assert (r.navegacion is not None, len(r.pendiente)) == (navega, int(navega))
    assert navega or r.texto == service.EN_DOS


@pytest.mark.parametrize("cambio", [{"contexto": None, "voz": INICIO}, {"mensaje": "otra cosa"}])
def test_rn_146_lo_pendiente_exige_un_plan_y_ser_parte_del_mensaje(cambio):
    solicitud = {"contexto": {"pais": "Colombia", "linea": "Analgésicos", "tipo_venta": "Comercial", "ano": 2027}, "mensaje": "pon marzo en 500",
                 "encargos": [{"agente": "planificador", "parte": "pon marzo en 500"}]}
    service.a.SolicitudMensaje(**solicitud)

    with pytest.raises(ValueError):
        service.a.SolicitudMensaje(**{**solicitud, **cambio})


def test_rn_139_por_escrito_el_orquestador_no_tiene_como_navegar(conversar):
    _, cliente = conversar("abre la gráfica", orquestador=[("conversar", {"motivo": "navegacion"})])

    assert "navegar" not in {h["name"] for h in cliente.de("orquestador")[0]["tools"]}


def test_rn_142_sin_un_plan_abierto_se_navega_pero_no_se_planea(cliente_falso, datos):
    def decir(mensaje, llamada):
        solicitud = service.a.SolicitudMensaje(mensaje=mensaje, voz=INICIO)
        return service.responder(datos, solicitud, cliente_falso(orquestador=[[llamada]]), "modelo-x", [PLANNER])

    assert decir("abre la tabla", ("navegar", {"pantalla": "/planeacion"})).navegacion.pantalla == "/planeacion"
    assert decir("pon marzo en 500", ("delegar_planificador", {"continua": False})).texto == service.SIN_PLAN


def test_las_pantallas_y_sus_roles_son_los_del_menu():
    menu = next(Path(__file__).resolve().parents[4].glob("*.WEB")) / "src/components/Layout/menuItems.tsx"
    claves = {PLANNER: "PLANNER", ADMINISTRADOR: "ADMIN"}
    del_menu = {(titulo, ruta, rol or None) for titulo, ruta, rol in re.findall(
        r"title: '([^']+)',\s*icon: <[^>]+/>,\s*path: '([^']+)'(?:,\s*roles: \[ROLES\.(\w+)\])?", menu.read_text(encoding="utf-8"))}

    assert del_menu == {(p.nombre, ruta, claves[p.roles[0]] if len(p.roles) == 1 else None) for ruta, p in PANTALLAS.items()}
