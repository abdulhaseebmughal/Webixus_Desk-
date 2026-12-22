import type { Db, Document } from 'mongodb';
import type { AppState, Board, FollowupPerson, LibraryItem } from '../src/types.js';

const COLLECTIONS = {
  followups: 'followups',
  prompts: 'prompts',
  strategies: 'strategies',
  ideas: 'ideas',
  boards: 'boards',
  meta: 'meta',
} as const;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function sanitizeFollowup(raw: unknown): FollowupPerson | null {
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.name !== 'string') return null;
  if (!raw.name.trim()) return null;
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
            isRecord(entry) &&
            typeof entry.id === 'string' &&
            typeof entry.date === 'string' &&
            typeof entry.message === 'string'
        )
        .map((entry) => ({ id: entry.id, date: entry.date, message: entry.message }))
    : [];

  return {
    id: raw.id,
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
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.title !== 'string') return null;
  const kind =
    raw.kind === 'prompts' || raw.kind === 'strategies' || raw.kind === 'ideas'
      ? raw.kind
      : defaultKind;

  return {
    id: raw.id,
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
  if (!isRecord(raw) || typeof raw.id !== 'string' || typeof raw.name !== 'string') return null;
  if (!raw.name.trim()) return null;

  const items = Array.isArray(raw.items)
    ? raw.items
        .filter(
          (it): it is Record<string, unknown> =>
            isRecord(it) && typeof it.id === 'string' && typeof it.title === 'string'
        )
        .map((it) => {
          const type: 'task' | 'note' | 'link' =
            it.type === 'task' || it.type === 'note' || it.type === 'link' ? it.type : 'task';
          return {
            id: it.id as string,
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
    id: raw.id,
    name: raw.name,
    items,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : new Date().toISOString(),
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : new Date().toISOString(),
  };
}

export function validateIncomingAppState(raw: unknown): AppState | null {
  if (!isRecord(raw)) return null;
  if (
    !Array.isArray(raw.followups) ||
    !Array.isArray(raw.prompts) ||
    !Array.isArray(raw.strategies) ||
    !Array.isArray(raw.ideas) ||
    !Array.isArray(raw.boards)
  ) {
    return null;
  }

  return {
    version: 1,
    theme: raw.theme === 'dark' ? 'dark' : 'light',
    notificationsEnabled: Boolean(raw.notificationsEnabled),
    followups: raw.followups.map(sanitizeFollowup).filter((x): x is FollowupPerson => x !== null),
    prompts: raw.prompts
      .map((x) => sanitizeLibraryItem(x, 'prompts'))
      .filter((x): x is LibraryItem => x !== null),
    strategies: raw.strategies
      .map((x) => sanitizeLibraryItem(x, 'strategies'))
      .filter((x): x is LibraryItem => x !== null),
    ideas: raw.ideas
      .map((x) => sanitizeLibraryItem(x, 'ideas'))
      .filter((x): x is LibraryItem => x !== null),
    boards: raw.boards.map(sanitizeBoard).filter((x): x is Board => x !== null),
  };
}

async function syncCollection<T extends { id: string }>(
  db: Db,
  collectionName: string,
  docs: T[]
): Promise<void> {
  const collection = db.collection<Document>(collectionName);
  if (docs.length === 0) {
    await collection.deleteMany({});
    return;
  }

  await collection.bulkWrite(
    docs.map((doc) => ({
      replaceOne: {
        filter: { id: doc.id },
        replacement: doc as unknown as Document,
        upsert: true,
      },
    })),
    { ordered: false }
  );

  const ids = docs.map((d) => d.id);
  await collection.deleteMany({ id: { $nin: ids } });
}

export async function loadDeskStateFromMongo(db: Db): Promise<AppState> {
  const projection = { projection: { _id: 0 } };
  const [followupsRaw, promptsRaw, strategiesRaw, ideasRaw, boardsRaw, metaDoc] = await Promise.all([
    db.collection(COLLECTIONS.followups).find({}, projection).toArray(),
    db.collection(COLLECTIONS.prompts).find({}, projection).toArray(),
    db.collection(COLLECTIONS.strategies).find({}, projection).toArray(),
    db.collection(COLLECTIONS.ideas).find({}, projection).toArray(),
    db.collection(COLLECTIONS.boards).find({}, projection).toArray(),
    db.collection(COLLECTIONS.meta).findOne({ id: 'settings' }, projection),
  ]);

  const theme = isRecord(metaDoc) && metaDoc.theme === 'dark' ? 'dark' : 'light';
  const notificationsEnabled = isRecord(metaDoc) ? Boolean(metaDoc.notificationsEnabled) : false;

  return {
    version: 1,
    theme,
    notificationsEnabled,
    followups: followupsRaw.map(sanitizeFollowup).filter((x): x is FollowupPerson => x !== null),
    prompts: promptsRaw
      .map((x) => sanitizeLibraryItem(x, 'prompts'))
      .filter((x): x is LibraryItem => x !== null),
    strategies: strategiesRaw
      .map((x) => sanitizeLibraryItem(x, 'strategies'))
      .filter((x): x is LibraryItem => x !== null),
    ideas: ideasRaw
      .map((x) => sanitizeLibraryItem(x, 'ideas'))
      .filter((x): x is LibraryItem => x !== null),
    boards: boardsRaw.map(sanitizeBoard).filter((x): x is Board => x !== null),
  };
}

export async function saveDeskStateToMongo(db: Db, state: AppState): Promise<string> {
  const updatedAt = new Date().toISOString();

  await Promise.all([
    syncCollection(db, COLLECTIONS.followups, state.followups),
    syncCollection(db, COLLECTIONS.prompts, state.prompts),
    syncCollection(db, COLLECTIONS.strategies, state.strategies),
    syncCollection(db, COLLECTIONS.ideas, state.ideas),
    syncCollection(db, COLLECTIONS.boards, state.boards),
    db.collection(COLLECTIONS.meta).replaceOne(
      { id: 'settings' },
      {
        id: 'settings',
        theme: state.theme,
        notificationsEnabled: state.notificationsEnabled,
        updatedAt,
      },
      { upsert: true }
    ),
  ]);

  return updatedAt;
}
