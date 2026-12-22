import type { AppState, Board, FollowupPerson, LibraryItem } from '../types';

export const LOCAL_STORAGE_KEY = 'webixus_desk_state_v1';
export const THEME_STORAGE_KEY = 'webixus_desk_theme';

const DB_NAME = 'webixus_desk_db';
const DB_VERSION = 1;
const STORE_NAME = 'app_state';
const RECORD_KEY = 'primary';

export function createEmptyState(): AppState {
  let savedTheme: 'light' | 'dark' = 'light';
  try {
    const t = localStorage.getItem(THEME_STORAGE_KEY);
    if (t === 'dark') savedTheme = 'dark';
  } catch {
    // Ignore storage read errors in restricted environments
  }

  return {
    version: 1,
    theme: savedTheme,
    notificationsEnabled: false,
    followups: [],
    prompts: [],
    strategies: [],
    ideas: [],
    boards: [],
  };
}

export function generateId(prefix: string = 'id'): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `${prefix}_${crypto.randomUUID()}`;
  }
  return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 9)}`;
}

const TRACKING_PARAMS = new Set([
  'trk',
  'trkinfo',
  'lipi',
  'midtoken',
  'midsig',
  'originalSubdomain',
  'originalsubdomain',
  'utm_source',
  'utm_medium',
  'utm_campaign',
  'utm_content',
  'utm_term',
  'refid',
  'rcm',
]);

/**
 * Normalizes a LinkedIn or Sales Navigator URL for duplicate checking.
 */
export function normalizeLink(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const url = new URL(withProto);
    const host = url.hostname.toLowerCase().replace(/^www\./, '');
    const path = url.pathname.replace(/\/+$/, '').toLowerCase();

    const keptParams: [string, string][] = [];
    url.searchParams.forEach((value, key) => {
      if (!TRACKING_PARAMS.has(key) && !TRACKING_PARAMS.has(key.toLowerCase())) {
        keptParams.push([key, value]);
      }
    });
    keptParams.sort((a, b) => a[0].localeCompare(b[0]));

    const query = keptParams.length > 0 ? `?${new URLSearchParams(keptParams).toString()}` : '';
    return `${host}${path}${query}`;
  } catch {
    return trimmed.toLowerCase().replace(/\/+$/, '');
  }
}

/**
 * Ensures external URLs are safe to open in a new tab.
 */
export function toSafeHttpUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  const candidate = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeFollowup(raw: unknown): FollowupPerson | null {
  if (!isRecord(raw) || typeof raw.name !== 'string' || !raw.name.trim()) return null;
  const status =
    raw.status === 'Waiting' ||
    raw.status === 'Replied' ||
    raw.status === 'Call Booked' ||
    raw.status === 'Closed'
      ? raw.status
      : 'Waiting';

  const history = Array.isArray(raw.history)
    ? raw.history
        .filter(
          (entry): entry is { id: string; date: string; message: string } =>
            isRecord(entry) && typeof entry.date === 'string' && typeof entry.message === 'string'
        )
        .map((entry) => ({
          id: typeof entry.id === 'string' && entry.id ? entry.id : generateId('msg'),
          date: entry.date,
          message: entry.message,
        }))
    : [];

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : generateId('person'),
    name: raw.name,
    link: typeof raw.link === 'string' ? raw.link : '',
    dateMessaged: typeof raw.dateMessaged === 'string' ? raw.dateMessaged : '',
    lastMessage: typeof raw.lastMessage === 'string' ? raw.lastMessage : '',
    nextFollowupDate: typeof raw.nextFollowupDate === 'string' ? raw.nextFollowupDate : '',
    notes: typeof raw.notes === 'string' ? raw.notes : '',
    status,
    history,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

function sanitizeLibraryItem(raw: unknown, defaultKind: LibraryItem['kind']): LibraryItem | null {
  if (!isRecord(raw) || typeof raw.title !== 'string') return null;
  const kind =
    raw.kind === 'prompts' || raw.kind === 'strategies' || raw.kind === 'ideas'
      ? raw.kind
      : defaultKind;

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : generateId('item'),
    kind,
    title: raw.title,
    content: typeof raw.content === 'string' ? raw.content : '',
    date: typeof raw.date === 'string' ? raw.date : '',
    pinned: Boolean(raw.pinned),
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

function sanitizeBoard(raw: unknown): Board | null {
  if (!isRecord(raw) || typeof raw.name !== 'string' || !raw.name.trim()) return null;
  const items = Array.isArray(raw.items)
    ? raw.items
        .filter((it): it is Record<string, unknown> => isRecord(it) && typeof it.title === 'string')
        .map((it) => {
          const type: 'task' | 'note' | 'link' =
            it.type === 'task' || it.type === 'note' || it.type === 'link' ? it.type : 'task';
          return {
            id: typeof it.id === 'string' && it.id ? it.id : generateId('bi'),
            type,
            title: it.title as string,
            details: typeof it.details === 'string' ? it.details : '',
            url: typeof it.url === 'string' ? it.url : '',
            reminderDate: typeof it.reminderDate === 'string' ? it.reminderDate : '',
            done: Boolean(it.done),
            createdAt: typeof it.createdAt === 'string' ? it.createdAt : new Date().toISOString(),
            updatedAt: typeof it.updatedAt === 'string' ? it.updatedAt : new Date().toISOString(),
          };
        })
    : [];

  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : generateId('board'),
    name: raw.name,
    items,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

export function validateAndNormalizeState(raw: unknown): AppState | null {
  if (!isRecord(raw)) return null;
  const hasAnyCollection =
    Array.isArray(raw.followups) ||
    Array.isArray(raw.prompts) ||
    Array.isArray(raw.strategies) ||
    Array.isArray(raw.ideas) ||
    Array.isArray(raw.boards);
  if (!hasAnyCollection) return null;

  const theme = raw.theme === 'dark' ? 'dark' : 'light';
  return {
    version: 1,
    theme,
    notificationsEnabled: Boolean(raw.notificationsEnabled),
    followups: Array.isArray(raw.followups)
      ? raw.followups.map(sanitizeFollowup).filter((x): x is FollowupPerson => x !== null)
      : [],
    prompts: Array.isArray(raw.prompts)
      ? raw.prompts
          .map((item) => sanitizeLibraryItem(item, 'prompts'))
          .filter((x): x is LibraryItem => x !== null)
      : [],
    strategies: Array.isArray(raw.strategies)
      ? raw.strategies
          .map((item) => sanitizeLibraryItem(item, 'strategies'))
          .filter((x): x is LibraryItem => x !== null)
      : [],
    ideas: Array.isArray(raw.ideas)
      ? raw.ideas
          .map((item) => sanitizeLibraryItem(item, 'ideas'))
          .filter((x): x is LibraryItem => x !== null)
      : [],
    boards: Array.isArray(raw.boards)
      ? raw.boards.map(sanitizeBoard).filter((x): x is Board => x !== null)
      : [],
  };
}

function openDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(DB_NAME, DB_VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

export function loadStateFromLocalStorage(): AppState | null {
  try {
    const raw = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return validateAndNormalizeState(parsed);
  } catch {
    return null;
  }
}

export function saveStateToLocalStorage(state: AppState): void {
  try {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(state));
    localStorage.setItem(THEME_STORAGE_KEY, state.theme);
  } catch {
    // Fallback gracefully if storage quota is full
  }
}

export async function loadStateFromIndexedDb(): Promise<AppState | null> {
  const db = await openDb();
  if (!db) return null;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.get(RECORD_KEY);
      req.onsuccess = () => {
        const normalized = validateAndNormalizeState(req.result);
        db.close();
        resolve(normalized);
      };
      req.onerror = () => {
        db.close();
        resolve(null);
      };
    } catch {
      db.close();
      resolve(null);
    }
  });
}

export async function saveStateToIndexedDb(state: AppState): Promise<void> {
  const db = await openDb();
  if (!db) return;
  return new Promise((resolve) => {
    try {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      store.put(state, RECORD_KEY);
      tx.oncomplete = () => {
        db.close();
        resolve();
      };
      tx.onerror = () => {
        db.close();
        resolve();
      };
    } catch {
      db.close();
      resolve();
    }
  });
}

export function loadInitialStateSync(): AppState {
  return loadStateFromLocalStorage() ?? createEmptyState();
}

export async function loadHydratedState(): Promise<AppState> {
  const idb = await loadStateFromIndexedDb();
  if (idb) {
    saveStateToLocalStorage(idb);
    return idb;
  }
  const ls = loadStateFromLocalStorage();
  if (ls) {
    await saveStateToIndexedDb(ls);
    return ls;
  }
  return createEmptyState();
}

export function persistState(state: AppState): void {
  saveStateToLocalStorage(state);
  void saveStateToIndexedDb(state);
}
