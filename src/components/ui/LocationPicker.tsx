import { useEffect, useId, useMemo, useState } from 'react';
import type { KeyboardEvent } from 'react';
import { Check, MapPin, Search, X } from 'lucide-react';
import {
  formatTimezoneOffset,
  searchWorldLocations,
  type WorldLocationOption,
} from '../../data/worldLocations';
import './LocationPicker.css';

interface LocationPickerProps {
  label: string;
  placeholder: string;
  popularLabel: string;
  resultsLabel: string;
  noResultsLabel: string;
  automaticTimezoneLabel: string;
  clearLabel: string;
  locale: string;
  options: readonly WorldLocationOption[];
  query: string;
  selectedId: string;
  disabled?: boolean;
  autoFocus?: boolean;
  onQueryChange: (query: string) => void;
  onSelect: (location: WorldLocationOption) => void;
  onClear: () => void;
}

export function LocationPicker({
  label,
  placeholder,
  popularLabel,
  resultsLabel,
  noResultsLabel,
  automaticTimezoneLabel,
  clearLabel,
  locale,
  options,
  query,
  selectedId,
  disabled = false,
  autoFocus = false,
  onQueryChange,
  onSelect,
  onClear,
}: LocationPickerProps) {
  const listboxId = useId();
  const [isOpen, setIsOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);

  const selectedLocation = useMemo(
    () => options.find(option => option.id === selectedId),
    [options, selectedId],
  );
  const results = useMemo(
    () => searchWorldLocations(options, query, 12),
    [options, query],
  );

  useEffect(() => {
    setActiveIndex(0);
  }, [query]);

  const selectLocation = (location: WorldLocationOption) => {
    onSelect(location);
    setIsOpen(false);
  };

  const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex(index => Math.min(index + 1, Math.max(results.length - 1, 0)));
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      setIsOpen(true);
      setActiveIndex(index => Math.max(index - 1, 0));
      return;
    }
    if (event.key === 'Enter' && isOpen && results[activeIndex]) {
      event.preventDefault();
      selectLocation(results[activeIndex]);
      return;
    }
    if (event.key === 'Escape' && isOpen) {
      event.preventDefault();
      event.stopPropagation();
      setIsOpen(false);
    }
  };

  return (
    <div
      className="location-picker"
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) setIsOpen(false);
      }}
    >
      <label className="location-picker-label" htmlFor={`${listboxId}-input`}>{label}</label>
      <div className={`location-search-shell${isOpen ? ' is-open' : ''}`}>
        <Search size={18} aria-hidden="true" />
        <input
          id={`${listboxId}-input`}
          className="location-search-input"
          type="text"
          value={query}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          autoFocus={autoFocus}
          disabled={disabled}
          role="combobox"
          aria-autocomplete="list"
          aria-expanded={isOpen}
          aria-controls={listboxId}
          aria-activedescendant={isOpen && results[activeIndex] ? `${listboxId}-${results[activeIndex].id}` : undefined}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          onChange={event => {
            if (selectedId) onClear();
            onQueryChange(event.target.value.slice(0, 80));
            setIsOpen(true);
          }}
        />
        {(query || selectedId) && !disabled && (
          <button
            type="button"
            className="location-clear"
            aria-label={clearLabel}
            onMouseDown={event => event.preventDefault()}
            onClick={() => {
              onClear();
              onQueryChange('');
              setIsOpen(true);
            }}
          >
            <X size={16} />
          </button>
        )}
      </div>

      {selectedLocation && !isOpen && (
        <div className="location-selection" aria-live="polite">
          <MapPin size={16} aria-hidden="true" />
          <div className="location-selection-copy">
            <strong>{selectedLocation.city}</strong>
            <span>{selectedLocation.country} · {automaticTimezoneLabel} {formatTimezoneOffset(selectedLocation.timezone, locale)}</span>
          </div>
        </div>
      )}

      {isOpen && (
        <div className="location-results-wrap">
          <div className="location-results-heading">
            {query.trim() ? resultsLabel : popularLabel}
          </div>
          <div className="location-results" id={listboxId} role="listbox">
            {results.length === 0 ? (
              <div className="location-empty">{noResultsLabel}</div>
            ) : results.map((location, index) => {
              const isActive = index === activeIndex;
              const isSelected = location.id === selectedId;
              return (
                <button
                  key={location.id}
                  id={`${listboxId}-${location.id}`}
                  type="button"
                  role="option"
                  aria-selected={isSelected}
                  className={`location-result${isActive ? ' is-active' : ''}${isSelected ? ' is-selected' : ''}`}
                  onMouseDown={event => event.preventDefault()}
                  onMouseEnter={() => setActiveIndex(index)}
                  onClick={() => selectLocation(location)}
                >
                  <span className="location-result-pin"><MapPin size={16} /></span>
                  <span className="location-result-copy">
                    <strong>{location.city}</strong>
                    <span>{location.country}</span>
                  </span>
                  <span className="location-result-offset">{formatTimezoneOffset(location.timezone, locale)}</span>
                  {isSelected && <Check size={16} className="location-result-check" />}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
