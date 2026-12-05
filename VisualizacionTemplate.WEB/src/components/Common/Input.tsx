import { RequiredAsterisk } from './RequiredAsterisk';

interface InputProps extends React.InputHTMLAttributes<HTMLInputElement> {
    label: string;
    error?: string;
    isRequired?: boolean;
}

export function Input({ label, error, isRequired, className, ...props }: InputProps) {
    return (
        <div className={className}>
            <label className="block text-sm font-medium text-gray-fore mb-1">
                {label}
                {isRequired && <RequiredAsterisk />}
            </label>
            <input
                className={`w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 ${error ? 'border-error-fore focus:ring-error-fore' : 'border-gray-soft focus:ring-primary'
                    }`}
                {...props}
            />
            {error && <span className="text-xs text-error-fore mt-1">{error}</span>}
        </div>
    );
}

interface SelectProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
    label: string;
    options: { value: string | number; label: string }[];
    error?: string;
    isRequired?: boolean;
}

export function Select({ label, options, error, isRequired, className, ...props }: SelectProps) {
    return (
        <div className={className}>
            <label className="block text-sm font-medium text-gray-fore mb-1">
                {label}
                {isRequired && <RequiredAsterisk />}
            </label>
            <select
                className={`w-full border rounded-md px-3 py-2 text-sm focus:outline-none focus:ring-1 ${error ? 'border-error-fore focus:ring-error-fore' : 'border-gray-soft focus:ring-primary'
                    }`}
                {...props}
            >
                {options.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                        {opt.label}
                    </option>
                ))}
            </select>
            {error && <span className="text-xs text-error-fore mt-1">{error}</span>}
        </div>
    );
}
