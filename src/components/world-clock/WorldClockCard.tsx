import type { KeyboardEvent, PointerEvent } from 'react';
import { Check, Clock3, GripVertical, MessageSquareText, Pencil, Trash2 } from 'lucide-react';
import type { WorldClockData } from '../../electron';
import { IconButton } from '../ui/IconButton';
import type { WorldClockTimePresentation } from '../../features/world-clock/timePresentation';
import type { TimeRelationship } from '../../features/world-clock/timeRelationship';

interface WorldClockCardProps {
  clock: WorldClockData;
  displayName: string;
  metadata: string;
  time: WorldClockTimePresentation;
  relationship: TimeRelationship;
  addNoteLabel: string;
  editNoteLabel: string;
  deleteLabel: string;
  selectedForDial: boolean;
  dialLabel: string;
  dialAction: string;
  onDialChange: () => void;
  reorderLabel: string;
  disabled: boolean;
  dragging: boolean;
  placeholder: boolean;
  keyboardGrabbed: boolean;
  onEdit: () => void;
  onDelete: () => void;
  onHandlePointerDown: (event: PointerEvent<HTMLButtonElement>) => void;
  onHandleKeyDown: (event: KeyboardEvent<HTMLButtonElement>) => void;
}

export function WorldClockCard({
  clock,
  displayName,
  metadata,
  time,
  relationship,
  addNoteLabel,
  editNoteLabel,
  deleteLabel,
  selectedForDial,
  dialLabel,
  dialAction,
  onDialChange,
  reorderLabel,
  disabled,
  dragging,
  placeholder,
  keyboardGrabbed,
  onEdit,
  onDelete,
  onHandlePointerDown,
  onHandleKeyDown,
}: WorldClockCardProps) {
  return (
    <article
      className={`world-clock-row${dragging ? ' is-dragging' : ''}${placeholder ? ' world-clock-placeholder' : ''}${keyboardGrabbed ? ' is-keyboard-grabbed' : ''}`}
      data-clock-id={clock.id}
    >
      <button
        type="button"
        className="world-clock-drag-handle"
        aria-label={reorderLabel}
        aria-pressed={keyboardGrabbed}
        title={reorderLabel}
        disabled={disabled}
        onPointerDown={onHandlePointerDown}
        onKeyDown={onHandleKeyDown}
      >
        <GripVertical size={20} />
      </button>
      <div className="world-clock-info">
        <div className="world-clock-city">
          <span className="text-lg font-medium world-clock-name">{displayName}</span>
          <button className="dial-city-choice" type="button" aria-pressed={selectedForDial}
            aria-label={dialAction} title={dialAction} onClick={onDialChange} disabled={disabled}>
            {selectedForDial ? <Check size={13} /> : <Clock3 size={13} />} {dialLabel}
          </button>
        </div>
        <span className="text-sm text-muted world-clock-meta">{metadata}</span>
        {clock.note && (
          <button type="button" className="world-clock-note-editor" onClick={onEdit} disabled={disabled}
            aria-label={editNoteLabel + ' · ' + clock.note} title={clock.note}>
            <MessageSquareText size={14} /><span>{clock.note}</span>
          </button>
        )}
      </div>
      <div className="world-clock-time-stack">
        <div className="world-clock-time time-display">
          {time.dayPeriod && <span className="world-clock-day-period">{time.dayPeriod}</span>}
          <span className="world-clock-time-value">{time.time}</span>
        </div>
        <div className="world-clock-relationship">
          <span className={`world-clock-orbit-dot ${relationship.isDaytime ? 'is-day' : 'is-night'}`} aria-hidden="true" />
          {[relationship.dayLabel, relationship.offsetLabel].filter(Boolean).join(' · ')}
        </div>
      </div>
      <div className="world-clock-actions">
        {!clock.note && (
          <IconButton onClick={onEdit} variant="ghost" size="sm" disabled={disabled}
            aria-label={addNoteLabel + ' · ' + displayName} title={addNoteLabel}>
            <Pencil size={15} />
          </IconButton>
        )}
        <IconButton
          onClick={onDelete}
          variant="ghost"
          size="sm"
          aria-label={deleteLabel}
          title={deleteLabel}
          disabled={disabled}
        >
          <Trash2 size={16} />
        </IconButton>
      </div>
    </article>
  );
}
