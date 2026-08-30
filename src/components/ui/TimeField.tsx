import { useId } from 'react';
import type { ChangeEvent, FocusEvent, KeyboardEvent } from 'react';
import './TimeField.css';

interface TimeFieldProps {
  hour: number;
  minute: number;
  onChange: (hour: number, minute: number) => void;
  label?: string;
  disabled?: boolean;
}

const wrap = (value: number, max: number) => ((value % (max + 1)) + (max + 1)) % (max + 1);

export function TimeField({ hour, minute, onChange, label, disabled = false }: TimeFieldProps) {
  const legendId = useId();

  const updatePart = (part: 'hour' | 'minute', rawValue: string) => {
    if (rawValue === '') return;
    const parsed = Number.parseInt(rawValue, 10);
    if (!Number.isFinite(parsed)) return;
    if (part === 'hour') onChange(Math.min(23, Math.max(0, parsed)), minute);
    else onChange(hour, Math.min(59, Math.max(0, parsed)));
  };

  const normalizeOnBlur = (part: 'hour' | 'minute', event: FocusEvent<HTMLInputElement>) => {
    const parsed = Number.parseInt(event.currentTarget.value, 10);
    if (part === 'hour') onChange(Number.isFinite(parsed) ? wrap(parsed, 23) : 0, minute);
    else onChange(hour, Number.isFinite(parsed) ? wrap(parsed, 59) : 0);
  };

  const handleArrowKey = (part: 'hour' | 'minute', event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
    event.preventDefault();
    const delta = event.key === 'ArrowUp' ? 1 : -1;
    if (part === 'hour') onChange(wrap(hour + delta, 23), minute);
    else onChange(hour, wrap(minute + delta, 59));
  };

  const selectAll = (event: FocusEvent<HTMLInputElement>) => event.currentTarget.select();

  return (
    <fieldset className="timefield-wrapper" aria-labelledby={legendId} disabled={disabled}>
      {label && <legend id={legendId} className="timefield-label">{label}</legend>}
      <div className="timefield-inputs">
        <input
          type="number"
          inputMode="numeric"
          className="timefield-input"
          value={String(hour).padStart(2, '0')}
          onChange={(event: ChangeEvent<HTMLInputElement>) => updatePart('hour', event.target.value)}
          onBlur={(event) => normalizeOnBlur('hour', event)}
          onFocus={selectAll}
          onKeyDown={(event) => handleArrowKey('hour', event)}
          min={0}
          max={23}
          aria-label="Hour"
        />
        <span className="timefield-separator" aria-hidden="true">:</span>
        <input
          type="number"
          inputMode="numeric"
          className="timefield-input"
          value={String(minute).padStart(2, '0')}
          onChange={(event: ChangeEvent<HTMLInputElement>) => updatePart('minute', event.target.value)}
          onBlur={(event) => normalizeOnBlur('minute', event)}
          onFocus={selectAll}
          onKeyDown={(event) => handleArrowKey('minute', event)}
          min={0}
          max={59}
          aria-label="Minute"
        />
      </div>
    </fieldset>
  );
}
