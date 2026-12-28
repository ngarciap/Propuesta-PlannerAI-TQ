const TODOS = '';
const LISTA = 'bg-transparent font-normal outline-none cursor-pointer';

interface ListaProps {
    testId: string;
    etiqueta: string;
    valor: string | null;
    opciones: readonly string[];
    todos?: string;
    onCambiar: (valor: string) => void;
}

export function Lista({ testId, etiqueta, valor, opciones, todos, onCambiar }: ListaProps) {
    return (
        <select data-testid={testId} aria-label={etiqueta} value={valor ?? TODOS} onChange={(e) => onCambiar(e.target.value)} className={LISTA}>
            {todos && <option value={TODOS}>{todos}</option>}
            {opciones.map((o) => <option key={o} value={o}>{o}</option>)}
        </select>
    );
}
