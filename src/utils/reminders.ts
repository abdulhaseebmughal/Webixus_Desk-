import type { AppState, Board, BoardItem, FollowupPerson, LibraryItem, LibraryKind } from '../types';
import { diffDaysYmd } from './date';

export type ReminderBucket = 'overdue' | 'dueToday' | 'comingNext';

export type TodayReminderEntry =
  | {
      kind: 'followup';
      id: string;
      bucket: ReminderBucket;
      targetDate: string;
      person: FollowupPerson;
    }
  | {
      kind: 'boardItem';
      id: string;
      bucket: ReminderBucket;
      targetDate: string;
      board: Board;
      item: BoardItem;
    };

export interface TodaySummary {
  overdue: TodayReminderEntry[];
  dueToday: TodayReminderEntry[];
  comingNext: TodayReminderEntry[];
  totalDueCount: number;
  followupDueCount: number;
}

export function classifyReminderDate(targetYmd: string, todayYmd: string): ReminderBucket | null {
  if (!targetYmd) return null;
  const diff = diffDaysYmd(todayYmd, targetYmd);
  if (diff < 0) return 'overdue';
  if (diff === 0) return 'dueToday';
  return 'comingNext';
}

export function buildTodaySummary(state: AppState, todayYmd: string): TodaySummary {
  const overdue: TodayReminderEntry[] = [];
  const dueToday: TodayReminderEntry[] = [];
  const comingNext: TodayReminderEntry[] = [];
  let followupDueCount = 0;

  for (const person of state.followups) {
    if (person.status !== 'Waiting') continue;
    const bucket = classifyReminderDate(person.nextFollowupDate, todayYmd);
    if (!bucket) continue;

    const entry: TodayReminderEntry = {
      kind: 'followup',
      id: person.id,
      bucket,
      targetDate: person.nextFollowupDate,
      person,
    };

    if (bucket === 'overdue') {
      overdue.push(entry);
      followupDueCount += 1;
    } else if (bucket === 'dueToday') {
      dueToday.push(entry);
      followupDueCount += 1;
    } else {
      comingNext.push(entry);
    }
  }

  for (const board of state.boards) {
    for (const item of board.items) {
      if (item.done) continue;
      const bucket = classifyReminderDate(item.reminderDate, todayYmd);
      if (!bucket) continue;

      const entry: TodayReminderEntry = {
        kind: 'boardItem',
        id: `${board.id}:${item.id}`,
        bucket,
        targetDate: item.reminderDate,
        board,
        item,
      };

      if (bucket === 'overdue') {
        overdue.push(entry);
      } else if (bucket === 'dueToday') {
        dueToday.push(entry);
      } else {
        comingNext.push(entry);
      }
    }
  }

  const byDateThenTitle = (a: TodayReminderEntry, b: TodayReminderEntry) => {
    const cmp = a.targetDate.localeCompare(b.targetDate);
    if (cmp !== 0) return cmp;
    const aName = a.kind === 'followup' ? a.person.name : a.item.title;
    const bName = b.kind === 'followup' ? b.person.name : b.item.title;
    return aName.localeCompare(bName);
  };

  overdue.sort(byDateThenTitle);
  dueToday.sort(byDateThenTitle);
  comingNext.sort(byDateThenTitle);

  return {
    overdue,
    dueToday,
    comingNext,
    totalDueCount: overdue.length + dueToday.length,
    followupDueCount,
  };
}

export type GlobalSearchResult =
  | {
      type: 'followup';
      id: string;
      title: string;
      subtitle: string;
      sectionLabel: 'Followups';
      person: FollowupPerson;
    }
  | {
      type: 'library';
      id: string;
      kind: LibraryKind;
      title: string;
      subtitle: string;
      sectionLabel: 'Prompts' | 'Comment Strategies' | 'Ideas';
      item: LibraryItem;
    }
  | {
      type: 'board';
      id: string;
      title: string;
      subtitle: string;
      sectionLabel: 'My Boards';
      board: Board;
    }
  | {
      type: 'boardItem';
      id: string;
      title: string;
      subtitle: string;
      sectionLabel: 'My Boards';
      board: Board;
      item: BoardItem;
    };

export function searchApp(state: AppState, query: string): GlobalSearchResult[] {
  const q = query.trim().toLowerCase();
  if (!q) return [];

  const results: GlobalSearchResult[] = [];

  for (const person of state.followups) {
    const historyMatch = person.history.some((h) => h.message.toLowerCase().includes(q));
    if (
      person.name.toLowerCase().includes(q) ||
      person.link.toLowerCase().includes(q) ||
      person.lastMessage.toLowerCase().includes(q) ||
      person.notes.toLowerCase().includes(q) ||
      person.status.toLowerCase().includes(q) ||
      historyMatch
    ) {
      results.push({
        type: 'followup',
        id: person.id,
        title: person.name,
        subtitle: person.lastMessage || person.status,
        sectionLabel: 'Followups',
        person,
      });
    }
  }

  const libraryCollections: Array<{
    kind: LibraryKind;
    label: 'Prompts' | 'Comment Strategies' | 'Ideas';
    items: LibraryItem[];
  }> = [
    { kind: 'prompts', label: 'Prompts', items: state.prompts },
    { kind: 'strategies', label: 'Comment Strategies', items: state.strategies },
    { kind: 'ideas', label: 'Ideas', items: state.ideas },
  ];

  for (const col of libraryCollections) {
    for (const item of col.items) {
      if (item.title.toLowerCase().includes(q) || item.content.toLowerCase().includes(q)) {
        results.push({
          type: 'library',
          id: item.id,
          kind: col.kind,
          title: item.title,
          subtitle: item.content.slice(0, 90),
          sectionLabel: col.label,
          item,
        });
      }
    }
  }

  for (const board of state.boards) {
    if (board.name.toLowerCase().includes(q)) {
      results.push({
        type: 'board',
        id: board.id,
        title: board.name,
        subtitle: `${board.items.length} saved items`,
        sectionLabel: 'My Boards',
        board,
      });
    }

    for (const item of board.items) {
      if (
        item.title.toLowerCase().includes(q) ||
        item.details.toLowerCase().includes(q) ||
        item.url.toLowerCase().includes(q)
      ) {
        results.push({
          type: 'boardItem',
          id: `${board.id}:${item.id}`,
          title: item.title,
          subtitle: board.name,
          sectionLabel: 'My Boards',
          board,
          item,
        });
      }
    }
  }

  return results.slice(0, 24);
}
