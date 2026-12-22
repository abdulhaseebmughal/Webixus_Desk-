import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  buildSessionCookie,
  isAuthRequired,
  isAuthorized,
  verifyPasscode,
} from '../api/_auth.js';
import { getMongoDbName, isMongoConfigured } from '../api/_mongo.js';
import {
  loadDeskStateFromMongo,
  saveDeskStateToMongo,
  validateIncomingAppState,
} from '../api/_store.js';
import type { AppState } from '../src/types.js';

function makeEmptyState(): AppState {
  return {
    version: 1,
    theme: 'light',
    notificationsEnabled: false,
    followups: [],
    prompts: [],
    strategies: [],
    ideas: [],
    boards: [],
  };
}

describe('MongoDB environment configuration and store helpers', () => {
  const originalEnv = { ...process.env };

  afterEach(() => {
    process.env = { ...originalEnv };
  });

  it('detects MONGODB_URI and resolves database name cleanly', () => {
    delete process.env.MONGODB_URI;
    delete process.env.MONGODB_DB;
    expect(isMongoConfigured()).toBe(false);
    expect(getMongoDbName()).toBe('webixus_desk');

    process.env.MONGODB_URI = 'mongodb+srv://user:pass@cluster.mongodb.net/custom_desk?retryWrites=true';
    expect(isMongoConfigured()).toBe(true);
    expect(getMongoDbName()).toBe('custom_desk');

    process.env.MONGODB_DB = 'override_db';
    expect(getMongoDbName()).toBe('override_db');
  });

  it('validates incoming AppState payload and preserves verbatim text', () => {
    const empty = makeEmptyState();
    empty.prompts.push({
      id: 'p1',
      kind: 'prompts',
      title: 'Hook',
      content: 'Exact - "quoted", text!',
      date: '2026-12-22',
      pinned: true,
      createdAt: '2026-12-22T09:00:00Z',
      updatedAt: '2026-12-22T09:00:00Z',
    });

    const validated = validateIncomingAppState(empty);
    expect(validated).not.toBeNull();
    expect(validated?.prompts[0].content).toBe('Exact - "quoted", text!');
    expect(validateIncomingAppState({ foo: 'bar' })).toBeNull();
  });

  it('loads and saves normalized collections via MongoDB driver interface', async () => {
    const collections = new Map<string, Record<string, unknown>[]>();
    const makeMockCol = (name: string) => {
      if (!collections.has(name)) collections.set(name, []);
      return {
        find: () => ({
          toArray: async () => collections.get(name) ?? [],
        }),
        findOne: async (query: { id: string }) =>
          (collections.get(name) ?? []).find((d) => d.id === query.id) ?? null,
        bulkWrite: async (
          ops: Array<{ replaceOne: { filter: { id: string }; replacement: Record<string, unknown> } }>
        ) => {
          const list = collections.get(name) ?? [];
          for (const op of ops) {
            const idx = list.findIndex((d) => d.id === op.replaceOne.filter.id);
            if (idx >= 0) list[idx] = op.replaceOne.replacement;
            else list.push(op.replaceOne.replacement);
          }
          collections.set(name, list);
        },
        deleteMany: async (filter: { id?: { $nin?: string[] } }) => {
          const keep = filter.id?.$nin;
          if (!keep) {
            collections.set(name, []);
            return;
          }
          collections.set(
            name,
            (collections.get(name) ?? []).filter((d) => keep.includes(String(d.id)))
          );
        },
        replaceOne: async (_filter: { id: string }, doc: Record<string, unknown>) => {
          collections.set(name, [doc]);
        },
      };
    };

    const mockDb = {
      collection: (name: string) => makeMockCol(name),
    };

    const state = makeEmptyState();
    state.theme = 'dark';
    state.followups.push({
      id: 'f1',
      name: 'Hina Tariq',
      link: 'https://linkedin.com/in/hinatariq',
      dateMessaged: '2026-12-22',
      lastMessage: 'Hello Hina',
      nextFollowupDate: '2026-12-24',
      notes: '',
      status: 'Waiting',
      history: [{ id: 'h1', date: '2026-12-22', message: 'Hello Hina' }],
      createdAt: '2026-12-22T09:00:00Z',
      updatedAt: '2026-12-22T09:00:00Z',
    });

    await saveDeskStateToMongo(mockDb as never, state);
    const loaded = await loadDeskStateFromMongo(mockDb as never);

    expect(loaded.theme).toBe('dark');
    expect(loaded.followups).toHaveLength(1);
    expect(loaded.followups[0].name).toBe('Hina Tariq');
  });

  it('handles optional DESK_PASSWORD authentication cookies safely', () => {
    delete process.env.DESK_PASSWORD;
    expect(isAuthRequired()).toBe(false);
    expect(isAuthorized({ headers: {} } as never)).toBe(true);

    process.env.DESK_PASSWORD = 'secret-passcode';
    expect(isAuthRequired()).toBe(true);
    expect(verifyPasscode('secret-passcode')).toBe(true);
    expect(verifyPasscode('wrong')).toBe(false);

    const setCookie = buildSessionCookie({ headers: { 'x-forwarded-proto': 'https' } } as never);
    const cookiePair = setCookie.split(';')[0];
    expect(setCookie).toContain('HttpOnly');
    expect(setCookie).toContain('Secure');
    expect(isAuthorized({ headers: { cookie: cookiePair } } as never)).toBe(true);
    expect(isAuthorized({ headers: {} } as never)).toBe(false);
    vi.restoreAllMocks();
  });
});
