import type { AppState } from '../types';
import { validateAndNormalizeState } from './storage';

export type RemoteLoadResult =
  | { status: 'unconfigured' }
  | { status: 'locked' }
  | { status: 'connected'; state: AppState; database: string; authRequired?: boolean }
  | { status: 'error'; error: string };

export type RemoteSaveResult =
  | { status: 'unconfigured' }
  | { status: 'locked' }
  | { status: 'saved'; updatedAt: string; database: string }
  | { status: 'error'; error: string };

function canCallApi(): boolean {
  if (typeof window === 'undefined' || typeof fetch !== 'function') return false;
  return window.location.protocol === 'http:' || window.location.protocol === 'https:';
}

export async function fetchRemoteDeskState(): Promise<RemoteLoadResult> {
  if (!canCallApi()) return { status: 'unconfigured' };

  try {
    const res = await fetch('/api/desk', {
      method: 'GET',
      credentials: 'same-origin',
      headers: { Accept: 'application/json' },
    });

    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;

    if (res.status === 401 && data?.locked) {
      return { status: 'locked' };
    }

    if (!res.ok) {
      return {
        status: 'error',
        error: typeof data?.error === 'string' ? data.error : 'Could not load MongoDB',
      };
    }

    if (!data || data.configured === false) {
      return { status: 'unconfigured' };
    }

    const normalized = validateAndNormalizeState(data.state);
    if (!normalized) {
      return { status: 'error', error: 'Invalid database response' };
    }

    return {
      status: 'connected',
      state: normalized,
      database: typeof data.database === 'string' ? data.database : 'webixus_desk',
    };
  } catch {
    return { status: 'unconfigured' };
  }
}

export async function saveRemoteDeskState(state: AppState): Promise<RemoteSaveResult> {
  if (!canCallApi()) return { status: 'unconfigured' };

  try {
    const res = await fetch('/api/desk', {
      method: 'PUT',
      credentials: 'same-origin',
      headers: {
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify({ state }),
    });

    const data = (await res.json().catch(() => null)) as Record<string, unknown> | null;

    if (res.status === 401 && data?.locked) {
      return { status: 'locked' };
    }

    if (!res.ok) {
      return {
        status: 'error',
        error: typeof data?.error === 'string' ? data.error : 'Could not save to MongoDB',
      };
    }

    if (!data || data.configured === false) {
      return { status: 'unconfigured' };
    }

    return {
      status: 'saved',
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : new Date().toISOString(),
      database: typeof data.database === 'string' ? data.database : 'webixus_desk',
    };
  } catch {
    return { status: 'error', error: 'Network error while saving to MongoDB' };
  }
}

export async function fetchAuthStatus(): Promise<{
  authRequired: boolean;
  authenticated: boolean;
}> {
  if (!canCallApi()) return { authRequired: false, authenticated: true };
  try {
    const res = await fetch('/api/auth', { credentials: 'same-origin' });
    if (!res.ok) return { authRequired: false, authenticated: true };
    const data = (await res.json()) as { authRequired?: boolean; authenticated?: boolean };
    return {
      authRequired: Boolean(data.authRequired),
      authenticated: Boolean(data.authenticated),
    };
  } catch {
    return { authRequired: false, authenticated: true };
  }
}

export async function unlockDeskPasscode(
  password: string
): Promise<{ ok: boolean; error?: string }> {
  try {
    const res = await fetch('/api/auth', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ password }),
    });
    const data = (await res.json().catch(() => null)) as { ok?: boolean; error?: string } | null;
    if (!res.ok || !data?.ok) {
      return { ok: false, error: data?.error || 'Wrong passcode' };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'Could not verify passcode' };
  }
}

export async function lockDeskPasscode(): Promise<void> {
  if (!canCallApi()) return;
  try {
    await fetch('/api/auth', {
      method: 'DELETE',
      credentials: 'same-origin',
    });
  } catch {
    // Ignore logout errors
  }
}
