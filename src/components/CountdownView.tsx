import { useEffect, useMemo, useState } from 'react';
import { Pause, Play, RotateCcw } from 'lucide-react';
import { Button } from './ui/Button';
import { Dialog } from './ui/Dialog';
import { Page, PageBody, PageHeader } from './ui/Page';
import { TextField } from './ui/TextField';
import { useI18n } from '../i18n';
import { formatRemaining, useCountdown } from '../features/countdown/useCountdown';

const PRESETS = [1, 5, 10, 25, 30, 60];

export default function CountdownView() {
  const { t, locale } = useI18n();
  const { state, remainingMs, perform, pending, error } = useCountdown();
  const { status, durationMs, endAt } = state;
  const [hourCycle, setHourCycle] = useState<'h12' | 'h23'>('h23');
  const [editing, setEditing] = useState(false);
  const [minutes, setMinutes] = useState('');
  const [seconds, setSeconds] = useState('');
  const [invalid, setInvalid] = useState(false);

  useEffect(() => {
    void window.desktop.store.get('settings').then(settings => {
      if (settings) setHourCycle(settings.hourCycle);
    });
  }, []);

  function editDuration() {
    setMinutes(String(Math.floor(durationMs / 60_000)));
    setSeconds(String(Math.floor(durationMs / 1000) % 60));
    setInvalid(false);
    setEditing(true);
  }

  async function applyDuration() {
    const totalMs = (Number(minutes) * 60 + Number(seconds)) * 1000;
    if (!Number.isSafeInteger(totalMs) || totalMs < 1000 || totalMs > 365 * 86400_000) {
      setInvalid(true);
      return;
    }
    if (await perform('configure', totalMs)) setEditing(false);
  }

  const activeAction = status === 'running' ? 'pause' : status === 'paused' ? 'resume' : 'start';
  const actionLabel = t('countdown.' + (status === 'completed' ? 'restart' : activeAction));
  // Reformat if the system time zone changes during a running countdown.
  const endLocal = endAt === null ? null : new Date(endAt);
  const endsToday = endLocal?.toDateString() === new Date().toDateString();
  const endOffset = endLocal?.getTimezoneOffset();
  const caption = useMemo(() => status === 'running' && endAt !== null && endOffset !== undefined
    ? t('countdown.endsAt') + ' ' + new Intl.DateTimeFormat(locale, {
      hour: '2-digit', minute: '2-digit', hourCycle,
      ...(endsToday ? {} : { month: 'short', day: 'numeric' }),
    }).format(endAt)
    : status === 'paused' || status === 'completed' ? t('countdown.' + status) : '',
  [status, endAt, endOffset, endsToday, locale, hourCycle, t]);
  const circumference = 2 * Math.PI * 90;

  return (
    <Page>
      <PageHeader title={t('countdown.title')} />
      <PageBody className="countdown-layout">
        <div className="countdown-instrument">
          <div className="countdown-instrument-header">
            {(status === 'idle' || status === 'completed') && (
              <div className="countdown-presets">
                {PRESETS.map(value => (
                  <Button key={value} size="sm" disabled={pending}
                    variant={durationMs === value * 60_000 ? 'primary' : 'secondary'}
                    aria-pressed={durationMs === value * 60_000}
                    onClick={() => void perform('configure', value * 60_000)}>
                    {value}{t('countdown.minuteUnit')}
                  </Button>
                ))}
                <Button size="sm" disabled={pending} onClick={editDuration}>{t('countdown.custom')}</Button>
              </div>
            )}
            {error && !editing && <div className="countdown-error text-sm text-danger" role="alert">{error}</div>}
          </div>

          <div className={`countdown-orbit is-${status}`}>
            <svg className="countdown-progress" viewBox="0 0 220 220" aria-hidden="true">
              <circle cx="110" cy="110" r="90" className="countdown-progress-track" />
              <circle cx="110" cy="110" r="90" className="countdown-progress-value"
                strokeDasharray={circumference}
                strokeDashoffset={Math.max(0, Math.min(1, 1 - remainingMs / durationMs)) * circumference} />
            </svg>
            <div className="countdown-orbit-content">
              <span role="timer" className="countdown-readout time-display">{formatRemaining(remainingMs)}</span>
              <span role="status" className="countdown-caption">{caption}</span>
            </div>
          </div>

          <div className="countdown-actions">
            <Button variant="primary" className="countdown-primary-action"
              disabled={pending} onClick={() => void perform(activeAction)}>
              {status === 'running' ? <Pause size={16} /> : <Play size={16} />}{actionLabel}
            </Button>
            <Button disabled={pending || status === 'idle'} onClick={() => void perform('reset')}>
              <RotateCcw size={16} /> {t('countdown.reset')}
            </Button>
          </div>
        </div>
        <Dialog isOpen={editing} onClose={() => setEditing(false)} title={t('countdown.customTitle')}>
          <form onSubmit={event => { event.preventDefault(); void applyDuration(); }}>
            <div className="countdown-duration-inputs">
              <TextField type="number" min={0} max={525600} step={1} label={t('countdown.minutes')} value={minutes}
                onFocus={event => event.target.select()} onChange={event => { setMinutes(event.target.value); setInvalid(false); }} />
              <TextField type="number" min={0} max={59} step={1} label={t('countdown.seconds')} value={seconds}
                onFocus={event => event.target.select()} onChange={event => { setSeconds(event.target.value); setInvalid(false); }} />
            </div>
            {(invalid || error) && <p role="alert" className="text-sm text-danger">{invalid ? t('countdown.invalid') : error}</p>}
            <div className="dialog-actions">
              <Button type="button" onClick={() => setEditing(false)}>{t('alarm.cancel')}</Button>
              <Button type="submit" variant="primary" disabled={pending}>{t('countdown.apply')}</Button>
            </div>
          </form>
        </Dialog>
      </PageBody>
    </Page>
  );
}
