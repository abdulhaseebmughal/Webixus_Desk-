import { useState } from 'react';
import { unlockDeskPasscode } from '../utils/remote';
import { MoonIcon, SunIcon } from './Icons';
import { WebixusLogo } from './WebixusLogo';

export function UnlockScreen({
  theme,
  onToggleTheme,
  onUnlocked,
}: {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  onUnlocked: () => void;
}) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setError('Enter passcode');
      return;
    }
    setSubmitting(true);
    setError('');
    const res = await unlockDeskPasscode(password);
    setSubmitting(false);
    if (!res.ok) {
      setError('Wrong passcode');
      return;
    }
    onUnlocked();
  };

  return (
    <div className="wd-shell">
      <header className="wd-topbar">
        <div className="wd-topbar-left">
          <div className="wd-logo-btn">
            <WebixusLogo className="wd-logo-svg" />
            <span className="wd-desk-tag">Desk</span>
          </div>
        </div>
        <div className="wd-topbar-right">
          <button type="button" className="wd-btn" onClick={onToggleTheme}>
            {theme === 'light' ? (
              <>
                <MoonIcon />
                <span>Dark</span>
              </>
            ) : (
              <>
                <SunIcon />
                <span>Light</span>
              </>
            )}
          </button>
        </div>
      </header>

      <main
        style={{
          flex: 1,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: 24,
        }}
      >
        <form
          className="wd-card wd-stack"
          style={{ width: '100%', maxWidth: 420, gap: 16 }}
          onSubmit={handleSubmit}
        >
          <h1 className="wd-h2">Webixus Desk</h1>
          <p className="wd-hint" style={{ margin: 0 }}>
            Enter your passcode to open your workspace
          </p>

          {error && <div className="wd-alert wd-alert-danger">{error}</div>}

          <div className="wd-field">
            <label htmlFor="desk-passcode" className="wd-label">
              Passcode
            </label>
            <input
              id="desk-passcode"
              type="password"
              className="wd-input"
              placeholder="Enter passcode"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              autoFocus
            />
          </div>

          <button
            type="submit"
            className="wd-btn wd-btn-primary wd-btn-lg"
            disabled={submitting}
          >
            {submitting ? 'Checking' : 'Unlock'}
          </button>
        </form>
      </main>
    </div>
  );
}
