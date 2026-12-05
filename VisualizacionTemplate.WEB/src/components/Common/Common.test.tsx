import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { describe, expect, it, vi } from 'vitest';
import { Input, Select } from './Input';
import { Modal } from './Modal';
import { Pagination } from './Pagination';
import { SearchableSelect } from './SearchableSelect';
import { Table, type Column } from './Table';

interface Marca {
    id: number;
    nombre: string;
    linea: string;
}

const MARCAS: Marca[] = [
    { id: 1, nombre: 'Marca A', linea: 'OTC' },
    { id: 2, nombre: 'Marca B', linea: 'Éticos' },
];
const COLUMNAS: Column<Marca>[] = [
    { header: 'Marca', accessor: 'nombre' },
    { header: 'Línea', render: m => <strong>{m.linea}</strong> },
];

describe('Table', () => {
    it('muestra una fila por registro con sus acciones', async () => {
        const editar = vi.fn();
        const eliminar = vi.fn();
        render(<Table columns={COLUMNAS} data={MARCAS} onEdit={editar} onDelete={eliminar} testId="marcas-table" />);

        await userEvent.click(screen.getByTestId('marcas-table-row-2-edit'));
        await userEvent.click(screen.getByTestId('marcas-table-row-1-delete'));

        expect(screen.getAllByRole('row')).toHaveLength(3);
        expect(within(screen.getByTestId('marcas-table-row-2')).getByText('Éticos').tagName).toBe('STRONG');
        expect(editar).toHaveBeenCalledWith(MARCAS[1]);
        expect(eliminar).toHaveBeenCalledWith(MARCAS[0]);
    });

    it('muestra el mensaje de vacío y el estado de carga', () => {
        const { rerender } = render(<Table columns={COLUMNAS} data={[]} emptyMessage="Sin marcas" testId="marcas-table" />);
        expect(screen.getByTestId('marcas-table-empty')).toHaveTextContent('Sin marcas');

        rerender(<Table columns={COLUMNAS} data={MARCAS} loading testId="marcas-table" />);
        expect(screen.getByTestId('marcas-table-loading')).toBeInTheDocument();
        expect(screen.queryByRole('table')).not.toBeInTheDocument();
    });
});

describe('Pagination', () => {
    const paginar = (paginaActual: number, alCambiar = vi.fn()) => {
        render(<Pagination currentPage={paginaActual} totalPages={10} totalItems={95} itemsPerPage={10} onPageChange={alCambiar} />);
        return screen.getAllByRole('button').map(b => b.textContent);
    };

    it.each([
        [1, ['chevron_left', '1', '2', '3', '4', '10', 'chevron_right']],
        [5, ['chevron_left', '1', '4', '5', '6', '10', 'chevron_right']],
        [10, ['chevron_left', '1', '7', '8', '9', '10', 'chevron_right']],
    ])('en la página %i muestra las páginas cercanas y los extremos', (pagina, botones) => {
        expect(paginar(pagina)).toEqual(botones);
    });

    it('informa el rango mostrado y navega', async () => {
        const alCambiar = vi.fn();
        paginar(10, alCambiar);

        await userEvent.click(screen.getByTestId('pagination-previous'));
        await userEvent.click(screen.getByTestId('pagination-page-7'));

        expect(screen.getByTestId('pagination-summary')).toHaveTextContent('Mostrando 91 a 95 de 95 resultados');
        expect(screen.getByTestId('pagination-next')).toBeDisabled();
        expect(alCambiar.mock.calls).toEqual([[9], [7]]);
    });

    it('cambia el tamaño de página y se oculta si no hay nada que paginar', async () => {
        const alCambiarTamano = vi.fn();
        const { container, rerender } = render(
            <Pagination currentPage={1} totalPages={1} totalItems={0} itemsPerPage={10} onPageChange={vi.fn()} onItemsPerPageChange={alCambiarTamano} />,
        );

        await userEvent.selectOptions(screen.getByLabelText('Por página:'), '50');
        expect(alCambiarTamano).toHaveBeenCalledWith(50);
        expect(screen.getByText(/Mostrando/)).toHaveTextContent('Mostrando 0 a 0 de 0 resultados');

        rerender(<Pagination currentPage={1} totalPages={1} totalItems={3} itemsPerPage={10} onPageChange={vi.fn()} />);
        expect(container).toBeEmptyDOMElement();
    });
});

describe('Modal', () => {
    it('confirma o cancela y no se muestra cerrado', async () => {
        const cerrar = vi.fn();
        const confirmar = vi.fn();
        const { rerender } = render(
            <Modal isOpen title="Eliminar marca" onClose={cerrar} onConfirm={confirmar} variant="danger" confirmText="Eliminar">¿Seguro?</Modal>,
        );

        expect(screen.getByRole('dialog', { name: 'Eliminar marca' })).toBeInTheDocument();
        await userEvent.click(screen.getByTestId('modal-confirm-button'));
        await userEvent.click(screen.getByTestId('modal-cancel-button'));
        expect(confirmar).toHaveBeenCalledOnce();
        expect(cerrar).toHaveBeenCalledOnce();

        rerender(<Modal isOpen title="Eliminar marca" onClose={cerrar} onConfirm={confirmar} loading>¿Seguro?</Modal>);
        expect(screen.getByRole('button', { name: 'Cargando...' })).toBeDisabled();

        rerender(<Modal isOpen={false} title="Eliminar marca" onClose={cerrar}>¿Seguro?</Modal>);
        expect(screen.queryByText('Eliminar marca')).not.toBeInTheDocument();
    });
});

describe('Input y Select', () => {
    it('marcan el campo obligatorio y muestran el error', async () => {
        const alCambiar = vi.fn();
        render(
            <>
                <Input label="Nombre" isRequired error="Campo requerido" onChange={alCambiar} />
                <Select label="Línea" options={[{ value: 'OTC', label: 'OTC' }]} error="Seleccione una línea" />
            </>,
        );

        await userEvent.type(screen.getByRole('textbox'), 'A');

        expect(alCambiar).toHaveBeenCalled();
        expect(screen.getByTitle('Campo obligatorio')).toBeInTheDocument();
        expect(screen.getByText('Campo requerido')).toBeInTheDocument();
        expect(screen.getByRole('combobox')).toHaveValue('OTC');
        expect(screen.getByText('Seleccione una línea')).toBeInTheDocument();
    });
});

describe('SearchableSelect', () => {
    const OPCIONES = [{ value: 1, label: 'Droguería' }, { value: 2, label: 'Comercial' }];

    it('filtra las opciones y devuelve el valor elegido', async () => {
        const alCambiar = vi.fn();
        render(<SearchableSelect label="Canal" options={OPCIONES} value="" onChange={alCambiar} isRequired error="Requerido" testId="canal" />);

        await userEvent.click(screen.getByTestId('canal-trigger'));
        await userEvent.type(screen.getByTestId('canal-search'), 'come');
        expect(screen.queryByTestId('canal-option-1')).not.toBeInTheDocument();
        await userEvent.click(screen.getByTestId('canal-option-2'));

        expect(alCambiar).toHaveBeenCalledWith(2);
        expect(screen.queryByTestId('canal-search')).not.toBeInTheDocument();
        expect(screen.getByText('Requerido')).toBeInTheDocument();
    });

    it('avisa cuando la búsqueda no coincide y se cierra al hacer clic afuera', async () => {
        render(<><SearchableSelect label="Canal" options={OPCIONES} value={1} onChange={vi.fn()} /><p>afuera</p></>);

        await userEvent.click(screen.getByText('Droguería'));
        await userEvent.type(screen.getByPlaceholderText('Buscar...'), 'zzz');
        expect(screen.getByText('Sin resultados')).toBeInTheDocument();

        await userEvent.click(screen.getByText('afuera'));
        expect(screen.queryByText('Sin resultados')).not.toBeInTheDocument();
    });
});
