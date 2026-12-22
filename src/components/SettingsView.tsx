import { useRef, useState } from 'react';
import type { AppState, ThemeMode } from '../types';
import { formatFullDayDate } from '../utils/date';
import { validateAndNormalizeState } from '../utils/storage';
import { MoonIcon, SunIcon } from './Icons';

export function SettingsView({
  state,
  todayYmd,
  notificationPermission,
  onSetTheme,
  onEnableNotifications,
  onToggleNotificationsEnabled,
  onSendTestNotification,
  onRequestRestoreBackup,
}: {
  state: AppState;
  todayYmd: string;
  notificationPermission: NotificationPermission | 'unsupported';
  onSetTheme: (theme: ThemeMode) => void;
  onEnableNotifications: () => void;
  onToggleNotificationsEnabled: (enabled: boolean) => void;
  onSendTestNotification: () => void;
  onRequestRestoreBackup: (restored: AppState) => void;
}) {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [backupMessage, setBackupMessage] = useState('');
  const [backupError, setBackupError] = useState('');

  const handleDownloadBackup = () => {
    setBackupError('');
    setBackupMessage('');
    const json = JSON.stringify(state, null, 2);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `webixus-desk-backup-${todayYmd}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    setBackupMessage('Backup file downloaded');
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setBackupError('');
    setBackupMessage('');
    try {
      const text = await file.text();
      const parsed: unknown = JSON.parse(text);
      const normalized = validateAndNormalizeState(parsed);
      if (!normalized) {
        setBackupError('This file is not a valid Webixus Desk backup');
        return;
      }
      onRequestRestoreBackup(normalized);
      setBackupMessage('Backup ready to restore');
    } catch {
      setBackupError('Could not read that backup file');
    }
  };

  return (
    <div>
      <header className="wd-page-head">
        <div>
          <h1 className="wd-h1">Settings</h1>
          <p className="wd-subtitle">Theme and reminders and backup options</p>
        </div>
      </header>

      <div className="wd-stack" style={{ gap: 20 }}>
        <section className="wd-card wd-stack" style={{ gap: 14 }}>
          <h2 className="wd-h2">Appearance</h2>
          <p className="wd-hint" style={{ margin: 0 }}>
            Your theme choice is saved automatically
          </p>
          <div className="wd-row">
            <button
              type="button"
              className={`wd-btn ${state.theme === 'light' ? 'wd-btn-accent' : ''}`}
              onClick={() => onSetTheme('light')}
            >
              <SunIcon />
              <span>Light mode</span>
            </button>
            <button
              type="button"
              className={`wd-btn ${state.theme === 'dark' ? 'wd-btn-accent' : ''}`}
              onClick={() => onSetTheme('dark')}
            >
              <MoonIcon />
              <span>Dark mode</span>
            </button>
          </div>
        </section>

        <section className="wd-card wd-stack" style={{ gap: 10 }}>
          <h2 className="wd-h2">Timezone</h2>
          <p style={{ margin: 0 }}>
            Every date and reminder uses Asia Karachi time
          </p>
          <p className="wd-hint" style={{ margin: 0 }}>
            Today in Karachi is {formatFullDayDate(todayYmd)}
          </p>
        </section>

        <section className="wd-card wd-stack" style={{ gap: 14 }}>
          <h2 className="wd-h2">Browser Notifications</h2>
          <p style={{ margin: 0 }}>
            Browser notifications only work while this app is open in a browser tab
          </p>

          {notificationPermission === 'unsupported' && (
            <div className="wd-alert">
              This browser does not support notifications
            </div>
          )}

          {notificationPermission === 'denied' && (
            <div className="wd-alert wd-alert-danger">
              Notifications are blocked in your browser settings
            </div>
          )}

          {notificationPermission === 'default' && (
            <div className="wd-row">
              <button
                type="button"
                className="wd-btn wd-btn-primary"
                onClick={onEnableNotifications}
              >
                Enable Notifications
              </button>
            </div>
          )}

          {notificationPermission === 'granted' && (
            <div className="wd-row">
              <button
                type="button"
                className={`wd-btn ${state.notificationsEnabled ? 'wd-btn-accent' : ''}`}
                onClick={() => onToggleNotificationsEnabled(!state.notificationsEnabled)}
              >
                {state.notificationsEnabled ? 'Notifications On' : 'Notifications Off'}
              </button>
              <button
                type="button"
                className="wd-btn"
                onClick={onSendTestNotification}
              >
                Send Test Notification
              </button>
            </div>
          )}
        </section>

        <section className="wd-card wd-stack" style={{ gap: 10 }}>
          <h2 className="wd-h2">Saving and Sync</h2>
          <p style={{ margin: 0 }}>
            Everything saves automatically in your browser storage so nothing disappears on refresh or when closing the app
          </p>
          <p className="wd-hint" style={{ margin: 0 }}>
            No private cloud database with login is connected right now so saved items stay on this device browser unless you transfer a backup file
          </p>
        </section>

        <section className="wd-card wd-stack" style={{ gap: 14 }}>
          <h2 className="wd-h2">Backup</h2>
          <p className="wd-hint" style={{ margin: 0 }}>
            Save a copy of all your followups and prompts and ideas and boards or restore from a file
          </p>

          {backupError && <div className="wd-alert wd-alert-danger">{backupError}</div>}
          {backupMessage && <div className="wd-alert wd-alert-accent">{backupMessage}</div>}

          <div className="wd-row">
            <button
              type="button"
              className="wd-btn wd-btn-primary"
              onClick={handleDownloadBackup}
            >
              Download Backup
            </button>
            <button
              type="button"
              className="wd-btn"
              onClick={() => fileInputRef.current?.click()}
            >
              Restore Backup
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              style={{ display: 'none' }}
              onChange={handleFileChange}
            />
          </div>
        </section>
      </div>
    </div>
  );
}
