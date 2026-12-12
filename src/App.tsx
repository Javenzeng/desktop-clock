import { useEffect, useState } from 'react';
import {
  Bell,
  Ellipsis,
  Globe,
  PanelLeftClose,
  PanelLeftOpen,
  Clock3,
  Settings as SettingsIcon,
  Timer,
} from 'lucide-react';
import AlarmView from './components/AlarmView';
import CountdownView from './components/CountdownView';
import DockWindow from './components/DockWindow';
import SettingsView from './components/SettingsView';
import WorldClockView from './components/WorldClockView';
import { BrandIcon } from './components/ui/BrandIcon';
import type { AppTab } from './electron';
import { bindAppearance } from './appearance';
import { setLocale, useI18n } from './i18n';

function MainApp() {
  const [activeTab, setActiveTab] = useState<AppTab>(() => {
    const tab = new URLSearchParams(window.location.search).get('tab');
    return tab === 'alarm' || tab === 'countdown' || tab === 'settings' ? tab : 'world';
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [isSidebarSaving, setIsSidebarSaving] = useState(false);
  const { t } = useI18n();

  useEffect(() => {
    document.documentElement.dataset.window = 'main';
    if (!window.desktop) return;

    const applySettings = async () => {
      const settings = await window.desktop.store.get('settings');
      if (!settings) return;
      setLocale(settings.locale);
      setSidebarCollapsed(settings.sidebarCollapsed);
    };

    void applySettings();

    const unsubscribeOpenTab = window.desktop.app.onOpenTab(tab => setActiveTab(tab));
    const unsubscribeStore = window.desktop.store.onChanged(key => {
      if (key === 'settings') void applySettings();
    });
    const unsubscribeAlarm = window.desktop.alarms.onTriggered(alarm => {
      try {
        const audioContext = new AudioContext();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        oscillator.type = 'sine';
        oscillator.frequency.setValueAtTime(880, audioContext.currentTime);
        gainNode.gain.setValueAtTime(0.1, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.001, audioContext.currentTime + 1);
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        oscillator.addEventListener('ended', () => void audioContext.close(), { once: true });
        oscillator.start();
        oscillator.stop(audioContext.currentTime + 1);
      } catch (error) {
        console.error(`Failed to play alarm sound for ${alarm.id}`, error);
      }
    });
    return () => {
      unsubscribeOpenTab();
      unsubscribeStore();
      unsubscribeAlarm();
    };
  }, []);

  const handleSidebarToggle = async () => {
    if (!window.desktop || isSidebarSaving) return;
    const previous = sidebarCollapsed;
    const next = !previous;
    setSidebarCollapsed(next);
    setIsSidebarSaving(true);
    try {
      const result = await window.desktop.store.patch('settings', { sidebarCollapsed: next });
      if (!result.ok) setSidebarCollapsed(previous);
    } catch (error) {
      console.error('Failed to persist sidebar state', error);
      setSidebarCollapsed(previous);
    } finally {
      setIsSidebarSaving(false);
    }
  };

  return (
    <div className="app-container main-app-shell">
      <div className="main-window-frame">
        <header className="title-bar drag">
          <div className="title-bar-left">
            <BrandIcon className="brand-mark-title" />
            <span className="app-title">{t('app.title')}</span>
          </div>
          <div className="title-bar-actions no-drag">
            <button
              type="button"
              className="title-action-button title-dock-button"
              onClick={() => void window.desktop.window.enterDock()}
              aria-label={t('app.dock')}
              title={t('app.dock')}
            >
              <Clock3 size={16} /><span>{t('app.dock')}</span>
            </button>
            <button
              type="button"
              className="title-action-button"
              onClick={() => void window.desktop.menu.showAppMenu()}
              aria-label={t('app.menu')}
              title={t('app.menu')}
            >
              <Ellipsis size={19} />
            </button>
          </div>
        </header>

        <div className="app-workspace">
          <nav className={`sidebar no-drag${sidebarCollapsed ? ' collapsed' : ''}`}>
            <button type="button" className={`nav-item ${activeTab === 'world' ? 'active' : ''}`} aria-current={activeTab === 'world' ? 'page' : undefined} onClick={() => setActiveTab('world')} aria-label={t('nav.world')} title={t('nav.world')}>
              <Globe size={20} /> <span className="nav-label">{t('nav.world')}</span>
            </button>
            <button type="button" className={`nav-item ${activeTab === 'countdown' ? 'active' : ''}`} aria-current={activeTab === 'countdown' ? 'page' : undefined} onClick={() => setActiveTab('countdown')} aria-label={t('nav.countdown')} title={t('nav.countdown')}>
              <Timer size={20} /> <span className="nav-label">{t('nav.countdown')}</span>
            </button>
            <button type="button" className={`nav-item ${activeTab === 'alarm' ? 'active' : ''}`} aria-current={activeTab === 'alarm' ? 'page' : undefined} onClick={() => setActiveTab('alarm')} aria-label={t('nav.alarm')} title={t('nav.alarm')}>
              <Bell size={20} /> <span className="nav-label">{t('nav.alarm')}</span>
            </button>
            <button type="button" className={`nav-item ${activeTab === 'settings' ? 'active' : ''}`} aria-current={activeTab === 'settings' ? 'page' : undefined} onClick={() => setActiveTab('settings')} aria-label={t('nav.settings')} title={t('nav.settings')}>
              <SettingsIcon size={20} /> <span className="nav-label">{t('nav.settings')}</span>
            </button>
            <div className="sidebar-footer">
              <button
                type="button"
                className="sidebar-toggle"
                onClick={() => void handleSidebarToggle()}
                disabled={isSidebarSaving}
                aria-label={sidebarCollapsed ? t('nav.expandSidebar') : t('nav.collapseSidebar')}
                title={sidebarCollapsed ? t('nav.expandSidebar') : t('nav.collapseSidebar')}
              >
                {sidebarCollapsed ? <PanelLeftOpen size={18} /> : <PanelLeftClose size={18} />}
              </button>
            </div>
          </nav>

          <main className="content-area no-drag">
            {activeTab === 'world' && <WorldClockView />}
            {activeTab === 'countdown' && <CountdownView />}
            {activeTab === 'alarm' && <AlarmView />}
            {activeTab === 'settings' && <SettingsView />}
          </main>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  useEffect(() => {
    let cleanupAppearance: () => void = () => {};
    let boundTheme: string | undefined;
    const applyTheme = async () => {
      const settings = await window.desktop.store.get('settings');
      const theme = settings?.theme || 'system';
      if (boundTheme === theme) return;
      boundTheme = theme;
      cleanupAppearance();
      cleanupAppearance = bindAppearance(
        theme,
        resolvedTheme => window.desktop.window.setTheme(resolvedTheme),
      );
    };
    void applyTheme();
    const unsubscribe = window.desktop.store.onChanged(key => {
      if (key === 'settings') void applyTheme();
    });
    return () => {
      unsubscribe();
      cleanupAppearance();
    };
  }, []);

  const kind = new URLSearchParams(window.location.search).get('window');
  return kind === 'dock' ? <DockWindow /> : <MainApp />;
}
