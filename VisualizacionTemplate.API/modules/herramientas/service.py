from modules.herramientas.schemas import Catalogo, Herramienta

# Catálogo del PRD §10. «disponible» = existe como operación del motor de planeación (modules/planeacion/schemas.py).
_CATALOGO: tuple[tuple[str, str, str, bool], ...] = (
    ("consultar_mercado", "Consulta", "Serie de mercado real y planeado por nivel de agregación.", False),
    ("consultar_competencia", "Consulta", "Participación y crecimiento de cada competidor.", False),
    ("consultar_variable", "Consulta", "Serie real, plan y forecast de participación, evacuación, colocación o cobertura.", False),
    ("consultar_forecast", "Consulta", "Serie de forecast con su origen para una variable y versión.", False),
    ("consultar_inventario", "Consulta", "Inventario en cliente real y días de inventario.", False),
    ("consultar_eventos", "Consulta", "Llenados de piscina y otros eventos comerciales registrados.", False),
    ("analizar_tendencia", "Análisis", "Crecimiento, tendencia y cambios relevantes de una variable.", False),
    ("analizar_competidores", "Análisis", "Ranking de competidores que ganan o pierden participación.", False),
    ("calcular_estacionalidad", "Análisis", "Curva mensual normalizada a partir de los años de historia.", False),
    ("calcular_cobertura_historica", "Análisis", "Cobertura promedio y rango histórico.", False),
    ("evaluar_viabilidad", "Análisis", "Semáforo de viabilidad de una participación propuesta, con evidencia.", False),
    ("comparar_versiones", "Análisis", "Brechas absolutas y porcentuales entre versiones.", False),
    ("consultar_caracteristicas_forecast", "Explicabilidad del forecast", "Modelo, ventana, estacionalidad, eventos, intervalos y error histórico del forecast.", False),
    ("explicar_forecast", "Explicabilidad del forecast", "Explicación no técnica de los factores del forecast y su peso.", False),
    ("contrastar_plan_vs_supuestos", "Explicabilidad del forecast", "Supuestos que tendrían que cambiar para llegar a la cifra del Planner.", False),
    ("generar_grafico", "Visualización", "Especificación de gráfico a partir del resultado de una consulta o análisis.", False),
    ("componer_dashboard", "Visualización", "Dashboard con varios gráficos y sus conclusiones.", False),
    ("fijar_celdas", "Propuesta", "Fija valores mensuales de una variable, digitados o copiados del forecast.", True),
    ("fijar_restriccion", "Propuesta", "Fija una restricción de año, trimestre o resto de año y la reparte a los meses.", True),
    ("redistribuir_marcas", "Propuesta", "Reparte el residual del total de la línea entre las marcas no foco.", True),
    ("cambiar_modo_calculo", "Propuesta", "Cambia qué variable del modelo se deriva.", True),
    ("ajustar_cobertura", "Propuesta", "Ajusta el índice de cobertura por mes con su justificación.", False),
    ("registrar_evento", "Propuesta", "Registra un llenado de piscina u otro evento comercial.", True),
    ("aplicar_curva", "Propuesta", "Cambia la curva mensual de una variable.", False),
)


def obtener_catalogo() -> Catalogo:
    herramientas = [
        Herramienta(nombre=n, familia=f, descripcion=d, estado="disponible" if ok else "planeada")
        for n, f, d, ok in _CATALOGO
    ]
    disponibles = sum(h.estado == "disponible" for h in herramientas)
    return Catalogo(total=len(herramientas), disponibles=disponibles, planeadas=len(herramientas) - disponibles, herramientas=herramientas)
