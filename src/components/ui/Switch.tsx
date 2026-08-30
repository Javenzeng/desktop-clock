import { useId } from 'react';
import type { ButtonHTMLAttributes } from 'react';
import './Switch.css';

interface SwitchProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange' | 'value'> {
  checked: boolean;
  onCheckedChange?: (checked: boolean) => void;
  label?: string;
}

export function Switch({ checked, onCheckedChange, label, className = '', disabled, id: providedId, ...props }: SwitchProps) {
  const generatedId = useId();
  const id = providedId || generatedId;

  return (
    <div className={`switch-wrapper ${className}`.trim()}>
      {label && <label htmlFor={id} className="switch-label">{label}</label>}
      <button
        {...props}
        type="button"
        role="switch"
        aria-checked={checked}
        id={id}
        disabled={disabled}
        className={`switch ${checked ? 'switch-on' : 'switch-off'}`}
        onClick={() => onCheckedChange?.(!checked)}
      >
        <span className={`switch-thumb ${checked ? 'thumb-on' : 'thumb-off'}`} />
      </button>
    </div>
  );
}
