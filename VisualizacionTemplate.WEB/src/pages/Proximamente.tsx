import { Icon } from '../components/Common/Icon';

export const Proximamente = () => (
    <div data-testid="proximamente-pagina" className="flex flex-col items-center justify-center h-full gap-2 text-gray">
        <Icon name="schedule" size={40} aria-hidden="true" />
        <h2 className="text-xl font-bold text-gray-fore">Próximamente</h2>
        <p>Esta opción todavía no está disponible.</p>
    </div>
);
