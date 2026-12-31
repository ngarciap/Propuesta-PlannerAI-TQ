import { useState } from 'react';
import { Modal } from '../../../components/Common/Modal';
import { interpretar } from '../services/formato';
import type { Bloque, RedistribuirMarcas } from '../types/planeacion.types';

interface MarcasFocoProps {
    abierto: boolean;
    marcas: Bloque['marcas'];
    onCerrar: () => void;
    onAplicar: (operacion: RedistribuirMarcas) => void;
}

export function MarcasFoco({ abierto, marcas, onCerrar, onAplicar }: MarcasFocoProps) {
    const [cifras, setCifras] = useState<Record<string, string>>({});
    const [total, setTotal] = useState('');
    const [metodo, setMetodo] = useState<RedistribuirMarcas['metodo']>('peso_historico');
    const [error, setError] = useState<string | null>(null);

    const confirmar = () => {
        const focos = Object.entries(cifras).flatMap(([m, texto]) => {
            const cifra = interpretar(texto, 'evacuacion');
            return cifra === null ? [] : [{ ...marcas[m], cifra }];
        });
        const totalLinea = interpretar(total, 'evacuacion');
        if (!focos.length || totalLinea === null || [totalLinea, ...focos.map((f) => f.cifra)].some(Number.isNaN)) {
            setError('Escriba la evacuación de al menos una marca foco y el total línea.');
            return;
        }
        setError(null);
        onAplicar({ tipo: 'redistribuir_marcas', periodo: 'ano', focos, total_linea: totalLinea, metodo });
        onCerrar();
    };

    return (
        <Modal isOpen={abierto} title="Marcas foco · evacuación del año" onClose={onCerrar} onConfirm={confirmar}
            confirmText="Repartir" testId="marcas-foco">
            <p className="mb-3">Fije la evacuación de las marcas foco y el total línea; las demás marcas reciben el residual.</p>
            <div className="space-y-2">
                {Object.keys(marcas).map((m) => (
                    <label key={m} className="flex items-center justify-between gap-2">
                        <span className="text-gray-fore">{m}</span>
                        <input data-testid={`marcas-foco-${m.replace(/\s+/g, '-').toLowerCase()}`} value={cifras[m] ?? ''}
                            onChange={(e) => setCifras({ ...cifras, [m]: e.target.value })} placeholder="No es foco"
                            className="w-32 rounded border border-gray-soft px-2 py-1 text-right" />
                    </label>
                ))}
                <label className="flex items-center justify-between gap-2 border-t border-gray-soft pt-2">
                    <span className="font-semibold text-gray-fore">Total línea</span>
                    <input data-testid="marcas-foco-total" value={total} onChange={(e) => setTotal(e.target.value)}
                        className="w-32 rounded border border-gray-soft px-2 py-1 text-right" />
                </label>
                <label className="flex items-center justify-between gap-2">
                    <span className="text-gray-fore">Repartir el resto por</span>
                    <select data-testid="marcas-foco-metodo" value={metodo} onChange={(e) => setMetodo(e.target.value as RedistribuirMarcas['metodo'])}
                        className="rounded border border-gray-soft px-2 py-1">
                        <option value="peso_historico">Peso histórico</option>
                        <option value="forecast">Proporción del forecast</option>
                    </select>
                </label>
                {error && <p data-testid="marcas-foco-error" className="text-error-fore">{error}</p>}
            </div>
        </Modal>
    );
}
