import { useId } from 'react';
import type { InputHTMLAttributes } from 'react';
import './TextField.css';

interface TextFieldProps extends InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
}

export function TextField({ label, error, className = '', ...props }: TextFieldProps) {
  const generatedId = useId();
  const id = props.id || generatedId;

  return (
    <div className={`textfield-wrapper ${className}`}>
      {label && <label htmlFor={id} className="textfield-label">{label}</label>}
      <input
        id={id}
        className={`textfield-input ${error ? 'error' : ''}`}
        {...props}
      />
      {error && <span className="textfield-error">{error}</span>}
    </div>
  );
}
