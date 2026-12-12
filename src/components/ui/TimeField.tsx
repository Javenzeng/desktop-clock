import type { KeyboardEvent } from 'react';
import { useI18n } from '../../i18n';
import './TimeField.css';

interface TimeFieldProps {
  hour: string;
  minute: string;
  onChange: (hour: string, minute: string) => void;
  label: string;
  disabled?: boolean;
}

export function TimeField({ hour, minute, onChange, label, disabled = false }: TimeFieldProps) {
  const { t } = useI18n();

  const input = (part: 'hour' | 'minute', value: string, max: number) => {
    const update = (next: string) => part === 'hour' ? onChange(next, minute) : onChange(hour, next);
    const step = (event: KeyboardEvent<HTMLInputElement>) => {
      if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
      event.preventDefault();
      const delta = event.key === 'ArrowUp' ? 1 : -1;
      update(String((Number(value || 0) + delta + max + 1) % (max + 1)).padStart(2, '0'));
    };
    return (
      <input type="text" inputMode="numeric" className="timefield-input" maxLength={2}
        value={value} aria-label={t(`alarm.${part}`)} autoComplete="off"
        onFocus={event => event.currentTarget.select()}
        onKeyDown={step}
        onChange={event => { if (/^\d{0,2}$/.test(event.target.value)) update(event.target.value); }}
        onBlur={() => { if (value && Number(value) <= max) update(value.padStart(2, '0')); }}
      />
    );
  };

  return (
    <fieldset className="timefield-wrapper" disabled={disabled}>
      <legend className="timefield-label">{label}</legend>
      <div className="timefield-inputs">
        {input('hour', hour, 23)}
        <span className="timefield-separator" aria-hidden="true">:</span>
        {input('minute', minute, 59)}
      </div>
    </fieldset>
  );
}
