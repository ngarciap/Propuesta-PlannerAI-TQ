import React from 'react';

interface IconProps extends React.HTMLAttributes<HTMLSpanElement> {
    name: string;
    size?: number;
    className?: string;
    filled?: boolean;
}

export const Icon = ({ name, size = 24, className = '', filled = false, ...props }: IconProps) => {
    return (
        <span
            className={`material-symbols-outlined select-none ${className}`}
            style={{
                fontSize: `${size}px`,
                fontVariationSettings: filled ? "'FILL' 1" : "'FILL' 0"
            }}
            {...props}
        >
            {name}
        </span>
    );
};
