import { useEffect, useRef, useState } from 'react';
import dialSizes from '../../electron/services/dial-sizes.json';
import { MessageSquare, MonitorSmartphone } from 'lucide-react';
import { Page, PageBody, PageHeader } from './ui/Page';
import { Switch } from './ui/Switch';
import { BrandIcon } from './ui/BrandIcon';
import type { AppSettings } from '../electron';
import { useI18n } from '../i18n';

type PendingSetting = keyof Pick<
  AppSettings,
  | 'autoHideDock'
  | 'alwaysOnTop'
  | 'notificationsEnabled'
  | 'locale'
  | 'hourCycle'
  | 'theme'
  | 'windowOpacity'
  | 'dockSide'
  | 'startupMode'
> | null;

export default function SettingsView() {
  const { t, locale, changeLocale } = useI18n();
  const [autoHideDock, setAutoHideDock] = useState(true);
  const [alwaysOnTop, setAlwaysOnTop] = useState(true);
  const [notifications, setNotifications] = useState(true);
  const [hourCycle, setHourCycle] = useState<'h12' | 'h23'>('h23');
  const [theme, setTheme] = useState<AppSettings['theme']>('system');
  const [windowOpacity, setWindowOpacity] = useState(1);
  const [dialSize, setDialSize] = useState<AppSettings['dialSize']>('standard');
  const [dockSide, setDockSide] = useState<AppSettings['dockSide']>('right');
  const [loginStartup, setLoginStartup] = useState<boolean | null>(null);
  const [loginPending, setLoginPending] = useState(false);
  const [loginError, setLoginError] = useState(false);
  const [startupMode, setStartupMode] = useState<AppSettings['startupMode']>('full');
  const [appVersion, setAppVersion] = useState('…');
  const [pendingSetting, setPendingSetting] = useState<PendingSetting>(null);
  const [errorMsg, setErrorMsg] = useState('');
  const pendingSettingRef = useRef<PendingSetting>(null);
  const committedOpacityRef = useRef(1);

  useEffect(() => {
    void window.desktop.app.getLoginStartup().then(setLoginStartup).catch(() => setLoginError(true));
    void window.desktop.app.getVersion().then(setAppVersion);
    void window.desktop.store.get('settings').then(settings => {
      if (!settings) return;
      setAlwaysOnTop(settings.alwaysOnTop);
      setNotifications(settings.notificationsEnabled);
      setHourCycle(settings.hourCycle);
      setTheme(settings.theme);
      setWindowOpacity(settings.windowOpacity);
      committedOpacityRef.current = settings.windowOpacity;
      setDialSize(settings.dialSize);
      setDockSide(settings.dockSide);
      setAutoHideDock(settings.autoHideDock);
      setStartupMode(settings.startupMode);
    });
    const unsubscribe = window.desktop.store.onChanged(key => {
      if (key === 'settings') void window.desktop.store.get('settings').then(settings => {
        if (settings) {
          setDialSize(settings.dialSize);
          setAutoHideDock(settings.autoHideDock);
        }
      });
    });
    return () => {
      unsubscribe();
      window.desktop.dock.endSizePreview();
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

  const handleLanguage = async (nextLocale: AppSettings['locale']) => {
    if (locale === nextLocale) return;
    const previous = locale;
    changeLocale(nextLocale);
    if (!await updateSetting('locale', nextLocale)) changeLocale(previous);
  };

  const handleHourCycle = async (nextCycle: AppSettings['hourCycle']) => {
    if (hourCycle === nextCycle) return;
    const previous = hourCycle;
    setHourCycle(nextCycle);
    if (!await updateSetting('hourCycle', nextCycle)) setHourCycle(previous);
  };

  const handleTheme = async (nextTheme: AppSettings['theme']) => {
    if (nextTheme === theme) return;
    const previous = theme;
    setTheme(nextTheme);
    if (!await updateSetting('theme', nextTheme)) setTheme(previous);
  };

  const handleDialSize = async (size: AppSettings['dialSize']) => {
    const result = await window.desktop.dock.chooseSize(size);
    setErrorMsg(result.ok ? '' : t('settings.updateFailed'));
    if (result.ok) setDialSize(size);
  };

  const handleDockSide = async (side: AppSettings['dockSide']) => {
    if (side === dockSide) return;
    const previous = dockSide;
    setDockSide(side);
    if (!await updateSettings('dockSide', { dockSide: side, dockPlacement: null })) setDockSide(previous);
  };

  const changeLoginStartup = async (enabled: boolean) => {
    setLoginPending(true);
    setLoginError(false);
    try {
      const actual = await window.desktop.app.setLoginStartup(enabled);
      if (actual !== null) setLoginStartup(actual);
      if (actual !== enabled) setLoginError(true);
    } catch {
      setLoginError(true);
    } finally {
      setLoginPending(false);
    }
  };

  const handleStartupMode = async (mode: AppSettings['startupMode']) => {
    if (mode === startupMode) return;
    const previous = startupMode;
    setStartupMode(mode);
    if (!await updateSetting('startupMode', mode)) setStartupMode(previous);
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

  const handleOpenProjectHome = async () => {
    const result = await window.desktop.app.openProjectHome();
    if (!result.ok) setErrorMsg(t('settings.linkFailed'));
  };

  const handleOpenFeedback = async () => {
    const result = await window.desktop.app.openFeedback();
    if (!result.ok) setErrorMsg(t('settings.linkFailed'));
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
                <Switch aria-label={t('settings.alwaysOnTop')} checked={alwaysOnTop} onCheckedChange={checked => void handleTopToggle(checked)} disabled={disabled} />
              </div>

              <div className="setting-row">
                <div className="setting-copy">
                  <span className="font-medium text-base">{t('settings.notifications')}</span>
                  <span className="text-sm text-muted">{t('settings.notificationsDesc')}</span>
                </div>
                <Switch aria-label={t('settings.notifications')} checked={notifications} onCheckedChange={checked => void handleNotifToggle(checked)} disabled={disabled} />
              </div>

              <div className="setting-row">
                <div className="setting-copy">
                  <span className="font-medium text-base">{t('settings.hourCycle')}</span>
                </div>
                <div className="segmented-control settings-inline-choice" role="group" aria-label={t('settings.hourCycle')}>
                  <button type="button" aria-pressed={hourCycle === 'h23'} className={hourCycle === 'h23' ? 'active' : ''} onClick={() => void handleHourCycle('h23')} disabled={disabled}>{t('settings.hours24')}</button>
                  <button type="button" aria-pressed={hourCycle === 'h12'} className={hourCycle === 'h12' ? 'active' : ''} onClick={() => void handleHourCycle('h12')} disabled={disabled}>{t('settings.hours12')}</button>
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-copy">
                  <span className="font-medium text-base">{t('settings.language')}</span>
                </div>
                <div className="segmented-control settings-inline-choice" role="group" aria-label={t('settings.language')}>
                  <button type="button" aria-pressed={locale === 'zh-CN'} className={locale === 'zh-CN' ? 'active' : ''} onClick={() => void handleLanguage('zh-CN')} disabled={disabled}>中文</button>
                  <button type="button" aria-pressed={locale === 'en-US'} className={locale === 'en-US' ? 'active' : ''} onClick={() => void handleLanguage('en-US')} disabled={disabled}>English</button>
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
                  <button type="button" aria-pressed={theme === 'system'} className={theme === 'system' ? 'active' : ''} onClick={() => void handleTheme('system')} disabled={disabled}>{t('settings.themeSystem')}</button>
                  <button type="button" aria-pressed={theme === 'light'} className={theme === 'light' ? 'active' : ''} onClick={() => void handleTheme('light')} disabled={disabled}>{t('settings.themeLight')}</button>
                  <button type="button" aria-pressed={theme === 'dark'} className={theme === 'dark' ? 'active' : ''} onClick={() => void handleTheme('dark')} disabled={disabled}>{t('settings.themeDark')}</button>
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
            </div>
          </section>

          <section className="settings-section">
            <h2 className="settings-section-title">{t('settings.dock')}</h2>
            <div className="settings-card">
              <div className="setting-row setting-row-stack">
                <div className="setting-copy">
                  <span className="font-medium text-base">{t('settings.dialSize')}</span>
                  <span className="text-sm text-muted">{t('settings.sizePreviewHint')}</span>
                </div>
                <div className="segmented-control segmented-control-three" role="group" aria-label={t('settings.dialSize')}>
                  {(['small', 'standard', 'large'] as const).map(size => (
                    <button key={size} type="button" aria-pressed={size === dialSize} className={size === dialSize ? 'active' : ''}
                      onClick={() => void handleDialSize(size)} disabled={disabled}>{t(`settings.${size}`)} <small>{dialSizes[size]}</small></button>
                  ))}
                </div>
              </div>

              <div className="setting-row setting-row-stack">
                <div className="setting-copy setting-copy-wide">
                  <span className="font-medium text-base">{t('settings.dockSide')}</span>
                  <span className="text-sm text-muted">{t('settings.dockSideDesc')}</span>
                </div>
                <div className="segmented-control" role="group" aria-label={t('settings.dockSide')}>
                  <button type="button" aria-pressed={dockSide === 'left'} className={dockSide === 'left' ? 'active' : ''} onClick={() => void handleDockSide('left')} disabled={disabled}>{t('settings.left')}</button>
                  <button type="button" aria-pressed={dockSide === 'right'} className={dockSide === 'right' ? 'active' : ''} onClick={() => void handleDockSide('right')} disabled={disabled}>{t('settings.right')}</button>
                </div>
              </div>

              <div className="setting-row">
                <div className="setting-copy">
                  <span className="font-medium text-base">{t('settings.autoHideDock')}</span>
                  <span className="text-sm text-muted">{t('settings.autoHideDockDesc')}</span>
                </div>
                <Switch aria-label={t('settings.autoHideDock')} checked={autoHideDock} disabled={disabled}
                  onCheckedChange={checked => void updateSetting('autoHideDock', checked)} />
              </div>

              {loginStartup !== null && (
                <div className="setting-row">
                  <div className="setting-copy">
                    <span className="font-medium text-base">{t('settings.loginStartup')}</span>
                    {loginError && <span className="text-sm text-danger" role="alert">{t('settings.updateFailed')}</span>}
                  </div>
                  <Switch checked={loginStartup} disabled={loginPending}
                    aria-label={t('settings.loginStartup')} onCheckedChange={value => void changeLoginStartup(value)} />
                </div>
              )}

              <div className="setting-row setting-row-stack">
                <div className="setting-copy setting-copy-wide">
                  <span className="font-medium text-base">{t('settings.startupMode')}</span>
                  <span className="text-sm text-muted">{t('settings.startupModeDesc')}</span>
                </div>
                <div className="segmented-control segmented-control-three" role="group" aria-label={t('settings.startupMode')}>
                  <button type="button" aria-pressed={startupMode === 'full'} className={startupMode === 'full' ? 'active' : ''} onClick={() => void handleStartupMode('full')} disabled={disabled}>{t('settings.startFull')}</button>
                  <button type="button" aria-pressed={startupMode === 'last'} className={startupMode === 'last' ? 'active' : ''} onClick={() => void handleStartupMode('last')} disabled={disabled}>{t('settings.startLast')}</button>
                  <button type="button" aria-pressed={startupMode === 'dock'} className={startupMode === 'dock' ? 'active' : ''} onClick={() => void handleStartupMode('dock')} disabled={disabled}>{t('settings.startDock')}</button>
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
                <BrandIcon className="about-product-mark" />
                <div className="setting-copy about-product-copy">
                  <span className="font-medium text-base">WhenDeck</span>
                  <span className="text-sm text-muted">Now. Next. Remaining.</span>
                  <span className="text-sm text-muted">{t('settings.openSource')} · MIT License · {t('settings.version')}: {appVersion}</span>
                </div>
              </div>
              <div className="about-contact-row">
                <button type="button" className="about-link-button" onClick={() => void handleOpenProjectHome()}>
                  <BrandIcon className="about-link-mark" />
                  <span>
                    <strong>{t('settings.projectHome')}</strong>
                    <small>{t('settings.projectHomeDesc')}</small>
                  </span>
                </button>
                <button type="button" className="about-link-button" onClick={() => void handleOpenFeedback()}>
                  <MessageSquare size={18} />
                  <span>
                    <strong>{t('settings.feedback')}</strong>
                    <small>{t('settings.feedbackDesc')}</small>
                  </span>
                </button>
              </div>
            </div>
          </section>

        </div>
      </PageBody>
    </Page>
  );
}
