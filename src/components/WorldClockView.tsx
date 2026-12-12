import { useEffect, useMemo, useState } from 'react';
import { useVisibleMinute } from './world-clock/useVisibleMinute';
import { Globe2, Plus } from 'lucide-react';
import { useUndoDelete } from './ui/useUndoDelete';
import { Button } from './ui/Button';
import { Dialog } from './ui/Dialog';
import { LocationPicker } from './ui/LocationPicker';
import { Page, PageBody, PageHeader } from './ui/Page';
import { TextField } from './ui/TextField';
import { WorldClockSortableList } from './world-clock/WorldClockSortableList';
import {
  buildWorldLocationOptions,
  findWorldLocation,
  formatTimezoneOffset,
  type WorldLocationOption,
} from '../data/worldLocations';
import { useI18n } from '../i18n';
import type { WorldClockData } from '../electron';
import { formatWorldClockTime } from '../features/world-clock/timePresentation';
import { getTimeRelationship } from '../features/world-clock/timeRelationship';

// The built-in city directory is immutable and has only two locales.
const directories = new Map<string, WorldLocationOption[]>();
function getDirectory(locale: string) {
  const existing = directories.get(locale);
  if (existing) return existing;
  const options = buildWorldLocationOptions(locale);
  directories.set(locale, options);
  return options;
}

function createId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function WorldClockView() {
  const { t, locale } = useI18n();
  const [dialClockId, setDialClockId] = useState<string | null>(null);
  const [clocks, setClocks] = useState<WorldClockData[]>([]);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [locationQuery, setLocationQuery] = useState('');
  const [selectedLocationId, setSelectedLocationId] = useState('');
  const [newNote, setNewNote] = useState('');
  const [editingClock, setEditingClock] = useState<WorldClockData | null>(null);
  const [editNote, setEditNote] = useState('');
  const currentTime = useVisibleMinute(clocks.length > 0, clocks);
  const [hourCycle, setHourCycle] = useState<'h12' | 'h23'>('h23');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  const locationOptions = getDirectory(locale);
  const selectedLocation = useMemo(
    () => locationOptions.find(option => option.id === selectedLocationId),
    [locationOptions, selectedLocationId],
  );

  useEffect(() => {
    if (!window.desktop) return;
    const loadClocks = () => window.desktop.store.get('worldClocks').then(data => {
      if (Array.isArray(data)) setClocks(data);
    });
    const loadSettings = () => window.desktop.store.get('settings').then(data => {
      const settings = data;
      setDialClockId(settings?.dialClockId ?? null);
      if (settings?.hourCycle === 'h12' || settings?.hourCycle === 'h23') setHourCycle(settings.hourCycle);
    });
    void loadClocks();
    void loadSettings();
    return window.desktop.store.onChanged(key => {
      if (key === 'worldClocks') void loadClocks();
      if (key === 'settings') void loadSettings();
    });
  }, []);

  const saveClocks = async (nextClocks: WorldClockData[]) => {
    if (!window.desktop) {
      setClocks(nextClocks);
      return true;
    }
    try {
      const result = await window.desktop.store.set('worldClocks', nextClocks);
      if (result.ok) setClocks(nextClocks);
      else setErrorMsg(t('worldClock.saveFailed'));
      return result.ok;
    } catch (error) {
      console.error('Failed to save world clocks', error);
      setErrorMsg(t('worldClock.saveFailed'));
      return false;
    }
  };

  const deletion = useUndoDelete(clocks, saveClocks);

  const selectDialClock = async (id: string | null) => {
    if (isSaving) return;
    setIsSaving(true);
    setErrorMsg('');
    try {
      const result = await window.desktop.store.patch('settings', { dialClockId: id });
      if (result.ok) setDialClockId(id);
      else setErrorMsg(t('worldClock.saveFailed'));
    } catch {
      setErrorMsg(t('worldClock.saveFailed'));
    } finally {
      setIsSaving(false);
    }
  };

  const resetAddDialog = () => {
    setLocationQuery('');
    setSelectedLocationId('');
    setNewNote('');
    setErrorMsg('');
  };

  const closeAddDialog = () => {
    if (isSaving) return;
    setIsAddOpen(false);
    resetAddDialog();
  };

  const closeEditDialog = () => {
    if (isSaving) return;
    setEditingClock(null);
    setEditNote('');
    setErrorMsg('');
  };

  const handleLocationSelect = (location: WorldLocationOption) => {
    setSelectedLocationId(location.id);
    setLocationQuery(location.city);
    setErrorMsg('');
  };

  const handleAdd = async () => {
    const note = newNote.trim();
    if (!selectedLocation || isSaving) return;
    if (note.length > 100) {
      setErrorMsg(t('worldClock.inputTooLong'));
      return;
    }
    if (clocks.some(clock => (
      clock.timezone === selectedLocation.timezone
      && clock.name === selectedLocation.cityEn
      && (clock.note || '') === note
    ))) {
      setErrorMsg(t('worldClock.duplicateClock'));
      return;
    }

    setIsSaving(true);
    const newClock: WorldClockData = {
      id: createId(),
      name: selectedLocation.cityEn,
      timezone: selectedLocation.timezone,
      ...(note ? { note } : {}),
    };
    const saved = await saveClocks([...clocks, newClock]);
    setIsSaving(false);
    if (!saved) return;
    const removed = deletion.deleted?.item;
    if (removed?.timezone === newClock.timezone && removed.name === newClock.name && removed.note === newClock.note) {
      deletion.dismiss();
    }
    setIsAddOpen(false);
    resetAddDialog();
  };

  const handleOpenNoteEditor = (clock: WorldClockData) => {
    setEditingClock(clock);
    setEditNote(clock.note || '');
    setErrorMsg('');
  };

  const handleSaveNote = async () => {
    if (!editingClock || isSaving) return;
    const note = editNote.trim();
    if (note.length > 100) {
      setErrorMsg(t('worldClock.inputTooLong'));
      return;
    }

    const nextClocks = clocks.map(clock => {
      if (clock.id !== editingClock.id) return clock;
      return note
        ? { ...clock, note }
        : { id: clock.id, name: clock.name, timezone: clock.timezone };
    });

    setIsSaving(true);
    const saved = await saveClocks(nextClocks);
    setIsSaving(false);
    if (!saved) return;
    setEditingClock(null);
    setEditNote('');
    setErrorMsg('');
  };

  const handleDeleteAction = async (action: () => Promise<void>) => {
    if (isSaving) return;
    setErrorMsg('');
    setIsSaving(true);
    try {
      await action();
    } finally {
      setIsSaving(false);
    }
  };

  const handleReorder = async (
    activeId: string,
    beforeId: string | null,
    nextClocks: WorldClockData[],
  ) => {
    if (isSaving) return false;
    setIsSaving(true);
    setErrorMsg('');
    try {
      const result = await window.desktop.worldClocks.reorder({ activeId, beforeId });
      if (!result.ok) {
        setErrorMsg(t('worldClock.reorderFailed'));
        return false;
      }
      setClocks(nextClocks);
      return true;
    } catch (error) {
      console.error('Failed to reorder world clocks', error);
      setErrorMsg(t('worldClock.reorderFailed'));
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  const present = useMemo(() => {
    const localZone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    const formatDate = (date: Date, timezone: string) => {
      try {
        return new Intl.DateTimeFormat(locale, {
          timeZone: timezone,
          month: 'short',
          day: 'numeric',
        }).format(date);
      } catch {
        return '';
      }
    };
    const describe = (clock: WorldClockData) => {
      const location = findWorldLocation(locationOptions, clock.timezone, clock.name);
      const displayName = location?.city || clock.name;
      const metadata = [
        formatDate(currentTime, clock.timezone),
        location?.country,
        formatTimezoneOffset(clock.timezone, locale, currentTime),
      ].filter(Boolean).join(' • ');
      return {
        displayName,
        metadata,
        time: formatWorldClockTime(currentTime, clock.timezone, locale, hourCycle),
        relationship: getTimeRelationship(currentTime, clock.timezone, locale, localZone),
      };
    };

    // Drag previews and text edits share the same readings for this minute.
    const readings = new WeakMap<WorldClockData, ReturnType<typeof describe>>();
    return (clock: WorldClockData) => {
      const cached = readings.get(clock);
      if (cached) return cached;
      const reading = describe(clock);
      readings.set(clock, reading);
      return reading;
    };
  }, [currentTime, locationOptions, locale, hourCycle]);

  const dialClock = clocks.find(clock => clock.id === dialClockId);
  const dialCity = dialClock && (findWorldLocation(locationOptions, dialClock.timezone, dialClock.name)?.city || dialClock.name);

  return (
    <Page>
      <PageHeader
        title={t('worldClock.title')}
        description={`${t('worldClock.dialSource')} · ${dialCity || t('compact.localTime')}`}
        actions={clocks.length > 0 &&
          <Button onClick={() => { resetAddDialog(); setIsAddOpen(true); }} variant="primary">
            <Plus size={16} /> {t('worldClock.addCity')}
          </Button>
        }
      />
      <PageBody>
        {deletion.deleted && (
          <div className="undo-notice">
            <span role="status">{t('worldClock.deleted')}</span>
            <Button variant="secondary" disabled={isSaving} onClick={() => void handleDeleteAction(deletion.undo)}>
              {t('actions.undo')}
            </Button>
          </div>
        )}
        {errorMsg && !isAddOpen && !editingClock && (
          <div className="text-sm text-danger page-error" role="alert">{errorMsg}</div>
        )}
        {clocks.length === 0 ? (
          <div className="empty-state">
            <div className="world-orbit-empty" aria-hidden="true"><Globe2 size={30} /></div>
            <div className="flex-col items-center">
              <span className="text-lg font-medium">{t('worldClock.emptyTitle')}</span>
              <span className="text-sm">{t('worldClock.emptyDesc')}</span>
            </div>
            <Button onClick={() => { resetAddDialog(); setIsAddOpen(true); }} variant="primary">
              {t('worldClock.addCity')}
            </Button>
          </div>
        ) : (
          <WorldClockSortableList
            clocks={clocks}
            dialClockId={dialClockId}
            onDialChange={id => void selectDialClock(id)}
            disabled={isSaving}
            labels={{
              dialSelected: t('worldClock.dialSelected'),
              setDial: t('worldClock.setDial'),
              useLocal: t('worldClock.useLocal'),
              addNote: t('worldClock.addNote'),
              editNote: t('worldClock.editNote'),
              delete: t('worldClock.delete'),
              reorder: name => `${t('worldClock.reorder')} ${name}`,
              pickedUp: (name, position, total) => `${name} ${t('worldClock.pickedUp')} ${position}/${total}`,
              moved: (name, position, total) => `${name} ${t('worldClock.movedTo')} ${position}/${total}`,
              saved: (name, position, total) => `${name} ${t('worldClock.reorderSaved')} ${position}/${total}`,
              cancelled: t('worldClock.reorderCancelled'),
            }}
            present={present}
            onEdit={handleOpenNoteEditor}
            onDelete={id => void handleDeleteAction(() => deletion.remove(id))}
            onReorder={handleReorder}
          />
        )}

        <Dialog isOpen={isAddOpen} onClose={closeAddDialog} title={t('worldClock.addCity')}>
          <div className="flex-col gap-4">
            <LocationPicker
              label={t('worldClock.searchLocation')}
              placeholder={t('worldClock.searchPlaceholder')}
              popularLabel={t('worldClock.popularLocations')}
              resultsLabel={t('worldClock.searchResults')}
              noResultsLabel={t('worldClock.noResults')}
              automaticTimezoneLabel={t('worldClock.automaticTimezone')}
              clearLabel={t('worldClock.clearLocation')}
              locale={locale}
              options={locationOptions}
              query={locationQuery}
              selectedId={selectedLocationId}
              disabled={isSaving}
              autoFocus
              onQueryChange={value => { setLocationQuery(value); setErrorMsg(''); }}
              onSelect={handleLocationSelect}
              onClear={() => { setSelectedLocationId(''); setErrorMsg(''); }}
            />

            <TextField
              label={t('worldClock.note')}
              value={newNote}
              onChange={event => { setNewNote(event.target.value.slice(0, 100)); setErrorMsg(''); }}
              placeholder={t('worldClock.notePlaceholder')}
              disabled={isSaving}
            />

            {errorMsg && <div className="text-sm text-danger" role="alert">{errorMsg}</div>}

            <div className="dialog-actions">
              <Button variant="secondary" onClick={closeAddDialog} disabled={isSaving}>
                {t('worldClock.cancel')}
              </Button>
              <Button
                variant="primary"
                onClick={() => void handleAdd()}
                disabled={isSaving || !selectedLocation}
              >
                {t('worldClock.add')}
              </Button>
            </div>
          </div>
        </Dialog>

        <Dialog isOpen={Boolean(editingClock)} onClose={closeEditDialog} title={t('worldClock.editNoteTitle')}>
          <div className="flex-col gap-4">
            {editingClock && (
              <div className="world-clock-edit-context">
                <strong>{findWorldLocation(locationOptions, editingClock.timezone, editingClock.name)?.city || editingClock.name}</strong>
                <span>{editingClock.timezone.replaceAll('_', ' ')}</span>
              </div>
            )}
            <TextField
              label={t('worldClock.note')}
              value={editNote}
              onChange={event => { setEditNote(event.target.value.slice(0, 100)); setErrorMsg(''); }}
              placeholder={t('worldClock.notePlaceholder')}
              autoFocus
              disabled={isSaving}
            />
            {errorMsg && <div className="text-sm text-danger" role="alert">{errorMsg}</div>}
            <div className="dialog-actions">
              <Button variant="secondary" onClick={closeEditDialog} disabled={isSaving}>
                {t('worldClock.cancel')}
              </Button>
              <Button variant="primary" onClick={() => void handleSaveNote()} disabled={isSaving}>
                {t('worldClock.saveNote')}
              </Button>
            </div>
          </div>
        </Dialog>
      </PageBody>
    </Page>
  );
}
