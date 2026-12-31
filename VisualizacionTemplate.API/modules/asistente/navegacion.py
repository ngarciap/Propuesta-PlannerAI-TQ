from dataclasses import dataclass
from typing import Literal, Optional

from pydantic import Field

from auth import roles
from modules.asistente import schemas as a
from modules.asistente.herramientas import DICE_TODO, VIABILIDAD, Aviso, Parametros, palabras
from modules.planeacion.schemas import Contextos, Escenario, MercadoDeLinea

HERRAMIENTA = "navegar"
MAX_OPCIONES = 8
TABLA = "/planeacion"
GRAFICA = "/grafica"
CUADRICULA = "cuadricula"
DASHBOARDS = {
    "plan_vs_forecast": "Plan vs. forecast", "puente_colocacion": "Puente de colocación", "mercado": "Evolución del mercado",
    "competidores": "Participación por competidor", "inventario": "Inventario y días de inventario",
}


@dataclass(frozen=True)
class Pantalla:
    nombre: str
    roles: tuple[str, ...] = roles.ROLES_APP
    con_filtros: bool = False


PANTALLAS = {
    "/": Pantalla("Inicio"),
    GRAFICA: Pantalla("Gráfica", (roles.PLANNER,), True),
    "/so-movil": Pantalla("SOMóvil", (roles.PLANNER,), True),
    TABLA: Pantalla("Tabla", (roles.PLANNER,), True),
    VIABILIDAD: Pantalla("Viabilidad", (roles.PLANNER,), True),
    "/informes/analisis-corto-plazo": Pantalla("Análisis Corto Plazo"),
    "/informes/analisis-largo-plazo": Pantalla("Análisis Largo Plazo"),
    "/informes/graficas-4-en-1": Pantalla("Gráficas 4 en 1"),
    "/informes/graficas-4-en-1-rx": Pantalla("Gráficas 4 en 1 Rx"),
    "/informes/visuales-presidencia": Pantalla("Visuales Presidencia"),
    "/herramientas": Pantalla("Catálogo Herramientas", (roles.PLANNER,)),
    "/configuracion": Pantalla("Configuración meses", (roles.ADMINISTRADOR,)),
    "/mer": Pantalla("MER de la App", (roles.ADMINISTRADOR,)),
    "/patron-diapositivas": Pantalla("Patrón de Diapositivas", (roles.ADMINISTRADOR,)),
    "/healthcheck": Pantalla("HealthCheck", (roles.ADMINISTRADOR,)),
}


class PedidoNavegar(Parametros):
    pantalla: Optional[Literal[tuple(PANTALLAS)]] = Field(
        None, description="Solo si el mensaje nombra la pantalla. " + "; ".join(f"{ruta} = {p.nombre}" for ruta, p in PANTALLAS.items()))
    pais: Optional[str] = Field(None, description="Solo si el mensaje lo nombra")
    linea: Optional[str] = Field(None, description="Solo si el mensaje la nombra; «todas» quita el filtro")
    mercado: Optional[str] = Field(None, description="Solo si el mensaje lo nombra; «todos» quita el filtro")
    marca: Optional[str] = Field(None, description="Solo si el mensaje la nombra; «todas» quita el filtro")
    tipo_venta: Optional[str] = Field(None, description="Solo si el mensaje lo nombra")
    escenario: Optional[Escenario] = Field(None, description="Solo si el mensaje lo nombra")
    ano: Optional[int] = Field(None, description="Solo si el mensaje nombra un año")
    forecast: Optional[bool] = Field(
        None, description="Solo si pide mostrar (true) u ocultar (false) el forecast, pronóstico o sugerido de TI en la Gráfica. Copiarlo al plan o explicarlo no es esto")
    dashboard: Optional[Literal[(*DASHBOARDS, CUADRICULA)]] = Field(
        None, description="Solo si pide ver un gráfico de los dashboards de la Tabla o volver a la cuadrícula; preguntar cómo está el mercado no es esto. "
                          + "; ".join(f"{k} = {v}" for k, v in DASHBOARDS.items()))


def _buscar(pedido: str, opciones: list[str], que: str) -> str:
    unido = "".join(palabras(pedido))
    exacta = next((o for o in opciones if "".join(palabras(o)) == unido), None)
    if exacta:
        return exacta
    parciales = [o for o in opciones if palabras(pedido) and set(palabras(pedido)) <= set(palabras(o))]
    if len(parciales) == 1:
        return parciales[0]
    candidatas = parciales or opciones
    lista = ", ".join(candidatas[:MAX_OPCIONES]) + (" y otras" if len(candidatas) > MAX_OPCIONES else "")
    raise Aviso(f"No encontré {que} «{pedido}». Opciones: {lista}.")


@dataclass(frozen=True)
class _Pedido:
    """Lo que el Planner pidió: el modelo tiende a completar filtros con los de la pantalla o a corregir lo que oyó."""
    dicho: list[str]
    visible: a.SeleccionVisible

    def resolver(self, campo: str, pedido: str | None, opciones: list[str], que: str) -> str | None:
        if pedido is None:
            return None
        valor = _buscar(pedido, opciones, que)
        if self._lo_dijo(valor, opciones):
            return valor
        if valor == getattr(self.visible, campo):
            return None
        raise Aviso(f"¿Quiere filtrar {que} {valor}?")

    def _lo_dijo(self, valor: str, opciones: list[str]) -> bool:
        ajenas = {x for o in opciones if o != valor for x in palabras(o)}
        propias = palabras(valor)
        # Cuatro letras bastan para aceptar «vitamina» por «Vitaminas» en una transcripción.
        oidas = {x for x in propias if any(d == x or (len(x) > 3 and d[:4] == x[:4]) for d in self.dicho)}
        return oidas == set(propias) or any(len(x) > 3 and x not in ajenas for x in oidas)


def _pide_todo(valor: str | None) -> bool:
    return valor is not None and not DICE_TODO.isdisjoint(palabras(valor))


def _linea(mercados: list[MercadoDeLinea], visible: a.SeleccionVisible) -> str | None:
    """Un mercado en varias líneas se ve sumado, sin línea, salvo que ya se vea en una de ellas."""
    lineas = {m.linea for m in mercados}
    return lineas.pop() if len(lineas) == 1 else visible.linea if visible.linea in lineas else None


def _producto(p: PedidoNavegar, pedido: _Pedido, mercados: list[MercadoDeLinea]) -> dict[str, str | None]:
    """Línea, mercado y marca dependen entre sí: elegir uno arrastra a los de arriba y limpia los de abajo."""
    filtros: dict[str, str | None] = {}
    if _pide_todo(p.linea):
        filtros = {"linea": None, "mercado": None, "marca": None}
    elif linea := pedido.resolver("linea", p.linea, sorted({m.linea for m in mercados}), "la línea"):
        filtros = {"linea": linea, "mercado": None, "marca": None}
        mercados = [m for m in mercados if m.linea == linea]
    if _pide_todo(p.mercado):
        filtros |= {"mercado": None, "marca": None}
    elif nombre := pedido.resolver("mercado", p.mercado, sorted({m.nombre for m in mercados}), "el mercado"):
        mercados = [m for m in mercados if m.nombre == nombre]
        filtros = {"linea": _linea(mercados, pedido.visible), "mercado": nombre, "marca": None}
    if _pide_todo(p.marca):
        filtros["marca"] = None
    elif marca := pedido.resolver("marca", p.marca, sorted({x for m in mercados for x in m.marcas}), "la marca"):
        mercados = [m for m in mercados if marca in m.marcas]
        nombres = sorted({m.nombre for m in mercados})
        if len(nombres) > 1:
            if pedido.visible.mercado not in nombres:
                raise Aviso(f"{marca} está en varios mercados. ¿En cuál? Opciones: {' o '.join(nombres)}.")
            mercados = [m for m in mercados if m.nombre == pedido.visible.mercado]
        filtros = {"linea": _linea(mercados, pedido.visible), "mercado": mercados[0].nombre, "marca": marca}
    return filtros


def _pantalla_del_control(p: PedidoNavegar) -> str | None:
    if p.forecast is not None and p.pantalla not in (None, GRAFICA):
        raise Aviso("El forecast se muestra y se oculta en la Gráfica. ¿La abro?")
    if p.dashboard and p.pantalla not in (None, TABLA):
        raise Aviso("Los dashboards están en la Tabla. ¿La abro?")
    if p.forecast is not None and p.dashboard:
        raise Aviso("¿Quiere ver el forecast en la Gráfica o el dashboard en la Tabla?")
    return p.pantalla or (GRAFICA if p.forecast is not None else TABLA if p.dashboard else None)


def _entidad_a_la_vista(p: PedidoNavegar, filtros: dict, visible: a.SeleccionVisible, mercados: list[MercadoDeLinea]) -> str | None:
    """Si la marca o el mercado del dashboard ya se ve, basta elegirlo en su lista: no hace falta cambiar los filtros."""
    campo = {"inventario": "marca", "competidores": "mercado"}.get(p.dashboard)
    if not campo or not filtros.get(campo) or filtros.get("pais", visible.pais) != visible.pais:
        return None
    if campo == "marca" and sum(m.linea == filtros["linea"] and filtros["marca"] in m.marcas for m in mercados) > 1:
        return None
    if visible.mercado != filtros["mercado"] and (visible.mercado or visible.linea != filtros["linea"]):
        return None
    return filtros[campo] if campo == "mercado" or visible.marca in (None, filtros["marca"]) else None


def abre_un_plan(destino: a.Navegacion, voz: a.OrigenVoz, contextos: Contextos) -> bool:
    pantalla = PANTALLAS.get(destino.pantalla or voz.pantalla)
    filtros = {**(voz.seleccion or contextos.inicial).model_dump(), **destino.filtros}
    lineas = {m.linea for m in contextos.mercados if (m.pais, m.nombre) == (filtros["pais"], filtros["mercado"])}
    return bool(pantalla and pantalla.con_filtros and (filtros["linea"] or len(lineas) == 1))


def navegar(p: PedidoNavegar, voz: a.OrigenVoz, dicho: str, contextos: Contextos, del_usuario: list[str]) -> tuple[a.Navegacion, str]:
    pedida = _pantalla_del_control(p)
    ruta = pedida or voz.pantalla
    destino = PANTALLAS.get(ruta)
    if pedida and not set(destino.roles) & set(del_usuario):
        raise Aviso(f"Su rol no tiene acceso a {destino.nombre}.")
    visible = voz.seleccion or a.SeleccionVisible(**contextos.inicial.model_dump())
    pedido = _Pedido(palabras(dicho), visible)
    filtros: dict[str, str | int | None] = {}
    if pais := pedido.resolver("pais", p.pais, contextos.paises, "el país"):
        filtros = {"pais": pais} if pais == visible.pais else {"pais": pais, "mercado": None, "marca": None}
    del_pais = [m for m in contextos.mercados if m.pais == (pais or visible.pais)]
    filtros |= _producto(p, pedido, del_pais)
    entidad = _entidad_a_la_vista(p, filtros, visible, del_pais)
    if entidad:
        filtros = {k: v for k, v in filtros.items() if k == "pais"}
    if tipo := pedido.resolver("tipo_venta", p.tipo_venta, contextos.tipos_venta, "el tipo de venta"):
        filtros["tipo_venta"] = tipo
    if p.escenario and ruta != TABLA:
        filtros["escenario"] = p.escenario
    if p.ano is not None:
        if p.ano not in contextos.anos:
            raise Aviso(f"No hay plan de {p.ano}. Opciones: {', '.join(map(str, contextos.anos))}.")
        if ruta == TABLA:
            filtros["ano"] = p.ano
    if not pedida and not filtros:
        if p.ano:
            raise Aviso("El año solo se elige en la Tabla.")
        if p.escenario:
            raise Aviso("El escenario solo se elige en la Gráfica y en SOMóvil.")
        raise Aviso("¿A qué pantalla quiere ir o qué filtro cambio?")
    if filtros and not (destino and destino.con_filtros):
        if not p.pantalla:
            raise Aviso("¿En qué pantalla aplico esos filtros: Gráfica, SOMóvil o Tabla?")
        return a.Navegacion(pantalla=ruta), f"Abro {destino.nombre}. Esa pantalla no tiene filtros."
    elegidos = " · ".join(str(v) for v in filtros.values() if v is not None)
    abre = p.pantalla or (pedida if pedida != voz.pantalla else None)
    if abre:
        frases = [f"Abro {destino.nombre}" + (f" con {elegidos}." if elegidos else ".")]
    elif filtros:
        frases = [f"Aplico los filtros: {elegidos}." if elegidos else "Quito esos filtros."]
    else:
        frases = []
    if p.forecast is not None:
        frases.append("Muestro el forecast." if p.forecast else "Oculto el forecast.")
    if p.dashboard:
        frases.append("Vuelvo a la cuadrícula." if p.dashboard == CUADRICULA
                      else f"Muestro el dashboard {DASHBOARDS[p.dashboard]}" + (f" de {entidad}." if entidad else "."))
    return a.Navegacion(pantalla=abre, filtros=filtros, forecast=p.forecast, dashboard=p.dashboard, entidad=entidad), " ".join(frases)
