from modules.asistente.herramientas import DISPONIBLES
from modules.asistente.navegacion import HERRAMIENTA as NAVEGAR
from modules.herramientas.schemas import Catalogo, Herramienta

_CATALOGO: tuple[tuple[str, str, str], ...] = (
    (NAVEGAR, "Navegación", "Abre una pantalla y aplica sus filtros; solo por voz, con «Hablar»."),
    ("consultar_mercado", "Consulta", "Serie de mercado real y planeado por nivel de agregación."),
    ("consultar_competencia", "Consulta", "Participación y crecimiento de cada competidor."),
    ("consultar_variable", "Consulta", "Serie real, plan y forecast de participación, evacuación, colocación o cobertura."),
    ("consultar_forecast", "Consulta", "Serie de forecast con su origen para una variable y versión."),
    ("consultar_inventario", "Consulta", "Inventario en cliente real y días de inventario."),
    ("consultar_eventos", "Consulta", "Llenados de piscina y otros eventos comerciales registrados."),
    ("analizar_tendencia", "Análisis", "Crecimiento, tendencia y cambios relevantes de una variable."),
    ("analizar_competidores", "Análisis", "Ranking de competidores que ganan o pierden participación."),
    ("calcular_estacionalidad", "Análisis", "Curva mensual normalizada a partir de los años de historia."),
    ("calcular_cobertura_historica", "Análisis", "Cobertura promedio y rango histórico."),
    ("evaluar_viabilidad", "Análisis", "Veredicto de viabilidad del plan contra la historia, los escenarios anteriores y el forecast."),
    ("comparar_versiones", "Análisis", "Brechas absolutas y porcentuales entre versiones."),
    ("consultar_caracteristicas_forecast", "Explicabilidad del forecast", "Modelo, ventana, estacionalidad, eventos, intervalos y error histórico del forecast."),
    ("explicar_forecast", "Explicabilidad del forecast", "Explicación no técnica de los factores del forecast y su peso."),
    ("contrastar_plan_vs_supuestos", "Explicabilidad del forecast", "Supuestos que tendrían que cambiar para llegar a la cifra del Planner."),
    ("generar_grafico", "Visualización", "Especificación de gráfico a partir del resultado de una consulta o análisis."),
    ("componer_dashboard", "Visualización", "Dashboard con varios gráficos y sus conclusiones."),
    ("fijar_celdas", "Propuesta", "Fija valores mensuales de una variable, digitados o copiados del forecast."),
    ("fijar_restriccion", "Propuesta", "Fija una restricción de año, trimestre o resto de año y la reparte a los meses."),
    ("redistribuir_marcas", "Propuesta", "Reparte el residual del total de la línea entre las marcas no foco."),
    ("distribuir_total", "Propuesta", "Reparte un total de línea, mercado o marca según el peso actual, con partes que no se tocan."),
    ("ajustar_gradual", "Propuesta", "Lleva una variable mes a mes, de a poco, hasta la cifra con la que cierra el año."),
    ("cambiar_modo_calculo", "Propuesta", "Cambia qué variable del modelo se deriva."),
    ("ajustar_cobertura", "Propuesta", "Ajusta el índice de cobertura por mes con su justificación."),
    ("registrar_evento", "Propuesta", "Registra un llenado de piscina u otro evento comercial."),
    ("aplicar_curva", "Propuesta", "Cambia la curva mensual de una variable."),
)


def obtener_catalogo() -> Catalogo:
    herramientas = [
        Herramienta(nombre=n, familia=f, descripcion=d, estado="disponible" if n in DISPONIBLES | {NAVEGAR} else "planeada")
        for n, f, d in _CATALOGO
    ]
    disponibles = sum(h.estado == "disponible" for h in herramientas)
    return Catalogo(total=len(herramientas), disponibles=disponibles, planeadas=len(herramientas) - disponibles, herramientas=herramientas)
