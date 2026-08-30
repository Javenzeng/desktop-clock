import { useEffect, useRef, useState } from 'react';
import { Check, Copy, Mail, MonitorSmartphone } from 'lucide-react';
import { Page, PageBody, PageHeader } from './ui/Page';
import { Switch } from './ui/Switch';
import type { AppSettings } from '../electron';
import { useI18n } from '../i18n';

type PendingSetting = keyof Pick<
  AppSettings,
  | 'alwaysOnTop'
  | 'notificationsEnabled'
  | 'locale'
  | 'hourCycle'
  | 'theme'
  | 'windowOpacity'
  | 'dockSide'
  | 'startupMode'
  | 'reduceMotion'
> | null;

export default function SettingsView() {
  const { t, locale, changeLocale } = useI18n();
  const [alwaysOnTop, setAlwaysOnTop] = useState(true);
  const [notifications, setNotifications] = useState(true);
  const [hourCycle, setHourCycle] = useState<'h12' | 'h23'>('h23');
  const [theme, setTheme] = useState<AppSettings['theme']>('system');
  const [windowOpacity, setWindowOpacity] = useState(1);
  const [dockSide, setDockSide] = useState<AppSettings['dockSide']>('right');
  const [startupMode, setStartupMode] = useState<AppSettings['startupMode']>('full');
  const [reduceMotion, setReduceMotion] = useState(false);
  const [appVersion, setAppVersion] = useState('…');
  const [emailCopied, setEmailCopied] = useState(false);
  const [pendingSetting, setPendingSetting] = useState<PendingSetting>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const pendingSettingRef = useRef<PendingSetting>(null);
  const committedOpacityRef = useRef(1);
  const copiedTimerRef = useRef<number | null>(null);

  useEffect(() => {
    void window.desktop.app.getVersion().then(setAppVersion);
    void window.desktop.store.get('settings').then(settings => {
      if (!settings) return;
      setAlwaysOnTop(settings.alwaysOnTop);
      setNotifications(settings.notificationsEnabled);
      setHourCycle(settings.hourCycle);
      setTheme(settings.theme);
      setWindowOpacity(settings.windowOpacity);
      committedOpacityRef.current = settings.windowOpacity;
      setDockSide(settings.dockSide);
      setStartupMode(settings.startupMode);
      setReduceMotion(settings.reduceMotion);
    });
    return () => {
      if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    };
  }, []);

  const updateSettings = async (pendingKey: Exclude<PendingSetting, null>, patch: Partial<AppSettings>) => {
    if (pendingSettingRef.current) return false;
    pendingSettingRef.current = pendingKey;
    setPendingSetting(pendingKey);
    setErrorMsg('');
    try {
      const result = await window.desktop.store.patch('settings', patch);
      if (!result.ok) setErrorMsg(t('settings.updateFailed'));
      return result.ok;
    } catch (error) {
      console.error(`Failed to update ${pendingKey}`, error);
      setErrorMsg(t('settings.updateFailed'));
      return false;
    } finally {
      pendingSettingRef.current = null;
      setPendingSetting(null);
    }
  };

  const updateSetting = async <K extends Exclude<PendingSetting, null>>(key: K, value: AppSettings[K]) => (
    updateSettings(key, { [key]: value } as Pick<AppSettings, K>)
  );

  const handleTopToggle = async (checked: boolean) => {
    const previous = alwaysOnTop;
    setAlwaysOnTop(checked);
    if (!await updateSetting('alwaysOnTop', checked)) setAlwaysOnTop(previous);
  };

  const handleNotifToggle = async (checked: boolean) => {
    const previous = notifications;
    setNotifications(checked);
    if (!await updateSetting('notificationsEnabled', checked)) setNotifications(previous);
  };

  const handleLangToggle = async (checked: boolean) => {
    const previous = locale;
    const nextLocale = checked ? 'en-US' : 'zh-CN';
    changeLocale(nextLocale);
    if (!await updateSetting('locale', nextLocale)) changeLocale(previous);
  };

  const handleHourCycleToggle = async (checked: boolean) => {
    const previous = hourCycle;
    const nextCycle = checked ? 'h12' : 'h23';
    setHourCycle(nextCycle);
    if (!await updateSetting('hourCycle', nextCycle)) setHourCycle(previous);
  };

  const handleTheme = async (nextTheme: AppSettings['theme']) => {
    if (nextTheme === theme) return;
    const previous = theme;
    setTheme(nextTheme);
    if (!await updateSetting('theme', nextTheme)) setTheme(previous);
  };

  const handleDockSide = async (side: AppSettings['dockSide']) => {
    if (side === dockSide) return;
    const previous = dockSide;
    setDockSide(side);
    if (!await updateSettings('dockSide', { dockSide: side, dockPlacement: null })) setDockSide(previous);
  };

  const handleStartupMode = async (mode: AppSettings['startupMode']) => {
    if (mode === startupMode) return;
    const previous = startupMode;
    setStartupMode(mode);
    if (!await updateSetting('startupMode', mode)) setStartupMode(previous);
  };

  const handleReduceMotion = async (checked: boolean) => {
    const previous = reduceMotion;
    setReduceMotion(checked);
    document.documentElement.classList.toggle('reduce-motion', checked);
    if (!await updateSetting('reduceMotion', checked)) {
      setReduceMotion(previous);
      document.documentElement.classList.toggle('reduce-motion', previous);
    }
  };

  const previewOpacity = (value: number) => {
    const normalized = Math.min(1, Math.max(0.6, value));
    setWindowOpacity(normalized);
    void window.desktop.window.setOpacity(normalized);
  };

  const commitOpacity = async () => {
    if (pendingSettingRef.current) return;
    const previous = committedOpacityRef.current;
    if (Math.abs(previous - windowOpacity) < 0.001) return;
    if (await updateSetting('windowOpacity', windowOpacity)) {
      committedOpacityRef.current = windowOpacity;
    } else {
      setWindowOpacity(previous);
      void window.desktop.window.setOpacity(previous);
    }
  };

  const handleContactDeveloper = async () => {
    const result = await window.desktop.app.contactDeveloper();
    if (!result.ok) setErrorMsg(t('settings.contactFailed'));
  };

  const handleCopyEmail = async () => {
    const result = await window.desktop.app.copyDeveloperEmail();
    if (!result.ok) {
      setErrorMsg(t('settings.copyFailed'));
      return;
    }
    setEmailCopied(true);
    if (copiedTimerRef.current !== null) window.clearTimeout(copiedTimerRef.current);
    copiedTimerRef.current = window.setTimeout(() => {
      copiedTimerRef.current = null;
      setEmailCopied(false);
    }, 1800);
  };

  const disabled = pendingSetting !== null;
  const opacityPercent = Math.round(windowOpacity * 100);

  return (
    <Page>
      <PageHeader title={t('settings.title')} description={t('settings.description')} />
      <PageBody>
        <div className="settings-layout">
          <section className="settings-section">
            <h2 className="settings-section-title">{t('settings.general')}</h2>
            {errorMsg && <div className="text-sm text-danger" role="alert">{errorMsg}</div>}

            <div className="settings-card">
              <div className="setting-row">
                <div className="setting-copy">
                  <span className="font-medium text-base">{t('settings.alwaysOnTop')}</span>
                  <span className="text-sm text-muted">{t('settings.alwaysOnTopDesc')}</span>
                </div>
                <Switch checked={alwaysOnTop} onCheckedChange={checked => void handleTopToggle(checked)} disabled={disabled} />
              </div>

              <div className="setting-row">
                <div className="setting-copy">
                  <span className="font-medium text-base">{t('settings.notifications')}</span>
                  <span className="text-sm text-muted">{t('settings.notificationsDesc')}</span>
                </div>
                <Switch checked={notifications} onCheckedChange={checked => void handleNotifToggle(checked)} disabled={disabled} />
              </div>

              <div className="setting-row">
                <div className="setting-copy">
                  <span className="font-medium text-base">{t('settings.hourCycle')}</span>
                  <span className="text-sm text-muted">{t('settings.hourCycleDesc')}</span>
                </div>
                <div className="setting-switch-labels">
                  <span className={`text-sm ${hourCycle === 'h23' ? 'font-bold' : 'text-muted'}`}>24h</span>
                  <Switch checked={hourCycle === 'h12'} onCheckedChange={checked => void handleHourCycleToggle(checked)} disabled={disabled} />
                  <span className={`text-sm ${hourCycle === 'h12' ? 'font-bold' : 'text-muted'}`}>12h</span>
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-copy">
                  <span className="font-medium text-base">{t('settings.language')}</span>
                  <span className="text-sm text-muted">{t('settings.languageDesc')}</span>
                </div>
                <div className="setting-switch-labels">
                  <span className={`text-sm ${locale === 'zh-CN' ? 'font-bold' : 'text-muted'}`}>中文</span>
                  <Switch checked={locale === 'en-US'} onCheckedChange={checked => void handleLangToggle(checked)} disabled={disabled} />
                  <span className={`text-sm ${locale === 'en-US' ? 'font-bold' : 'text-muted'}`}>EN</span>
                </div>
              </div>
            </div>
          </section>

          <section className="settings-section">
            <h2 className="settings-section-title">{t('settings.window')}</h2>
            <div className="settings-card">
              <div className="setting-row setting-row-stack">
                <div className="setting-copy setting-copy-wide">
                  <span className="font-medium text-base">{t('settings.theme')}</span>
                  <span className="text-sm text-muted">{t('settings.themeDesc')}</span>
                </div>
                <div className="segmented-control segmented-control-three" role="group" aria-label={t('settings.theme')}>
                  <button type="button" className={theme === 'system' ? 'active' : ''} onClick={() => void handleTheme('system')} disabled={disabled}>{t('settings.themeSystem')}</button>
                  <button type="button" className={theme === 'light' ? 'active' : ''} onClick={() => void handleTheme('light')} disabled={disabled}>{t('settings.themeLight')}</button>
                  <button type="button" className={theme === 'dark' ? 'active' : ''} onClick={() => void handleTheme('dark')} disabled={disabled}>{t('settings.themeDark')}</button>
                </div>
              </div>

              <div className="setting-row setting-row-stack">
                <div className="setting-copy setting-copy-wide">
                  <span className="font-medium text-base">{t('settings.opacity')}</span>
                  <span className="text-sm text-muted">{t('settings.opacityDesc')}</span>
                </div>
                <div className="opacity-control">
                  <input
                    type="range"
                    className="opacity-slider"
                    min="60"
                    max="100"
                    step="1"
                    value={opacityPercent}
                    disabled={disabled}
                    aria-label={t('settings.opacity')}
                    onChange={event => previewOpacity(Number(event.target.value) / 100)}
                    onPointerUp={() => void commitOpacity()}
                    onKeyUp={() => void commitOpacity()}
                    onBlur={() => void commitOpacity()}
                  />
                  <output className="opacity-value">{opacityPercent}%</output>
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-copy">
                  <span className="font-medium text-base">{t('settings.reduceMotion')}</span>
                  <span className="text-sm text-muted">{t('settings.reduceMotionDesc')}</span>
                </div>
                <Switch checked={reduceMotion} onCheckedChange={checked => void handleReduceMotion(checked)} disabled={disabled} />
              </div>
            </div>
          </section>

          <section className="settings-section">
            <h2 className="settings-section-title">{t('settings.dock')}</h2>
            <div className="settings-card">
              <div className="setting-row setting-row-stack">
                <div className="setting-copy setting-copy-wide">
                  <span className="font-medium text-base">{t('settings.dockSide')}</span>
                  <span className="text-sm text-muted">{t('settings.dockSideDesc')}</span>
                </div>
                <div className="segmented-control" role="group" aria-label={t('settings.dockSide')}>
                  <button type="button" className={dockSide === 'left' ? 'active' : ''} onClick={() => void handleDockSide('left')} disabled={disabled}>{t('settings.left')}</button>
                  <button type="button" className={dockSide === 'right' ? 'active' : ''} onClick={() => void handleDockSide('right')} disabled={disabled}>{t('settings.right')}</button>
                </div>
              </div>

              <div className="setting-row setting-row-stack">
                <div className="setting-copy setting-copy-wide">
                  <span className="font-medium text-base">{t('settings.startupMode')}</span>
                  <span className="text-sm text-muted">{t('settings.startupModeDesc')}</span>
                </div>
                <div className="segmented-control segmented-control-three" role="group" aria-label={t('settings.startupMode')}>
                  <button type="button" className={startupMode === 'full' ? 'active' : ''} onClick={() => void handleStartupMode('full')} disabled={disabled}>{t('settings.startFull')}</button>
                  <button type="button" className={startupMode === 'last' ? 'active' : ''} onClick={() => void handleStartupMode('last')} disabled={disabled}>{t('settings.startLast')}</button>
                  <button type="button" className={startupMode === 'dock' ? 'active' : ''} onClick={() => void handleStartupMode('dock')} disabled={disabled}>{t('settings.startDock')}</button>
                </div>
              </div>

              <div className="setting-hint">
                <MonitorSmartphone size={17} />
                <span>{t('settings.dockHint')}</span>
              </div>
            </div>
          </section>

          <section className="settings-section">
            <h2 className="settings-section-title">{t('settings.about')}</h2>
            <div className="settings-card about-card">
              <div className="about-product-row">
                <div className="about-product-mark">J</div>
                <div className="setting-copy">
                  <span className="font-medium text-base">Desktop Clock</span>
                  <span className="text-sm text-muted">{t('settings.developer')}: J · {t('settings.version')}: {appVersion}</span>
                </div>
              </div>
              <div className="about-contact-row">
                <button type="button" className="about-email-button" onClick={() => void handleContactDeveloper()}>
                  <Mail size={17} />
                  <span>
                    <small>{t('settings.contactDeveloper')}</small>
                    <strong>157156817@qq.com</strong>
                  </span>
                </button>
                <button type="button" className="about-copy-button" onClick={() => void handleCopyEmail()} aria-label={t('settings.copyEmail')} title={t('settings.copyEmail')}>
                  {emailCopied ? <Check size={17} /> : <Copy size={17} />}
                  <span>{emailCopied ? t('settings.copied') : t('settings.copy')}</span>
                </button>
              </div>
            </div>
          </section>

        </div>
      </PageBody>
    </Page>
  );
}
