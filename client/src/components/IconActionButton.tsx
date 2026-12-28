import * as React from 'react';
import Tooltip from './Tooltip';

export interface IconActionButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    tone?: 'default' | 'danger';
    className?: string;
    disabled?: boolean;
    type?: 'button' | 'submit' | 'reset';
}

export default function IconActionButton({
    label,
    icon: Icon,
    tone = 'default',
    className = '',
    disabled = false,
    type = 'button',
    ...props
}: IconActionButtonProps) {
    return (
        <Tooltip label={label}>
            <button
                type={type}
                aria-label={label}
                disabled={disabled}
                className={`icon-btn ${tone === 'danger' ? 'is-danger' : ''} ${className}`.trim()}
                {...props}
            >
                <Icon />
            </button>
        </Tooltip>
    );
}
