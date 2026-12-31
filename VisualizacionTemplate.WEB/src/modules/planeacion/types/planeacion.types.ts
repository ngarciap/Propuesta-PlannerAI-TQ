export type VariableEditable = 'mercado' | 'participacion' | 'evacuacion' | 'cobertura';
export type VariableFila = VariableEditable | 'colocacion' | 'inventario' | 'dias_inventario';
export type Periodo = 'T1' | 'T2' | 'T3' | 'T4' | 'resto' | 'ano';
export type MetodoTiempo = 'estacionalidad' | 'forecast' | 'iguales';
export type EstadoCelda = 'cerrado' | 'fijado' | 'restriccion' | 'calculado';
export type Vista = 'mercado' | 'competidores' | 'plan_vs_forecast' | 'puente_colocacion' | 'inventario';

export interface Contexto {
    pais: string;
    linea: string;
    tipo_venta: string;
    ano: number;
}

export interface MercadoDeLinea {
    pais: string;
    linea: string;
    nombre: string;
    marcas: string[];
}

export interface Contextos {
    paises: string[];
    lineas: string[];
    tipos_venta: string[];
    anos: number[];
    mercados: MercadoDeLinea[];
    inicial: { pais: string; tipo_venta: string; linea: string; mercado: string; marca: string | null };
}

export interface MarcaDeMercado {
    mercado: string;
    marca: string;
}

// `mercado` va solo si la entidad es una marca; los planes guardados lo traen en null cuando es un mercado.
export interface Entidad {
    mercado?: string | null;
    entidad: string;
}

export interface FijarCeldas extends Entidad {
    tipo: 'fijar_celdas';
    variable: VariableEditable;
    valores: Record<number, number | null>;
}

export interface FijarRestriccion extends Entidad {
    tipo: 'fijar_restriccion';
    variable: VariableEditable;
    periodo: Periodo;
    valor: number;
    metodo: MetodoTiempo;
}

export interface RedistribuirMarcas {
    tipo: 'redistribuir_marcas';
    periodo: Periodo;
    focos: (MarcaDeMercado & { cifra: number })[];
    total_linea: number;
    metodo: 'peso_historico' | 'forecast';
}

export interface CambiarModo {
    tipo: 'cambiar_modo';
    mercado: string;
    entidad: string;
    deriva: 'participacion' | 'evacuacion';
    meses: number[];
}

export interface RegistrarEvento {
    tipo: 'registrar_evento';
    mercado: string;
    entidad: string;
    mes: number;
    nombre: string;
    monto: number;
}

export type Operacion = FijarCeldas | FijarRestriccion | RedistribuirMarcas | CambiarModo | RegistrarEvento;

export interface Fila {
    clave: string;
    tipo: 'mercado' | 'marca' | 'linea';
    entidad: string;
    variable: VariableFila;
    valores: (number | null)[];
    estados: EstadoCelda[];
    totales: Record<Periodo, number | null>;
}

export interface Alerta {
    marca: string;
    mes: number;
    dias: number;
    minimo: number;
    maximo: number;
}

export interface Bloque {
    meses: string[];
    cerrados: boolean[];
    marcas: Record<string, MarcaDeMercado>;
    modos: Record<string, ('participacion' | 'evacuacion')[]>;
    filas: Fila[];
    alertas: Alerta[];
}

export interface Impacto {
    entidad: string;
    variable: string;
    antes: (number | null)[];
    despues: (number | null)[];
    total_antes: number | null;
    total_despues: number | null;
}

export interface Simulacion {
    valida: boolean;
    errores: string[];
    impactos: Impacto[];
}

export interface Serie {
    nombre: string;
    valores: (number | null)[];
    tipo: 'linea' | 'barra';
    eje: 'izquierdo' | 'derecho';
}

export interface EspecificacionGrafico {
    vista: string;
    titulo: string;
    tipo: 'lineas' | 'barras' | 'cascada' | 'combinado';
    categorias: string[];
    series: Serie[];
    formato: 'unidades' | 'porcentaje' | 'indice';
    fuente: string;
}

export interface Propuesta {
    titulo: string;
    razonamiento: string;
    operaciones: Operacion[];
    simulacion: Simulacion;
}

export interface Viabilidad {
    semaforo: 'verde' | 'amarillo' | 'rojo';
    propuesta: number;
    techo: number;
    maximo_historico: number;
    ganancia_competidores: number;
}

export type Veredicto = 'viable' | 'con_reservas' | 'poco_viable';
export type Semaforo = Viabilidad['semaforo'];

export interface Medida {
    variable: 'mercado' | 'evacuacion' | 'participacion';
    nombre: string;
    valor: number | null;
    minimo: number | null;
    maximo: number | null;
    /** IND-17, solo en los ritmos; la diferencia es valor − promedio. */
    promedio?: number | null;
    diferencia?: number | null;
    /** null = no hay historia suficiente. */
    semaforo: Semaforo | null;
    datos: { nombre: string; valor: number | null }[];
}

/** @backend-calculated IND-20 */
export interface Componente {
    clave: 'ritmos' | 'crecimiento' | 'mensualizacion' | 'escenarios' | 'techo';
    titulo: string;
    semaforo: Semaforo | null;
    lectura: string;
    margen: number;
    medidas: Medida[];
}

/** @backend-calculated IND-08 */
export interface BrechaForecast {
    variable: VariableEditable | 'colocacion';
    diferencia: number | null;
    porcentaje: number | null;
}

export interface EvaluacionViabilidad {
    ano: number;
    mes_corte: number;
    linea_del_mercado: string | null;
    mercados: string[];
    marcas: string[];
    /** @backend-calculated IND-21; null = falta el mercado o la historia. */
    veredicto: Veredicto | null;
    conclusion: string;
    componentes: Componente[];
    forecast: BrechaForecast[];
    forecast_mensual: (number | null)[];
    /** @backend-calculated IND-19 */
    tendencias: { corto_plazo: number | null; largo_plazo: number | null } | null;
}

export interface AccionAsistente {
    agente: 'orquestador' | 'analista' | 'planificador';
    herramienta: string;
    parametros: Record<string, unknown>;
}

export interface TurnoAnterior {
    mensaje: string;
    acciones: AccionAsistente[];
    pregunta?: AccionAsistente['agente'];
}

export interface Navegacion {
    /** Ruta a abrir; null = se queda en la que está. */
    pantalla: string | null;
    filtros: Partial<Filtros & { ano: number }>;
    forecast?: boolean | null;
    dashboard?: Vista | 'cuadricula' | null;
    entidad?: string | null;
}

export interface Encargo {
    agente: 'analista' | 'planificador';
    parte: string;
    continua: boolean;
}

export interface OrigenVoz {
    pantalla: string;
    seleccion: Omit<Filtros, 'escenario'> | null;
}

export interface RespuestaAsistente {
    texto: string;
    acciones: AccionAsistente[];
    propuesta: Propuesta | null;
    viabilidad: Viabilidad | null;
    veredicto?: Veredicto | null;
    /** A dónde ir para ver la evaluación completa; se ofrece, no se abre sola. */
    evaluacion?: Navegacion | null;
    graficos: EspecificacionGrafico[];
    pregunta?: AccionAsistente['agente'] | null;
    navegacion?: Navegacion | null;
    pendiente?: Encargo[];
}

export type EstadoPropuesta = 'pendiente' | 'invalida' | 'aplicada' | 'rechazada' | 'revertida';

export interface PropuestaEnCurso {
    id: number;
    contexto: Contexto;
    propuesta: Propuesta;
    estado: EstadoPropuesta;
    version: number;
    compacta?: boolean;
}

export interface Mensaje {
    autor: 'planner' | 'asistente';
    texto: string;
    respuesta?: RespuestaAsistente | null;
    propuestaId?: number | null;
}

export interface Chat {
    id: string;
    titulo: string;
    mensajes: Mensaje[];
    propuestas: PropuestaEnCurso[];
}

export const ESCENARIOS = ['PPTO', '1RA. REV.', '2DA. REV.', '3RA. REV.', '4TA. REV.'] as const;
export type Escenario = (typeof ESCENARIOS)[number];

export interface PlanDeContexto {
    contexto: Contexto;
    operaciones: Operacion[];
}

export interface PlanGuardado extends PlanDeContexto {
    version: number;
}

export interface Filtros {
    escenario: Escenario;
    pais: string;
    tipo_venta: string;
    linea: string | null;
    mercado: string | null;
    marca: string | null;
}

export interface SolicitudSoMovil extends Filtros {
    planes: PlanDeContexto[];
}

export interface SolicitudViabilidad extends SolicitudSoMovil {
    participacion?: number;
}

export type GrupoGrafica = 'real' | 'ppto' | 'escenario' | 'normalizada' | 'tq' | 'competidor' | 'resto' | 'total_tq'
    | 'obj_ppto' | 'obj_escenario' | 'forecast' | 'obj_forecast';

export interface FilaGrafica {
    grupo: GrupoGrafica;
    nombre: string;
    anual: (number | null)[];
    mensual: (number | null)[];
    editable: boolean;
}

export interface Grafica {
    ano: number;
    mes_corte: number;
    escenario: Escenario;
    linea_del_mercado: string | null;
    mercados: string[];
    marcas: string[];
    anos: number[];
    periodos: string[];
    filas: FilaGrafica[];
    forecast: FilaGrafica[];
    tendencia_corta: (number | null)[];
    tendencia_larga: (number | null)[];
    tendencia_anual: (number | null)[];
    total_ano: number | null;
}

export interface ColumnaSoMovil {
    clave: string;
    tipo: 'cifra' | 'cumplimiento' | 'variacion';
    titulo: string;
    subtitulo: string;
    /** IND-01: 12 meses; vacío en las columnas derivadas. */
    valores: (number | null)[];
    /** IND-02: si está, la columna es valores ÷ denominador; lo agrega el navegador en la participación. */
    denominador?: (number | null)[];
    comparar_con: string | null;
    /** IND-14 (cumplimiento) o IND-15 (variación) de base contra referencia; se calcula en el navegador. */
    base: string | null;
    referencia: string | null;
    editable: boolean;
    historica: boolean;
}

export interface SoMovil {
    ano: number;
    mes_corte: number;
    escenario: Escenario;
    revision_visible: number;
    linea_del_mercado: string | null;
    mercados: string[];
    marcas: string[];
    editable: boolean;
    columnas: ColumnaSoMovil[];
    evacuacion: ColumnaSoMovil[];
}
