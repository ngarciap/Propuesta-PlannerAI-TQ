import type { ReactNode } from 'react';
import { Icon } from './Icon';

export interface Column<T> {
    header: string;
    accessor?: keyof T;
    render?: (item: T) => ReactNode;
    className?: string;
}

interface TableProps<T> {
    columns: Column<T>[];
    data: T[];
    loading?: boolean;
    keyField?: keyof T;
    onEdit?: (item: T) => void;
    onDelete?: (item: T) => void;
    actions?: (item: T) => ReactNode;
    emptyMessage?: string;
    testId?: string;
}

export function Table<T extends object>({
    columns: propColumns,
    data: propData,
    loading,
    keyField = 'id' as keyof T,
    onEdit,
    onDelete,
    actions,
    emptyMessage = 'No hay registros',
    testId = 'table'
}: TableProps<T>) {
    const columns = propColumns || [];
    const data = propData || [];
    if (loading) {
        return (
            <div data-testid={`${testId}-loading`} className="flex items-center justify-center h-40 bg-white border border-gray-soft rounded-md">
                <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
            </div>
        );
    }

    if (data.length === 0) {
        return (
            <div data-testid={`${testId}-empty`} className="flex items-center justify-center h-40 bg-white border border-gray-soft rounded-md">
                <span className="text-gray">{emptyMessage}</span>
            </div>
        );
    }

    return (
        <div className="overflow-x-auto">
            <table data-testid={testId} className="min-w-full bg-white border border-gray-soft rounded-md">
                <thead className="bg-gray-pale">
                    <tr>
                        {columns.map((col, idx) => (
                            <th key={idx} className={`text-left px-3 py-2 text-sm font-semibold text-gray-fore ${col.className || ''}`}>
                                {col.header}
                            </th>
                        ))}
                        {(actions || onEdit || onDelete) && <th className="text-left px-3 py-2 text-sm font-semibold text-gray-fore w-24">Acciones</th>}
                    </tr>
                </thead>
                <tbody>
                    {data.map((item, rowIdx) => {
                        const clave = String(item[keyField] ?? rowIdx);
                        return (
                        <tr key={clave} data-testid={`${testId}-row-${clave}`} className="border-t border-gray-soft hover:bg-gray-pale">
                            {columns.map((col, colIdx) => (
                                <td key={colIdx} className="px-3 py-2 text-sm text-gray-fore">
                                    {col.render ? col.render(item) : (item[col.accessor as keyof T] as ReactNode)}
                                </td>
                            ))}
                            {(actions || onEdit || onDelete) && (
                                <td className="px-3 py-2">
                                    <div className="flex gap-2">
                                        {onEdit && (
                                            <button
                                                onClick={() => onEdit(item)}
                                                data-testid={`${testId}-row-${clave}-edit`}
                                                className="p-1 text-primary hover:bg-primary-pale rounded transition-colors"
                                                title="Editar"
                                            >
                                                <Icon name="edit" size={18} />
                                            </button>
                                        )}
                                        {onDelete && (
                                            <button
                                                onClick={() => onDelete(item)}
                                                data-testid={`${testId}-row-${clave}-delete`}
                                                className="p-1 text-red hover:bg-error-soft rounded transition-colors"
                                                title="Eliminar"
                                            >
                                                <Icon name="delete" size={18} />
                                            </button>
                                        )}
                                        {actions && actions(item)}
                                    </div>
                                </td>
                            )}
                        </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}
