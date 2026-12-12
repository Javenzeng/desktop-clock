import { useEffect, useState } from 'react';
import { useVisibleMinute } from './world-clock/useVisibleMinute';
import { Plus, Trash2, BellRing } from 'lucide-react';
import { useUndoDelete } from './ui/useUndoDelete';
import { Button } from './ui/Button';
import { IconButton } from './ui/IconButton';
import { Switch } from './ui/Switch';
import { Dialog } from './ui/Dialog';
import { TextField } from './ui/TextField';
import { TimeField } from './ui/TimeField';
import { Page, PageHeader, PageBody } from './ui/Page';
import { computeNextOccurrence } from '../../electron/services/alarm-occurrence.js';
import { formatNextAlarm } from '../features/alarms/nextAlarmText';
import type { AlarmData as Alarm } from '../electron';
import { useI18n } from '../i18n';

function createId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function AlarmView() {
  const { t, locale } = useI18n();
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const now = useVisibleMinute(alarms.some(alarm => alarm.enabled), alarms);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [hourCycle, setHourCycle] = useState<'h12' | 'h23'>('h23');
  const [editId, setEditId] = useState<string | null>(null);
  const [newHour, setNewHour] = useState('07');
  const [newMinute, setNewMinute] = useState('00');
  const [newLabel, setNewLabel] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!window.desktop) return;
    const loadAlarms = () => window.desktop.store.get('alarms').then(data => {
      if (Array.isArray(data)) setAlarms(data);
    });
    const loadSettings = () => window.desktop.store.get('settings').then(settings => {
      if (settings?.hourCycle === 'h12' || settings?.hourCycle === 'h23') setHourCycle(settings.hourCycle);
    });
    void loadAlarms();
    void loadSettings();
    const unsubscribe = window.desktop.store.onChanged(key => {
      if (key === 'alarms') void loadAlarms();
      if (key === 'settings') void loadSettings();
    });
    const unsubscribeTrigger = window.desktop.alarms.onTriggered(() => { void loadAlarms(); });
    return () => {
      unsubscribe();
      unsubscribeTrigger();
    };
  }, []);

  const saveAlarms = async (nextAlarms: Alarm[]) => {
    if (!window.desktop) {
      setAlarms(nextAlarms);
      return true;
    }
    try {
      const result = await window.desktop.store.set('alarms', nextAlarms);
      if (result.ok) setAlarms(nextAlarms);
      else setErrorMsg(t('alarm.saveFailed'));
      return result.ok;
    } catch (error) {
      console.error('Failed to save alarms', error);
      setErrorMsg(t('alarm.saveFailed'));
      return false;
    }
  };

  const resetDialog = () => {
    setEditId(null);
    setNewHour('07');
    setNewMinute('00');
    setNewLabel('');
    setErrorMsg('');
  };

  const closeDialog = () => {
    if (isSaving) return;
    setIsAddOpen(false);
    resetDialog();
  };

  const handleOpenDialog = (alarm?: Alarm) => {
    setErrorMsg('');
    if (alarm) {
      setEditId(alarm.id);
      setNewHour(String(alarm.hour).padStart(2, '0'));
      setNewMinute(String(alarm.minute).padStart(2, '0'));
      setNewLabel(alarm.label || '');
    } else {
      resetDialog();
    }
    setIsAddOpen(true);
  };

  const handleSave = async () => {
    if (isSaving) return;
    const hour = Number(newHour);
    const minute = Number(newMinute);
    if (!newHour || !newMinute || !Number.isInteger(hour) || hour < 0 || hour > 23 || !Number.isInteger(minute) || minute < 0 || minute > 59) {
      setErrorMsg(t('alarm.invalidTime'));
      return;
    }

    const label = newLabel.trim();
    if (label.length > 100) {
      setErrorMsg(t('alarm.longLabel'));
      return;
    }

    const nextAlarms = editId
      ? alarms.map(alarm => alarm.id === editId ? { ...alarm, hour, minute, label } : alarm)
      : [...alarms, { id: createId(), hour, minute, label, enabled: true }];

    setIsSaving(true);
    try {
      const saved = await saveAlarms(nextAlarms);
      if (saved) {
        setIsAddOpen(false);
        resetDialog();
      }
    } finally {
      setIsSaving(false);
    }
  };

  const deletion = useUndoDelete(alarms, saveAlarms);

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

  const toggleAlarm = async (id: string, enabled: boolean) => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await saveAlarms(alarms.map(alarm => alarm.id === id ? { ...alarm, enabled } : alarm));
    } finally {
      setIsSaving(false);
    }
  };

  const timeFormat = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle });

  return (
    <Page>
      <PageHeader
        title={t('alarm.title')}
        description={t('alarm.dailyLocal')}
        actions={alarms.length > 0 &&
          <Button onClick={() => handleOpenDialog()} variant="primary">
            <Plus size={16} /> {t('alarm.addAlarm')}
          </Button>
        }
      />

      <PageBody>
        {deletion.deleted && (
          <div className="undo-notice">
            <span role="status">{t('alarm.deleted')}</span>
            <Button variant="secondary" disabled={isSaving} onClick={() => void handleDeleteAction(deletion.undo)}>
              {t('actions.undo')}
            </Button>
          </div>
        )}
        {errorMsg && !isAddOpen && <div className="text-sm text-danger" role="alert" style={{ marginBottom: 12 }}>{errorMsg}</div>}
        {alarms.length === 0 ? (
          <div className="empty-state">
            <div className="alarm-orbit-empty" aria-hidden="true">
              <BellRing size={30} />
            </div>
            <div className="flex-col items-center">
              <span className="text-lg font-medium">{t('alarm.emptyTitle')}</span>
              <span className="text-sm">{t('alarm.emptyDesc')}</span>
            </div>
            <Button onClick={() => handleOpenDialog()} variant="primary">
              {t('alarm.addAlarm')}
            </Button>
          </div>
        ) : (
          <div className="alarm-list">
            {alarms.map(alarm => {
              const date = new Date(now);
              date.setHours(alarm.hour, alarm.minute, 0, 0);
              const parts = timeFormat.formatToParts(date);
              const label = timeFormat.format(date);
              return (
              <div key={alarm.id} className={`alarm-row${alarm.enabled ? '' : ' is-disabled'}`}>
                <button
                  type="button"
                  className="alarm-main"
                  onClick={() => handleOpenDialog(alarm)}
                >
                  <div className="alarm-time time-display">
                    {parts.map((part, index) => part.type === 'dayPeriod'
                      ? <small key={index}>{part.value}</small> : part.value)}
                  </div>
                  <div className="alarm-details">
                    <div className="alarm-label">{alarm.label || t('alarm.title')}</div>
                    <span className="text-sm text-muted">{alarm.enabled
                      ? `${t('alarm.next')} · ${formatNextAlarm(computeNextOccurrence(alarm, now).timeMs, now, locale, hourCycle)}`
                      : t('alarm.off')}</span>
                  </div>
                </button>
                <div className="alarm-actions">
                  <IconButton
                    onClick={() => void handleDeleteAction(() => deletion.remove(alarm.id))}
                    variant="ghost"
                    aria-label={`${t('alarm.delete')} ${alarm.label || t('alarm.title')} · ${label}`}
                    disabled={isSaving}
                  >
                    <Trash2 size={16} />
                  </IconButton>
                  <Switch
                    checked={alarm.enabled}
                    onCheckedChange={checked => void toggleAlarm(alarm.id, checked)}
                    disabled={isSaving}
                    aria-label={`${alarm.label || t('alarm.title')} · ${label}`}
                  />
                </div>
              </div>
              );
            })}
          </div>
        )}

        <Dialog isOpen={isAddOpen} onClose={closeDialog} title={editId ? t('alarm.edit') : t('alarm.addAlarm')}>
          <div className="flex-col gap-4">
            <TimeField
              label={`${t('alarm.time')} · ${t('alarm.dailyLocal')}`}
              hour={newHour}
              minute={newMinute}
              onChange={(hour, minute) => { setNewHour(hour); setNewMinute(minute); setErrorMsg(''); }}
              disabled={isSaving}
            />
            <TextField
              label={t('alarm.label')}
              value={newLabel}
              onChange={event => { setNewLabel(event.target.value.slice(0, 100)); setErrorMsg(''); }}
              placeholder={t('alarm.labelPlaceholder') || 'e.g. Wake up'}
              disabled={isSaving}
            />
            {errorMsg && <div className="text-sm text-danger" role="alert">{errorMsg}</div>}
            <div className="dialog-actions">
              <Button variant="secondary" onClick={closeDialog} disabled={isSaving}>
                {t('alarm.cancel')}
              </Button>
              <Button variant="primary" onClick={() => void handleSave()} disabled={isSaving}>
                {t('alarm.save')}
              </Button>
            </div>
          </div>
        </Dialog>
      </PageBody>
    </Page>
  );
}
