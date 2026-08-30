import { useEffect, useState } from 'react';
import { Play, Pause, Square } from 'lucide-react';
import { Button } from './ui/Button';
import { Page, PageHeader, PageBody } from './ui/Page';
import { useI18n } from '../i18n';
import type { CountdownData } from '../electron';

const PRESETS = [1, 5, 10, 25, 30, 60];
const DEFAULT_DURATION_MS = 25 * 60 * 1000;

export default function CountdownView() {
  const { t, locale } = useI18n();
  const [durationMs, setDurationMs] = useState(DEFAULT_DURATION_MS);
  const [remainingMs, setRemainingMs] = useState(DEFAULT_DURATION_MS);
  const [status, setStatus] = useState<CountdownData['status']>('idle');
  const [endAt, setEndAt] = useState<Date | null>(null);
  const [hourCycle, setHourCycle] = useState<'h12' | 'h23'>('h23');
  const [isSaving, setIsSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!window.desktop) return;

    void window.desktop.store.get('settings').then(settings => {
      if (settings?.hourCycle) setHourCycle(settings.hourCycle);
    });

    void window.desktop.store.get('countdown').then(data => {
      if (!data || data.durationMs <= 0) return;
      setDurationMs(data.durationMs);
      setStatus(data.status);
      if (data.status === 'running' && data.endAt !== null) {
        const end = new Date(data.endAt);
        setEndAt(end);
        setRemainingMs(Math.max(0, end.getTime() - Date.now()));
      } else if (data.status === 'paused') {
        setRemainingMs(data.pausedRemainingMs || data.durationMs);
      } else if (data.status === 'completed') {
        setRemainingMs(0);
      } else {
        setRemainingMs(data.durationMs);
      }
    });

    return window.desktop.countdown.onTriggered(() => {
      setStatus('completed');
      setEndAt(null);
      setRemainingMs(0);
    });
  }, []);

  const triggerSchedule = async (
    nextStatus: CountdownData['status'],
    nextEndAt: Date | null,
    nextRemainingMs: number,
    nextDurationMs: number
  ) => {
    if (isSaving) return false;
    const state: CountdownData = {
      durationMs: nextDurationMs,
      endAt: nextEndAt?.getTime() ?? null,
      pausedRemainingMs: nextStatus === 'paused' ? nextRemainingMs : 0,
      status: nextStatus
    };

    setIsSaving(true);
    setErrorMsg('');
    try {
      if (window.desktop) {
        const result = nextStatus === 'running'
          ? await window.desktop.countdown.schedule(state)
          : await window.desktop.store.set('countdown', state);
        if (!result.ok) {
          setErrorMsg(`Failed to save: ${result.error || 'unknown error'}`);
          return false;
        }
        if (nextStatus !== 'running') await window.desktop.countdown.cancel();
      }

      setStatus(nextStatus);
      setEndAt(nextEndAt);
      setRemainingMs(nextRemainingMs);
      setDurationMs(nextDurationMs);
      return true;
    } catch (error) {
      console.error('Failed to update countdown', error);
      setErrorMsg('Failed to update countdown');
      return false;
    } finally {
      setIsSaving(false);
    }
  };

  useEffect(() => {
    if (status !== 'running' || !endAt) return;
    const timer = window.setInterval(() => {
      setRemainingMs(Math.max(0, endAt.getTime() - Date.now()));
    }, 200);
    return () => window.clearInterval(timer);
  }, [status, endAt]);

  const setPreset = (minutes: number) => {
    if (status === 'running' || isSaving) return;
    const milliseconds = minutes * 60 * 1000;
    void triggerSchedule('idle', null, milliseconds, milliseconds);
  };

  const start = () => {
    if (status === 'running' || isSaving) return;
    const actualRemaining = status === 'completed' || remainingMs === 0 ? durationMs : remainingMs;
    void triggerSchedule('running', new Date(Date.now() + actualRemaining), actualRemaining, durationMs);
  };

  const pause = () => {
    if (status !== 'running' || isSaving) return;
    void triggerSchedule('paused', null, remainingMs, durationMs);
  };

  const reset = () => {
    if (isSaving) return;
    void triggerSchedule('idle', null, durationMs, durationMs);
  };

  const formatDisplay = (milliseconds: number) => {
    const totalSeconds = Math.ceil(milliseconds / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  };

  const formatEndTime = (date: Date) => new Intl.DateTimeFormat(locale, {
    hour: '2-digit', minute: '2-digit', hourCycle
  }).format(date);

  const progress = durationMs > 0 ? Math.min(1, Math.max(0, (durationMs - remainingMs) / durationMs)) : 0;
  const strokeDasharray = 2 * Math.PI * 90;
  const strokeDashoffset = strokeDasharray * progress;

  return (
    <Page>
      <PageHeader title={t('countdown.title')} description={t('countdown.description')} />
      <PageBody className="countdown-layout">
        <div className="countdown-instrument">
          <div className="countdown-instrument-header">
            <div className={`countdown-presets${status === 'idle' || status === 'completed' ? '' : ' is-hidden'}`}>
              {PRESETS.map(minutes => (
                <Button
                  key={minutes}
                  disabled={isSaving}
                  variant={durationMs === minutes * 60 * 1000 ? 'primary' : 'secondary'}
                  size="sm"
                  onClick={() => setPreset(minutes)}
                >
                  {minutes}
                </Button>
              ))}
            </div>
            {errorMsg && <div className="countdown-error text-sm text-danger" role="alert">{errorMsg}</div>}
          </div>

          <div className={`countdown-orbit is-${status}`}>
            <svg className="countdown-progress" viewBox="0 0 220 220" aria-hidden="true">
              <circle cx="110" cy="110" r="90" className="countdown-progress-track" />
              <circle
                cx="110" cy="110" r="90" className="countdown-progress-value"
                strokeDasharray={strokeDasharray} strokeDashoffset={strokeDashoffset}
              />
            </svg>
            <div className="countdown-orbit-content" aria-live="polite">
              <span className="countdown-readout time-display">{formatDisplay(remainingMs)}</span>
              <span className={`countdown-caption${status === 'completed' ? ' is-completed' : ''}`}>
                {status === 'running' && endAt
                  ? `${t('countdown.endsAt')} ${formatEndTime(endAt)}`
                  : status === 'completed'
                    ? t('countdown.completed')
                    : '\u00A0'}
              </span>
            </div>
          </div>

          <div className="countdown-actions">
            {status === 'running' ? (
              <Button variant="secondary" onClick={pause} className="countdown-primary-action" disabled={isSaving}>
                <Pause size={16} /> {t('countdown.pause')}
              </Button>
            ) : (
              <Button variant="primary" onClick={start} className="countdown-primary-action" disabled={isSaving}>
                <Play size={16} /> {status === 'completed' ? t('countdown.restart') : t('countdown.start')}
              </Button>
            )}
            <Button variant="secondary" onClick={reset} disabled={isSaving || (status === 'idle' && remainingMs === durationMs)}>
              <Square size={16} /> {t('countdown.reset')}
            </Button>
          </div>
        </div>
      </PageBody>
    </Page>
  );
}
