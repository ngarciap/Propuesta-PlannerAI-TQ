import { Icon } from './Icon';

interface PaginationProps {
    currentPage: number;
    totalPages: number;
    totalItems: number;
    itemsPerPage: number;
    onPageChange: (page: number) => void;
    onItemsPerPageChange?: (itemsPerPage: number) => void;
    testId?: string;
}

export const Pagination = ({
    currentPage,
    totalPages,
    totalItems,
    itemsPerPage,
    onPageChange,
    onItemsPerPageChange,
    testId = 'pagination'
}: PaginationProps) => {
    const startItem = totalItems === 0 ? 0 : (currentPage - 1) * itemsPerPage + 1;
    const endItem = Math.min(currentPage * itemsPerPage, totalItems);

    const getPageNumbers = () => {
        const pages: (number | string)[] = [];
        const maxVisible = 5;

        if (totalPages <= maxVisible) {
            for (let i = 1; i <= totalPages; i++) {
                pages.push(i);
            }
        } else {
            if (currentPage <= 3) {
                for (let i = 1; i <= 4; i++) pages.push(i);
                pages.push('...');
                pages.push(totalPages);
            } else if (currentPage >= totalPages - 2) {
                pages.push(1);
                pages.push('...');
                for (let i = totalPages - 3; i <= totalPages; i++) pages.push(i);
            } else {
                pages.push(1);
                pages.push('...');
                for (let i = currentPage - 1; i <= currentPage + 1; i++) pages.push(i);
                pages.push('...');
                pages.push(totalPages);
            }
        }

        return pages;
    };

    if (totalPages <= 1 && !onItemsPerPageChange) return null;

    return (
        <div data-testid={testId} className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 px-6 py-4 bg-white border-t border-gray-soft">
            <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 w-full sm:w-auto">
                <div data-testid={`${testId}-summary`} className="text-sm text-gray-deep">
                    Mostrando <span className="font-medium text-gray-fore">{startItem}</span> a{' '}
                    <span className="font-medium text-gray-fore">{endItem}</span> de{' '}
                    <span className="font-medium text-gray-fore">{totalItems}</span> resultados
                </div>

                {onItemsPerPageChange && (
                    <div className="flex items-center gap-2">
                        <label htmlFor="itemsPerPage" className="text-sm text-gray-deep whitespace-nowrap">
                            Por página:
                        </label>
                        <select
                            id="itemsPerPage"
                            data-testid={`${testId}-size`}
                            value={itemsPerPage}
                            onChange={(e) => onItemsPerPageChange(Number(e.target.value))}
                            className="px-3 py-1.5 text-sm border border-gray-soft rounded-lg focus:ring-2 focus:ring-primary/20 focus:border-primary outline-none transition-all"
                        >
                            <option value={5}>5</option>
                            <option value={10}>10</option>
                            <option value={20}>20</option>
                            <option value={50}>50</option>
                            <option value={100}>100</option>
                        </select>
                    </div>
                )}
            </div>

            {totalPages > 1 && (
                <div className="flex items-center gap-2">
                    <button
                        onClick={() => onPageChange(currentPage - 1)}
                        disabled={currentPage === 1}
                        aria-label="Página anterior"
                        data-testid={`${testId}-previous`}
                        className="p-2 text-gray hover:text-primary hover:bg-primary-pale rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-gray"
                        title="Página anterior"
                    >
                        <Icon name="chevron_left" size={20} />
                    </button>

                    <div className="flex items-center gap-1">
                        {getPageNumbers().map((page, index) => (
                            page === '...' ? (
                                <span key={`ellipsis-${index}`} className="px-3 py-2 text-gray">
                                    ...
                                </span>
                            ) : (
                                <button
                                    key={page}
                                    onClick={() => onPageChange(page as number)}
                                    data-testid={`${testId}-page-${page}`}
                                    className={`min-w-[2.5rem] px-3 py-2 text-sm font-medium rounded-lg transition-colors ${currentPage === page
                                        ? 'bg-primary text-white shadow-sm'
                                        : 'text-gray-fore hover:bg-gray-soft'
                                        }`}
                                >
                                    {page}
                                </button>
                            )
                        ))}
                    </div>

                    <button
                        onClick={() => onPageChange(currentPage + 1)}
                        disabled={currentPage === totalPages}
                        aria-label="Página siguiente"
                        data-testid={`${testId}-next`}
                        className="p-2 text-gray hover:text-primary hover:bg-primary-pale rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed disabled:hover:bg-transparent disabled:hover:text-gray"
                        title="Página siguiente"
                    >
                        <Icon name="chevron_right" size={20} />
                    </button>
                </div>
            )}
        </div>
    );
};

