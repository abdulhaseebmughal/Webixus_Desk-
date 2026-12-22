export type ThemeMode = 'light' | 'dark';

export type NavSection =
  | 'today'
  | 'followups'
  | 'prompts'
  | 'strategies'
  | 'ideas'
  | 'board'
  | 'settings';

export type FollowupStatus = 'Waiting' | 'Replied' | 'Call Booked' | 'Closed';

export interface FollowupHistoryEntry {
  id: string;
  date: string; // YYYY-MM-DD in Asia/Karachi
  message: string;
}

export interface FollowupPerson {
  id: string;
  name: string;
  link: string;
  dateMessaged: string; // YYYY-MM-DD
  lastMessage: string;
  nextFollowupDate: string; // YYYY-MM-DD
  notes: string;
  status: FollowupStatus;
  history: FollowupHistoryEntry[];
  createdAt: string;
  updatedAt: string;
}

export type LibraryKind = 'prompts' | 'strategies' | 'ideas';

export interface LibraryItem {
  id: string;
  kind: LibraryKind;
  title: string;
  content: string;
  date: string; // YYYY-MM-DD in Asia/Karachi
  pinned: boolean;
  createdAt: string;
  updatedAt: string;
}

export type BoardItemType = 'task' | 'note' | 'link';

export interface BoardItem {
  id: string;
  type: BoardItemType;
  title: string;
  details: string;
  url: string;
  reminderDate: string; // YYYY-MM-DD or ''
  done: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Board {
  id: string;
  name: string;
  items: BoardItem[];
  createdAt: string;
  updatedAt: string;
}

export interface AppState {
  version: 1;
  theme: ThemeMode;
  notificationsEnabled: boolean;
  followups: FollowupPerson[];
  prompts: LibraryItem[];
  strategies: LibraryItem[];
  ideas: LibraryItem[];
  boards: Board[];
}

export interface UndoAction {
  id: string;
  label: string;
  restore: () => void;
}

export interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
}
