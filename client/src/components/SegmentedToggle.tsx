import React from 'react';
import Tooltip from './Tooltip';

export interface SegmentedToggleOption {
    value: string;
    label: string;
    icon?: React.ComponentType<{ className?: string }>;
    ariaLabel?: string;
    tooltip?: string;
}

export interface SegmentedToggleProps {
    options: SegmentedToggleOption[];
    value: string;
    onChange: (value: string) => void;
    ariaLabel: string;
    className?: string;
    fullWidth?: boolean;
}

export default function SegmentedToggle({ options, value, onChange, ariaLabel, className = '', fullWidth = false }: SegmentedToggleProps) {
    return (
        <div role="tablist" aria-label={ariaLabel} className={`segmented ${fullWidth ? 'w-full' : ''} ${className}`.trim()}>
            {options.map((option) => {
                const Icon = option.icon;
                const button = (
                    <button
                        key={option.value}
                        type="button"
                        role="tab"
                        aria-selected={value === option.value}
                        aria-label={option.ariaLabel || option.label}
                        onClick={() => onChange(option.value)}
                        className={fullWidth ? 'w-full' : ''}
                    >
                        {Icon && <Icon />}
                        {option.label && <span>{option.label}</span>}
                    </button>
                );
                // İpucu yalnız yazısı olmayan düğmede gerekir.
                return option.tooltip && !option.label
                    ? <Tooltip key={option.value} label={option.tooltip}>{button}</Tooltip>
                    : button;
            })}
        </div>
    );
}
