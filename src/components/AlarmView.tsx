import { useEffect, useState } from 'react';
import { Plus, Trash2, BellRing } from 'lucide-react';
import { Button } from './ui/Button';
import { IconButton } from './ui/IconButton';
import { Switch } from './ui/Switch';
import { Dialog } from './ui/Dialog';
import { TextField } from './ui/TextField';
import { TimeField } from './ui/TimeField';
import { Page, PageHeader, PageBody } from './ui/Page';
import { useI18n } from '../i18n';

interface Alarm {
  id: string;
  hour: number;
  minute: number;
  label: string;
  enabled: boolean;
  lastTriggeredAt?: number;
}

interface SettingsData {
  hourCycle?: 'h12' | 'h23';
}

function createId() {
  return globalThis.crypto?.randomUUID?.() ?? `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

export default function AlarmView() {
  const { t, locale } = useI18n();
  const [alarms, setAlarms] = useState<Alarm[]>([]);
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [hourCycle, setHourCycle] = useState<'h12' | 'h23'>('h23');
  const [editId, setEditId] = useState<string | null>(null);
  const [newHour, setNewHour] = useState(7);
  const [newMinute, setNewMinute] = useState(0);
  const [newLabel, setNewLabel] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isSaving, setIsSaving] = useState(false);

  useEffect(() => {
    if (!window.desktop) return;
    void window.desktop.store.get('alarms').then(data => {
      if (Array.isArray(data)) setAlarms(data as Alarm[]);
    });
    void window.desktop.store.get('settings').then(data => {
      const settings = data as SettingsData | null;
      if (settings?.hourCycle === 'h12' || settings?.hourCycle === 'h23') setHourCycle(settings.hourCycle);
    });
  }, []);

  const saveAlarms = async (nextAlarms: Alarm[]) => {
    if (!window.desktop) {
      setAlarms(nextAlarms);
      return true;
    }
    try {
      const result = await window.desktop.store.set('alarms', nextAlarms);
      if (result.ok) setAlarms(nextAlarms);
      else setErrorMsg(`Failed to save: ${result.error || 'unknown error'}`);
      return result.ok;
    } catch (error) {
      console.error('Failed to save alarms', error);
      setErrorMsg('Failed to save alarms');
      return false;
    }
  };

  const resetDialog = () => {
    setEditId(null);
    setNewHour(7);
    setNewMinute(0);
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
      setNewHour(alarm.hour);
      setNewMinute(alarm.minute);
      setNewLabel(alarm.label || '');
    } else {
      resetDialog();
    }
    setIsAddOpen(true);
  };

  const handleSave = async () => {
    if (isSaving) return;
    if (!Number.isInteger(newHour) || newHour < 0 || newHour > 23 || !Number.isInteger(newMinute) || newMinute < 0 || newMinute > 59) {
      setErrorMsg('Invalid time');
      return;
    }

    const label = newLabel.trim();
    if (label.length > 100) {
      setErrorMsg('Label is too long');
      return;
    }

    const nextAlarms = editId
      ? alarms.map(alarm => alarm.id === editId ? { ...alarm, hour: newHour, minute: newMinute, label } : alarm)
      : [...alarms, { id: createId(), hour: newHour, minute: newMinute, label, enabled: true }];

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

  const handleDelete = async (id: string) => {
    if (isSaving) return;
    setIsSaving(true);
    try {
      await saveAlarms(alarms.filter(alarm => alarm.id !== id));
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

  const formatTime = (hour: number, minute: number) => {
    const date = new Date();
    date.setHours(hour, minute, 0, 0);
    return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle }).format(date);
  };

  return (
    <Page>
      <PageHeader
        title={t('alarm.title')}
        description={t('alarm.description')}
        actions={
          <Button onClick={() => handleOpenDialog()} variant="primary">
            <Plus size={16} /> {t('alarm.addAlarm')}
          </Button>
        }
      />

      <PageBody>
        {errorMsg && !isAddOpen && <div className="text-sm text-danger" role="alert" style={{ marginBottom: 12 }}>{errorMsg}</div>}
        {alarms.length === 0 ? (
          <div className="empty-state alarm-empty-state">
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
            {alarms.map(alarm => (
              <div key={alarm.id} className={`alarm-row${alarm.enabled ? '' : ' is-disabled'}`}>
                <button
                  type="button"
                  className="alarm-main"
                  onClick={() => handleOpenDialog(alarm)}
                >
                  <div className="alarm-time time-display">{formatTime(alarm.hour, alarm.minute)}</div>
                  <div className="alarm-label">
                    {alarm.label || t('alarm.title')}
                  </div>
                </button>
                <div className="alarm-actions">
                  <IconButton
                    onClick={() => void handleDelete(alarm.id)}
                    variant="ghost"
                    aria-label={t('alarm.delete')}
                    disabled={isSaving}
                  >
                    <Trash2 size={16} />
                  </IconButton>
                  <Switch
                    checked={alarm.enabled}
                    onCheckedChange={checked => void toggleAlarm(alarm.id, checked)}
                    disabled={isSaving}
                    aria-label={`${t('alarm.title')} ${formatTime(alarm.hour, alarm.minute)}`}
                  />
                </div>
              </div>
            ))}
          </div>
        )}

        <Dialog isOpen={isAddOpen} onClose={closeDialog} title={editId ? t('alarm.edit') : t('alarm.addAlarm')}>
          <div className="flex-col gap-4">
            <TimeField
              label={t('alarm.time')}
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
