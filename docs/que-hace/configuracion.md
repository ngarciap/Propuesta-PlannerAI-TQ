# Configuración meses (`/configuracion`)

Especificación: PAN-07 en `especificaciones/`. Decisión de arquitectura: [ADR 0006](../adr/0006-corte-de-reales-configurable.md).

## Qué hace hoy

- Solo el rol Administrador ve la opción «Configuración meses», en el grupo Configuración del menú, y puede abrir la pantalla; los endpoints también exigen ese rol.
- Define el último mes que se toma como real. Hay un solo corte para todos los países y usuarios, y lo siguen
  [Planeación Tabular](espacio-de-planeacion.md), [SO Móvil](so-movil.md), la [Gráfica](grafica.md) y el [asistente](asistente.md), con todo
  lo que depende de él: revisión visible, Cump. %, ventanas históricas y meses bloqueados.
- **Automático** (así arranca): rige el último mes con real cargado; cada real que llega reemplaza el estimado de ese mes.
- **Mes fijado:** uno del año en curso que ya tenga real. Se mantiene aunque lleguen reales nuevos, y la pantalla avisa que los hay. Los
  reales posteriores no se borran, solo dejan de usarse.
- Antes de guardar muestra qué meses quedan como real, estimado y planeación. Los estimados no se digitan aquí.
- Una cifra digitada no impide cerrar su mes: manda el real. No guarda si el corte haría fallar un plan guardado (por ejemplo, un total de
  trimestre menor que sus reales): dice qué plan y por qué. Tampoco si otro Administrador lo cambió antes.
- Una pantalla de planeación ya abierta toma el corte nuevo en su siguiente cálculo.

## Cómo funciona

- `GET` y `PUT /api/Configuracion/corte` (`modules/configuracion/`). Solo existen con `BE_USE_MOCK=BACK_MOCK`. Sin base configurada la
  consulta responde el corte automático y guardar responde 503.
- Tabla `CORTE_REALES`: una sola fila con `PERIODO` (vacío es automático), `VERSION` y auditoría. Revisión
  `20261228_ed4a8130c829_crear_corte_reales`.
- `modules/configuracion/service.leer_base` es la lectura que usan los routers de planeación y del asistente: vacía las columnas de real
  posteriores al corte, y los cálculos deducen de ahí qué meses están cerrados.

## Datos

Los meses que vuelven a ser estimados toman el forecast de la base. `scripts/datos_demo.py` lo trae para todo el año en curso; una base
generada antes hay que volver a generarla, o esos meses quedan vacíos.

## Dudas

- En «Automático», si el real que llega vuelve imposible un total guardado en Planeación Tabular, ese plan deja de calcularse hasta que se
  ajuste: la revisión de planes solo corre al guardar el corte.
- Un total de «resto de año» se reparte entre los meses que sigan abiertos: al cerrarse uno, el mismo total queda en los demás.
