---
name: opt-frontend-dashboard-ligero
description: Skill para el frontend React de un tablero BI cuyo backend entrega los datos ya calculados — hook use[Modulo] que descarta respuestas superadas y agrupa cambios de filtro, doble estado de carga (inicial y actualización con los datos visibles), filtros de selección múltiple y la página que los ensambla, todo con tokens del sistema de diseño. Es el mismo hook desde FASE MOCK hasta OPT. Para las gráficas usar también viz-echarts. Usar al construir o revisar la página, el hook o los filtros de un tablero.
---

# Frontend del tablero (hook, carga y filtros)

El frontend del tablero no calcula: pide `POST /api/[Modulo]/tablero` con los filtros y pinta la respuesta. Lo que resuelve esta skill es lo que
aparece cuando el usuario cambia filtros rápido: respuestas que llegan en desorden, un request por cada clic y una pantalla que se vacía en cada
cambio.

El hook se escribe una sola vez, desde FASE MOCK: el servicio del módulo es la única frontera entre el MOCK y el backend. En el MOCK,
`getTablero(filtros)` pide las filas crudas y calcula en el navegador la respuesta con la forma del contrato; en DESA llama a
`POST /tablero`. El hook no cambia al pasar a DESA ni a OPT.

**Entrada:** los tipos del contrato (`TableroResponse`, `FiltrosTablero`) y el servicio con `getTablero(filtros)`.
**Salida:** `hooks/use[Modulo].ts`, `components/EstadoCarga.tsx`, `components/FiltroMultiple.tsx` (y `FiltroArbol.tsx` si hay
jerarquías) y `pages/[Modulo]Page.tsx`.

## Paso 1 — Hook (`hooks/use[Modulo].ts`)

```typescript
import { useEffect, useState } from 'react';
import { [modulo]Service } from '../services/[Modulo]Service';
import type { FiltrosTablero, TableroResponse } from '../types/[modulo].types';

export const DEBOUNCE_MS = 150;
export const FILTROS_VACIOS: FiltrosTablero = { canal: [], linea: [], marca: [] };

export function use[Modulo]() {
    const [data, setData] = useState<TableroResponse | null>(null);
    const [filtros, setFiltros] = useState<FiltrosTablero>(FILTROS_VACIOS);
    const [cargando, setCargando] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useEffect(() => {
        let vigente = true;
        const temporizador = setTimeout(async () => {
            setCargando(true);
            setError(null);
            try {
                const respuesta = await [modulo]Service.getTablero(filtros);
                if (vigente) setData(respuesta);
            } catch (e) {
                if (vigente) setError(e instanceof Error ? e.message : 'Error al cargar el tablero');
            } finally {
                if (vigente) setCargando(false);
            }
        }, DEBOUNCE_MS);
        return () => {
            vigente = false;
            clearTimeout(temporizador);
        };
    }, [filtros]);

    return {
        data,
        filtros,
        setFiltros,
        error,
        loading: cargando && data === null,
        isRefetching: cargando && data !== null,
    };
}
```

Cada cambio de `filtros` reinicia el efecto, y la limpieza del efecto anterior resuelve los tres problemas a la vez:

| Problema | Qué lo resuelve |
|---|---|
| Varios clics seguidos disparan varios requests | `clearTimeout`: solo sale el request de los últimos filtros, 150 ms después del último cambio |
| Una respuesta vieja llega después de la nueva y la pisa | `vigente = false`: la respuesta de un efecto ya limpiado se descarta |
| StrictMode monta dos veces en desarrollo | El primer montaje se limpia antes de que venza el temporizador: un solo request |

- `loading` y `isRefetching` salen de un solo estado: la primera carga muestra la pantalla de carga; las siguientes, un aviso sobre los datos
  que siguen visibles.
- Un error con datos ya cargados no los borra: la página muestra el mensaje encima.
- 150 ms agrupa los clics de una misma intención sin sentirse lento; por debajo de 50 ms no agrupa, por encima de 200 ms se nota.
- Los componentes de filtro solo llaman `setFiltros`; nunca piden datos.

## Paso 2 — Estados de carga (`components/EstadoCarga.tsx`)

```tsx
export function CargaInicial() {
    return (
        <div className="flex h-96 flex-col items-center justify-center gap-4" data-testid="[modulo]-loading">
            <div className="h-12 w-12 animate-spin rounded-full border-4 border-primary-soft border-t-primary" />
            <p className="text-sm font-medium text-gray animate-pulse">Cargando tablero…</p>
        </div>
    );
}

export function Actualizando() {
    return (
        <div
            className="absolute inset-0 z-10 flex items-start justify-center bg-white/40 pt-24 backdrop-blur-[2px] transition-opacity"
            data-testid="[modulo]-refetching"
        >
            <div className="flex items-center gap-2 rounded-xl bg-white/90 px-6 py-3 text-sm font-semibold text-primary-fore shadow-lg">
                <span className="h-2 w-2 animate-bounce rounded-full bg-primary" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:150ms]" />
                <span className="h-2 w-2 animate-bounce rounded-full bg-primary [animation-delay:300ms]" />
                Actualizando
            </div>
        </div>
    );
}
```

Clases de Tailwind con los tokens del sistema de diseño: sin CSS propio, sin colores hex y animando solo `transform` y `opacity`.

## Paso 3 — Filtro de selección múltiple (`components/FiltroMultiple.tsx`)

`SearchableSelect` de `src/components/Common/` es de selección única; el filtro del tablero es múltiple:

```tsx
import { useState } from 'react';

interface FiltroMultipleProps {
    id: string;
    etiqueta: string;
    opciones: string[];
    seleccion: string[];
    onChange: (seleccion: string[]) => void;
}

export function FiltroMultiple({ id, etiqueta, opciones, seleccion, onChange }: FiltroMultipleProps) {
    const [busqueda, setBusqueda] = useState('');
    const visibles = opciones.filter(o => o.toLowerCase().includes(busqueda.toLowerCase()));
    const alternar = (opcion: string) =>
        onChange(seleccion.includes(opcion) ? seleccion.filter(s => s !== opcion) : [...seleccion, opcion]);

    return (
        <fieldset className="flex flex-col gap-2 rounded-lg border border-gray-soft p-3" data-testid={`[modulo]-filtro-${id}`}>
            <legend className="px-1 text-sm font-semibold text-gray-fore">
                {etiqueta}
                {seleccion.length > 0 && (
                    <span className="ml-2 rounded-full bg-primary-soft px-2 text-xs text-primary-fore">{seleccion.length}</span>
                )}
            </legend>
            {opciones.length > 10 && (
                <input
                    type="search"
                    placeholder="Buscar…"
                    value={busqueda}
                    onChange={e => setBusqueda(e.target.value)}
                    className="rounded-md border border-gray-soft px-2 py-1 text-sm focus:outline-none focus:ring-1 focus:ring-primary"
                    data-testid={`[modulo]-filtro-${id}-buscar`}
                />
            )}
            <div className="flex max-h-48 flex-col gap-1 overflow-y-auto">
                {visibles.map(opcion => (
                    <label key={opcion} className="flex items-center gap-2 text-sm text-gray-fore">
                        <input
                            type="checkbox"
                            checked={seleccion.includes(opcion)}
                            onChange={() => alternar(opcion)}
                            className="accent-primary"
                            data-testid={`[modulo]-filtro-${id}-opcion-${opcion}`}
                        />
                        {opcion}
                    </label>
                ))}
            </div>
            {seleccion.length > 0 && (
                <button
                    type="button"
                    onClick={() => onChange([])}
                    className="self-start text-xs font-semibold text-primary hover:text-primary-deep"
                    data-testid={`[modulo]-filtro-${id}-limpiar`}
                >
                    Limpiar
                </button>
            )}
        </fieldset>
    );
}
```

### Jerarquías (`components/FiltroArbol.tsx`)

Cuando el filtro es una jerarquía (división → negocio → línea), un árbol con marca parcial: marcar un nodo marca sus hojas, y un nodo
con parte de sus hojas marcadas se ve indeterminado. La selección son solo hojas, así que el contrato sigue siendo una lista por
dimensión:

```tsx
import { useEffect, useRef } from 'react';

export interface NodoFiltro {
    id: string;
    etiqueta: string;
    hijos?: NodoFiltro[];
}

const hojasDe = (nodo: NodoFiltro): string[] => (nodo.hijos ? nodo.hijos.flatMap(hojasDe) : [nodo.id]);

interface NodoProps {
    nodo: NodoFiltro;
    idFiltro: string;
    seleccion: string[];
    onChange: (seleccion: string[]) => void;
}

function Nodo({ nodo, idFiltro, seleccion, onChange }: NodoProps) {
    const casilla = useRef<HTMLInputElement>(null);
    const hojas = hojasDe(nodo);
    const marcadas = hojas.filter(h => seleccion.includes(h)).length;
    const completo = marcadas === hojas.length;

    useEffect(() => {
        if (casilla.current) casilla.current.indeterminate = marcadas > 0 && !completo;
    }, [marcadas, completo]);

    const alternar = () =>
        onChange(completo ? seleccion.filter(s => !hojas.includes(s)) : [...new Set([...seleccion, ...hojas])]);

    return (
        <div className="flex flex-col">
            <label className="flex items-center gap-2 py-0.5 text-sm text-gray-fore">
                <input
                    ref={casilla}
                    type="checkbox"
                    checked={completo}
                    onChange={alternar}
                    className="accent-primary"
                    data-testid={`[modulo]-filtro-${idFiltro}-${nodo.hijos ? 'nodo' : 'opcion'}-${nodo.id}`}
                />
                <span className={nodo.hijos ? 'font-semibold' : ''}>{nodo.etiqueta}</span>
            </label>
            {nodo.hijos && (
                <div className="ml-5 flex flex-col">
                    {nodo.hijos.map(h => <Nodo key={h.id} nodo={h} idFiltro={idFiltro} seleccion={seleccion} onChange={onChange} />)}
                </div>
            )}
        </div>
    );
}

interface FiltroArbolProps {
    id: string;
    etiqueta: string;
    nodos: NodoFiltro[];
    seleccion: string[];
    onChange: (seleccion: string[]) => void;
}

export function FiltroArbol({ id, etiqueta, nodos, seleccion, onChange }: FiltroArbolProps) {
    return (
        <fieldset className="flex flex-col gap-2 rounded-lg border border-gray-soft p-3" data-testid={`[modulo]-filtro-${id}`}>
            <legend className="px-1 text-sm font-semibold text-gray-fore">
                {etiqueta}
                {seleccion.length > 0 && (
                    <span className="ml-2 rounded-full bg-primary-soft px-2 text-xs text-primary-fore">{seleccion.length}</span>
                )}
            </legend>
            <div className="flex max-h-64 flex-col overflow-y-auto">
                {nodos.map(n => <Nodo key={n.id} nodo={n} idFiltro={id} seleccion={seleccion} onChange={onChange} />)}
            </div>
            {seleccion.length > 0 && (
                <button
                    type="button"
                    onClick={() => onChange([])}
                    className="self-start text-xs font-semibold text-primary hover:text-primary-deep"
                    data-testid={`[modulo]-filtro-${id}-limpiar`}
                >
                    Limpiar
                </button>
            )}
        </fieldset>
    );
}
```

Las opciones vienen en `opcionesFiltro` de la misma respuesta (contrato de `reglas-calculo-bi`). Si el negocio pide que cada filtro muestre
solo las opciones con datos según los demás filtros, eso se agrega al contrato y lo calcula el backend; el frontend no filtra opciones.

## Paso 4 — Página (`pages/[Modulo]Page.tsx`)

```tsx
import { Actualizando, CargaInicial } from '../components/EstadoCarga';
import { Chart } from '../../../components/Common/Chart';
import { FiltroMultiple } from '../components/FiltroMultiple';
import { use[Modulo] } from '../hooks/use[Modulo]';
import { barOption, gaugeOption } from '../utils/chartOptions';

export function [Modulo]Page() {
    const { data, filtros, setFiltros, loading, isRefetching, error } = use[Modulo]();

    if (loading) return <CargaInicial />;
    if (!data) return <p className="p-4 text-error-fore" data-testid="[modulo]-error">{error}</p>;

    const estado = isRefetching ? 'cargando' : error ? 'error' : 'listo';
    const seccion = { 'data-estado': estado, 'aria-busy': estado === 'cargando' };

    return (
        <div className="relative flex flex-col gap-4 p-4" data-testid="[modulo]-page">
            {isRefetching && <Actualizando />}
            {error && <p className="rounded-md bg-error-soft p-3 text-sm text-error-fore" data-testid="[modulo]-error">{error}</p>}
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3" data-testid="[modulo]-filters" {...seccion}>
                <FiltroMultiple id="canal" etiqueta="Canal" opciones={data.opcionesFiltro.canales} seleccion={filtros.canal}
                    onChange={canal => setFiltros(f => ({ ...f, canal }))} />
                <FiltroMultiple id="linea" etiqueta="Línea" opciones={data.opcionesFiltro.lineas} seleccion={filtros.linea}
                    onChange={linea => setFiltros(f => ({ ...f, linea }))} />
                <FiltroMultiple id="marca" etiqueta="Marca" opciones={data.opcionesFiltro.marcas} seleccion={filtros.marca}
                    onChange={marca => setFiltros(f => ({ ...f, marca }))} />
            </div>
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2" data-testid="[modulo]-resumen" {...seccion}>
                <Chart data-testid="[modulo]-chart-cumplimiento" option={gaugeOption(data.totales.mes.cumplPct)} />
                <Chart
                    data-testid="[modulo]-chart-lineas"
                    option={barOption(data.lineas.map(l => l.nombre), [
                        { nombre: 'Real', valores: data.lineas.map(l => l.mes.real) },
                        { nombre: 'Presupuesto', valores: data.lineas.map(l => l.mes.presupuesto) },
                    ])}
                />
            </div>
        </div>
    );
}
```

`Chart`, `barOption` y `gaugeOption` vienen de `viz-echarts`. La tabla jerárquica y las tarjetas KPI siguen `viz-mock-frontend/BRANCH-B.md`, paso 5.

Cada sección del `PAN` es un contenedor con su `data-testid`, que es la `**Captura:**` de la especificación, y con el contrato `data-estado`
de `viz-echarts`. Las tablas y tarjetas toman el estado del hook. Cada `Chart` dentro de la sección expone el suyo. La sección está lista
cuando ella y todos sus visuales dicen `listo`.

## Pruebas

Las del hook (consulta inicial, agrupación de filtros, datos visibles al actualizar, respuesta superada descartada y error) están en
`test-unit-frontend-react`, sección "Ejemplo: hook del tablero".

## Checklist

- [ ] El servicio usa `requestJson` con `this.getAuthHeaders()` sobre `BaseRepository`: nunca `fetch` directo
- [ ] Ningún componente ni el hook importan funciones de cálculo ni recorren filas
- [ ] Varios cambios de filtro seguidos generan un solo request
- [ ] Una respuesta superada no reemplaza los datos de la última consulta
- [ ] La primera carga muestra `[modulo]-loading`; los cambios de filtro, `[modulo]-refetching` con los datos visibles
- [ ] Sin colores hex ni CSS propio: clases con los tokens del sistema de diseño
- [ ] `data-testid` en filtros, opciones, estados y gráficas
- [ ] Cada sección del `PAN` es un contenedor con el `data-testid` de su `Captura`, `data-estado` y `aria-busy`
