import type { ReactNode } from 'react';

interface ModalProps {
    isOpen: boolean;
    title: string;
    children: ReactNode;
    onClose: () => void;
    onConfirm?: () => void;
    confirmText?: string;
    cancelText?: string;
    variant?: 'danger' | 'primary';
    loading?: boolean;
    testId?: string;
}

export function Modal({
    isOpen,
    title,
    children,
    onClose,
    onConfirm,
    confirmText = 'Confirmar',
    cancelText = 'Cancelar',
    variant = 'primary',
    loading = false,
    testId = 'modal'
}: ModalProps) {
    if (!isOpen) return null;

    return (
        <div data-testid={testId} role="dialog" aria-modal="true" aria-labelledby={`${testId}-title`} className="fixed inset-0 z-50 flex items-center justify-center">
            <div data-testid={`${testId}-backdrop`} className="absolute inset-0 bg-black/40" onClick={onClose} />
            <div className="relative bg-white rounded-lg shadow-xl border border-gray-soft w-[90%] max-w-md p-5">
                <h3 id={`${testId}-title`} data-testid={`${testId}-title`} className={`text-lg font-bold mb-2 ${variant === 'danger' ? 'text-error-fore' : 'text-primary-fore'}`}>
                    {title}
                </h3>
                <div className="text-sm text-gray mb-4">
                    {children}
                </div>
                <div className="flex justify-end gap-2">
                    <button
                        data-testid={`${testId}-cancel-button`}
                        className="px-3 py-2 bg-gray-soft text-gray-fore rounded-md text-sm hover:bg-lite transition-colors"
                        onClick={onClose}
                    >
                        {cancelText}
                    </button>
                    {onConfirm && (
                        <button
                            data-testid={`${testId}-confirm-button`}
                            disabled={loading}
                            className={`px-3 py-2 text-white rounded-md text-sm transition-colors ${variant === 'danger' ? 'bg-error-fore hover:opacity-90' : 'bg-primary hover:bg-primary-deep'
                                } ${loading ? 'opacity-70 cursor-not-allowed' : ''}`}
                            onClick={onConfirm}
                        >
                            {loading ? 'Cargando...' : confirmText}
                        </button>
                    )}
                </div>
            </div>
        </div>
    );
}
