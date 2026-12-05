import { useState, useRef, useEffect } from 'react';
import { Icon } from './Icon';
import { RequiredAsterisk } from './RequiredAsterisk';

interface Option {
    value: string | number;
    label: string;
}

interface SearchableSelectProps {
    label: string;
    options: Option[];
    value: string | number;
    onChange: (value: string | number) => void;
    placeholder?: string;
    isRequired?: boolean;
    error?: string;
    className?: string;
    testId?: string;
}

export function SearchableSelect({
    label,
    options,
    value,
    onChange,
    placeholder = 'Seleccione...',
    isRequired,
    error,
    className = '',
    testId = 'searchable-select'
}: SearchableSelectProps) {
    const [isOpen, setIsOpen] = useState(false);
    const [searchTerm, setSearchTerm] = useState('');
    const containerRef = useRef<HTMLDivElement>(null);

    const selectedOption = options.find(opt => opt.value === value);

    const filteredOptions = options.filter(opt =>
        opt.label.toLowerCase().includes(searchTerm.toLowerCase())
    );

    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
                setIsOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        return () => document.removeEventListener('mousedown', handleClickOutside);
    }, []);

    const handleSelect = (option: Option) => {
        onChange(option.value);
        setIsOpen(false);
        setSearchTerm('');
    };

    return (
        <div data-testid={testId} className={`relative ${className}`} ref={containerRef}>
            <label className="block text-sm font-medium text-gray-fore mb-1">
                {label}
                {isRequired && <RequiredAsterisk />}
            </label>

            <div
                data-testid={`${testId}-trigger`}
                className={`w-full border rounded-md px-3 py-2 text-sm cursor-pointer flex justify-between items-center bg-white ${error ? 'border-error-fore' : 'border-gray-soft'
                    } focus-within:ring-1 focus-within:ring-primary`}
                onClick={() => setIsOpen(!isOpen)}
            >
                <span className={!selectedOption ? 'text-gray' : 'text-gray-fore'}>
                    {selectedOption ? selectedOption.label : placeholder}
                </span>
                <Icon name={isOpen ? 'expand_less' : 'expand_more'} className="text-gray" />
            </div>

            {isOpen && (
                <div className="absolute z-50 w-full mt-1 bg-white border border-gray-soft rounded-md shadow-lg max-h-60 overflow-hidden flex flex-col">
                    <div className="p-2 border-b border-gray-soft">
                        <div className="relative">
                            <Icon name="search" className="absolute left-2 top-1/2 -translate-y-1/2 text-gray text-xs" />
                            <input
                                data-testid={`${testId}-search`}
                                type="text"
                                className="w-full pl-8 pr-3 py-1 text-sm border border-gray-soft rounded focus:outline-none focus:ring-1 focus:ring-primary"
                                placeholder="Buscar..."
                                value={searchTerm}
                                onChange={(e) => setSearchTerm(e.target.value)}
                                autoFocus
                            />
                        </div>
                    </div>
                    <ul className="overflow-y-auto">
                        {filteredOptions.length > 0 ? (
                            filteredOptions.map((opt) => (
                                <li
                                    key={opt.value}
                                    data-testid={`${testId}-option-${opt.value}`}
                                    className={`px-3 py-2 text-sm cursor-pointer hover:bg-primary-soft hover:text-primary ${value === opt.value ? 'bg-primary-soft text-primary font-medium' : 'text-gray-fore'
                                        }`}
                                    onClick={() => handleSelect(opt)}
                                >
                                    {opt.label}
                                </li>
                            ))
                        ) : (
                            <li className="px-3 py-2 text-sm text-gray text-center">Sin resultados</li>
                        )}
                    </ul>
                </div>
            )}

            {error && <span className="text-xs text-error-fore mt-1">{error}</span>}
        </div>
    );
}
