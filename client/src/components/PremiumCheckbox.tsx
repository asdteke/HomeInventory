import React from 'react';

interface PremiumCheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'type'> {
    boxClassName?: string;
}

export const PremiumCheckbox: React.FC<PremiumCheckboxProps> = ({ boxClassName = '', className = '', ...props }) => (
    <input {...props} type="checkbox" className={`check ${boxClassName} ${className}`.trim()} />
);
