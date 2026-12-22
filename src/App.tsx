import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BoardsView, NewBoardModal } from './components/BoardsView';
import { ConfirmDialog, UndoBar } from './components/Dialogs';
import {
  DoneFollowupModal,
  FollowupFormModal,
  PersonDetailModal,
} from './components/FollowupModals';
import { FollowupsView } from './components/FollowupsView';
import { GlobalSearchBar } from './components/GlobalSearchBar';
import { CloseIcon, MenuIcon, MoonIcon, PlusIcon, SunIcon } from './components/Icons';
import { LibraryView } from './components/LibraryView';
import { SettingsView, type DbSyncStatus } from './components/SettingsView';
import { TodayView } from './components/TodayView';
import { UnlockScreen } from './components/UnlockScreen';
import { WebixusLogo } from './components/WebixusLogo';
import type {
  AppState,
  Board,
  BoardItem,
  ConfirmDialogState,
  FollowupPerson,
  FollowupStatus,
  LibraryItem,
  LibraryKind,
  NavSection,
  ThemeMode,
  UndoAction,
} from './types';
import { getGreetingKarachi, getTodayKarachi } from './utils/date';
import { buildTodaySummary, type GlobalSearchResult } from './utils/reminders';
import {
  fetchAuthStatus,
  fetchRemoteDeskState,
  lockDeskPasscode,
  saveRemoteDeskState,
} from './utils/remote';
import {
  generateId,
  loadHydratedState,
  loadInitialStateSync,
  persistState,
} from './utils/storage';

const NOTIFIED_DATE_KEY = 'webixus_desk_notified_date';

function countTotalItems(s: AppState): number {
  return (
    s.followups.length +
    s.prompts.length +
    s.strategies.length +
    s.ideas.length +
    s.boards.length
  );
}

function getBrowserNotificationPermission(): NotificationPermission | 'unsupported' {
  if (typeof window === 'undefined' || !('Notification' in window)) {
    return 'unsupported';
  }
  return Notification.permission;
}

export default function App() {
  const [state, setState] = useState<AppState>(() => loadInitialStateSync());
  const stateRef = useRef(state);
  const hasUserMutatedRef = useRef(false);

  useEffect(() => {
    stateRef.current = state;
  }, [state]);

  const [section, setSection] = useState<NavSection>('today');
  const [activeBoardId, setActiveBoardId] = useState<string | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const [todayYmd, setTodayYmd] = useState<string>(() => getTodayKarachi());
  const [greeting, setGreeting] = useState<string>(() => getGreetingKarachi());
  const [notifPermission, setNotifPermission] = useState<NotificationPermission | 'unsupported'>(
    () => getBrowserNotificationPermission()
  );
  const [notifDismissed, setNotifDismissed] = useState(false);

  // Followup modals
  const [personFormOpen, setPersonFormOpen] = useState(false);
  const [editingPerson, setEditingPerson] = useState<FollowupPerson | null>(null);
  const [viewingPersonId, setViewingPersonId] = useState<string | null>(null);
  const [duplicateWarning, setDuplicateWarning] = useState(false);
  const [donePerson, setDonePerson] = useState<FollowupPerson | null>(null);

  // Library selection (from global search)
  const [libraryOpenKey, setLibraryOpenKey] = useState<{ kind: LibraryKind; id: string; seq: number } | null>(null);

  // New board modal
  const [newBoardOpen, setNewBoardOpen] = useState(false);

  // Confirm delete / restore dialog & Undo bar
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [undoAction, setUndoAction] = useState<UndoAction | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  // MongoDB & optional passcode lock sync state
  const [dbStatus, setDbStatus] = useState<DbSyncStatus>('local');
  const [dbName, setDbName] = useState('webixus_desk');
  const [dbError, setDbError] = useState('');
  const [locked, setLocked] = useState(false);
  const [authRequired, setAuthRequired] = useState(false);
  const [migrationCandidate, setMigrationCandidate] = useState<AppState | null>(null);
  const dbStatusRef = useRef<DbSyncStatus>('local');
  const pendingSyncRef = useRef<AppState | null>(null);
  const syncTimerRef = useRef<number | null>(null);
  const syncInFlightRef = useRef(false);

  useEffect(() => {
    dbStatusRef.current = dbStatus;
  }, [dbStatus]);

  const flushRemoteSave = useCallback(async () => {
    if (syncInFlightRef.current) return;
    syncInFlightRef.current = true;
    try {
      while (pendingSyncRef.current) {
        const snapshot = pendingSyncRef.current;
        pendingSyncRef.current = null;
        setDbStatus('saving');
        const res = await saveRemoteDeskState(snapshot);
        if (res.status === 'locked') {
          setLocked(true);
          setAuthRequired(true);
          setDbStatus('error');
          break;
        }
        if (res.status === 'unconfigured') {
          setDbStatus('local');
          setDbError('');
          break;
        }
        if (res.status === 'error') {
          setDbStatus('error');
          setDbError(res.error);
          break;
        }
        setDbStatus('connected');
        setDbName(res.database);
        setDbError('');
      }
    } finally {
      syncInFlightRef.current = false;
    }
  }, []);

  const scheduleRemoteSave = useCallback(
    (nextState: AppState) => {
      if (dbStatusRef.current === 'local') return;
      pendingSyncRef.current = nextState;
      if (syncTimerRef.current !== null) {
        window.clearTimeout(syncTimerRef.current);
      }
      syncTimerRef.current = window.setTimeout(() => {
        syncTimerRef.current = null;
        void flushRemoteSave();
      }, 250);
    },
    [flushRemoteSave]
  );

  const syncFromRemote = useCallback(async (isInitial: boolean) => {
    const [remote, auth] = await Promise.all([fetchRemoteDeskState(), fetchAuthStatus()]);
    setAuthRequired(auth.authRequired);

    if (remote.status === 'locked') {
      setLocked(true);
      setDbStatus('connected');
      return;
    }

    if (remote.status === 'unconfigured') {
      setLocked(false);
      setDbStatus('local');
      setDbError('');
      return;
    }

    if (remote.status === 'error') {
      setLocked(false);
      setDbStatus('error');
      setDbError(remote.error);
      return;
    }

    setLocked(false);
    setDbStatus('connected');
    setDbName(remote.database);
    setDbError('');

    if (pendingSyncRef.current || syncInFlightRef.current) return;

    const currentLocal = stateRef.current;
    if (
      isInitial &&
      countTotalItems(remote.state) === 0 &&
      countTotalItems(currentLocal) > 0 &&
      !hasUserMutatedRef.current
    ) {
      setMigrationCandidate(currentLocal);
    }

    setState(remote.state);
    stateRef.current = remote.state;
    persistState(remote.state);
    setActiveBoardId((curr) =>
      curr && remote.state.boards.some((b) => b.id === curr)
        ? curr
        : remote.state.boards[0]?.id ?? null
    );
  }, []);

  // Sync theme attribute to <html>
  useEffect(() => {
    document.documentElement.setAttribute('data-theme', state.theme);
  }, [state.theme]);

  // Hydrate from IndexedDB first for instant display, then sync with MongoDB if configured
  useEffect(() => {
    let active = true;
    loadHydratedState().then((loaded) => {
      if (!active || hasUserMutatedRef.current) return;
      setState(loaded);
      stateRef.current = loaded;
      setActiveBoardId((curr) => curr ?? loaded.boards[0]?.id ?? null);
      void syncFromRemote(true);
    });
    return () => {
      active = false;
    };
  }, [syncFromRemote]);

  // Re-check Asia/Karachi date, time-of-day greeting, and MongoDB sync on focus
  useEffect(() => {
    const refreshClockAndSync = () => {
      const nextDate = getTodayKarachi();
      const nextGreeting = getGreetingKarachi();
      setTodayYmd((prev) => (prev === nextDate ? prev : nextDate));
      setGreeting((prev) => (prev === nextGreeting ? prev : nextGreeting));
      setNotifPermission(getBrowserNotificationPermission());
      if (
        document.visibilityState === 'visible' &&
        dbStatusRef.current === 'connected' &&
        !pendingSyncRef.current &&
        !syncInFlightRef.current
      ) {
        void syncFromRemote(false);
      }
    };
    refreshClockAndSync();
    const interval = window.setInterval(refreshClockAndSync, 60000);
    window.addEventListener('focus', refreshClockAndSync);
    document.addEventListener('visibilitychange', refreshClockAndSync);
    return () => {
      window.clearInterval(interval);
      window.removeEventListener('focus', refreshClockAndSync);
      document.removeEventListener('visibilitychange', refreshClockAndSync);
    };
  }, [syncFromRemote]);

  const updateAppState = useCallback(
    (updater: (prev: AppState) => AppState) => {
      hasUserMutatedRef.current = true;
      setState((prev) => {
        const next = updater(prev);
        stateRef.current = next;
        persistState(next);
        scheduleRemoteSave(next);
        return next;
      });
    },
    [scheduleRemoteSave]
  );

  const showUndo = useCallback((label: string, restore: () => void) => {
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
    }
    setUndoAction({ id: generateId('undo'), label, restore });
    undoTimerRef.current = window.setTimeout(() => {
      setUndoAction(null);
      undoTimerRef.current = null;
    }, 8000);
  }, []);

  const handleTriggerUndo = () => {
    if (!undoAction) return;
    if (undoTimerRef.current !== null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
    undoAction.restore();
    setUndoAction(null);
  };

  const todaySummary = useMemo(() => buildTodaySummary(state, todayYmd), [state, todayYmd]);

  // Trigger browser notification once per Karachi date when items are due
  useEffect(() => {
    if (!state.notificationsEnabled) return;
    if (notifPermission !== 'granted') return;
    if (todaySummary.totalDueCount === 0) return;

    try {
      const alreadyNotified = localStorage.getItem(NOTIFIED_DATE_KEY);
      if (alreadyNotified === todayYmd) return;
      new Notification('Webixus Desk Reminders', {
        body: `You have ${todaySummary.totalDueCount} items due today`,
      });
      localStorage.setItem(NOTIFIED_DATE_KEY, todayYmd);
    } catch {
      // Ignore Notification constructor errors in restricted browsers
    }
  }, [state.notificationsEnabled, notifPermission, todaySummary.totalDueCount, todayYmd]);

  const handleSetTheme = (theme: ThemeMode) => {
    updateAppState((prev) => ({ ...prev, theme }));
  };

  const handleToggleTheme = () => {
    handleSetTheme(state.theme === 'light' ? 'dark' : 'light');
  };

  const handleEnableNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setNotifPermission('unsupported');
      return;
    }
    try {
      const result = await Notification.requestPermission();
      setNotifPermission(result);
      if (result === 'granted') {
        updateAppState((prev) => ({ ...prev, notificationsEnabled: true }));
        new Notification('Webixus Desk', {
          body: 'Browser reminders are active while this app stays open',
        });
      }
    } catch {
      // Ignore permission request error
    }
  };

  const handleSendTestNotification = () => {
    if (notifPermission !== 'granted') return;
    try {
      new Notification('Webixus Desk', {
        body:
          todaySummary.totalDueCount > 0
            ? `You have ${todaySummary.totalDueCount} items due today`
            : 'Reminders are working',
      });
    } catch {
      // Ignore Notification error
    }
  };

  // Followup actions
  const handleOpenAddPerson = () => {
    setEditingPerson(null);
    setPersonFormOpen(true);
  };

  const handleSavePerson = (person: FollowupPerson, isEdit: boolean) => {
    updateAppState((prev) => {
      const followups = isEdit
        ? prev.followups.map((p) => (p.id === person.id ? person : p))
        : [person, ...prev.followups];
      return { ...prev, followups };
    });
    setPersonFormOpen(false);
    setEditingPerson(null);
  };

  const handleDuplicateFound = (existing: FollowupPerson) => {
    setPersonFormOpen(false);
    setEditingPerson(null);
    setViewingPersonId(existing.id);
    setDuplicateWarning(true);
  };

  const handleConfirmDoneFollowup = (
    sentMessage: string,
    nextDate: string,
    status: FollowupStatus
  ) => {
    if (!donePerson) return;
    const targetId = donePerson.id;
    const today = getTodayKarachi();
    const nowIso = new Date().toISOString();

    updateAppState((prev) => ({
      ...prev,
      followups: prev.followups.map((p) => {
        if (p.id !== targetId) return p;
        const entry = {
          id: generateId('msg'),
          date: today,
          message: sentMessage,
        };
        return {
          ...p,
          lastMessage: sentMessage || p.lastMessage,
          dateMessaged: today,
          nextFollowupDate: nextDate,
          status,
          history: [...p.history, entry],
          updatedAt: nowIso,
        };
      }),
    }));
    setDonePerson(null);
  };

  const handleSnoozePerson = (personId: string, newDate: string) => {
    const nowIso = new Date().toISOString();
    updateAppState((prev) => ({
      ...prev,
      followups: prev.followups.map((p) =>
        p.id === personId ? { ...p, nextFollowupDate: newDate, updatedAt: nowIso } : p
      ),
    }));
  };

  const handleChangePersonStatus = (personId: string, status: FollowupStatus) => {
    const nowIso = new Date().toISOString();
    updateAppState((prev) => ({
      ...prev,
      followups: prev.followups.map((p) =>
        p.id === personId ? { ...p, status, updatedAt: nowIso } : p
      ),
    }));
  };

  const handleRequestDeletePerson = (person: FollowupPerson) => {
    setConfirmDialog({
      title: 'Delete Person',
      message: `Remove ${person.name} and their followup history`,
      confirmLabel: 'Delete',
      onConfirm: () => {
        const snapshot = stateRef.current.followups;
        const idx = snapshot.findIndex((p) => p.id === person.id);
        updateAppState((prev) => ({
          ...prev,
          followups: prev.followups.filter((p) => p.id !== person.id),
        }));
        setViewingPersonId(null);
        setConfirmDialog(null);
        showUndo(`Deleted ${person.name}`, () => {
          updateAppState((prev) => {
            if (prev.followups.some((p) => p.id === person.id)) return prev;
            const copy = [...prev.followups];
            copy.splice(idx >= 0 ? idx : 0, 0, person);
            return { ...prev, followups: copy };
          });
        });
      },
    });
  };

  // Library actions (Prompts, Comment Strategies, Ideas)
  const handleSaveLibraryItem = (kind: LibraryKind, item: LibraryItem, isEdit: boolean) => {
    updateAppState((prev) => {
      const list = prev[kind];
      const nextList = isEdit
        ? list.map((x) => (x.id === item.id ? item : x))
        : [item, ...list];
      return { ...prev, [kind]: nextList };
    });
  };

  const handleToggleLibraryPin = (kind: LibraryKind, id: string) => {
    const nowIso = new Date().toISOString();
    updateAppState((prev) => ({
      ...prev,
      [kind]: prev[kind].map((x) =>
        x.id === id ? { ...x, pinned: !x.pinned, updatedAt: nowIso } : x
      ),
    }));
  };

  const handleRequestDeleteLibraryItem = (kind: LibraryKind, item: LibraryItem) => {
    setConfirmDialog({
      title: 'Delete Item',
      message: `Delete ${item.title}`,
      confirmLabel: 'Delete',
      onConfirm: () => {
        const idx = stateRef.current[kind].findIndex((x) => x.id === item.id);
        updateAppState((prev) => ({
          ...prev,
          [kind]: prev[kind].filter((x) => x.id !== item.id),
        }));
        setConfirmDialog(null);
        showUndo(`Deleted ${item.title}`, () => {
          updateAppState((prev) => {
            if (prev[kind].some((x) => x.id === item.id)) return prev;
            const copy = [...prev[kind]];
            copy.splice(idx >= 0 ? idx : 0, 0, item);
            return { ...prev, [kind]: copy };
          });
        });
      },
    });
  };

  // Board actions
  const handleCreateBoard = (name: string) => {
    const nowIso = new Date().toISOString();
    const newBoard: Board = {
      id: generateId('board'),
      name,
      items: [],
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    updateAppState((prev) => ({
      ...prev,
      boards: [...prev.boards, newBoard],
    }));
    setActiveBoardId(newBoard.id);
    setSection('board');
    setNewBoardOpen(false);
    setMobileMenuOpen(false);
  };

  const handleRenameBoard = (boardId: string, newName: string) => {
    const nowIso = new Date().toISOString();
    updateAppState((prev) => ({
      ...prev,
      boards: prev.boards.map((b) =>
        b.id === boardId ? { ...b, name: newName, updatedAt: nowIso } : b
      ),
    }));
  };

  const handleRequestDeleteBoard = (board: Board) => {
    setConfirmDialog({
      title: 'Delete Board',
      message: `Delete ${board.name} and all its saved items`,
      confirmLabel: 'Delete',
      onConfirm: () => {
        const idx = stateRef.current.boards.findIndex((b) => b.id === board.id);
        const remaining = stateRef.current.boards.filter((b) => b.id !== board.id);
        updateAppState((prev) => ({
          ...prev,
          boards: prev.boards.filter((b) => b.id !== board.id),
        }));
        setActiveBoardId(remaining[0]?.id ?? null);
        setConfirmDialog(null);
        showUndo(`Deleted ${board.name}`, () => {
          updateAppState((prev) => {
            if (prev.boards.some((b) => b.id === board.id)) return prev;
            const copy = [...prev.boards];
            copy.splice(idx >= 0 ? idx : copy.length, 0, board);
            return { ...prev, boards: copy };
          });
          setActiveBoardId(board.id);
        });
      },
    });
  };

  const handleSaveBoardItem = (boardId: string, item: BoardItem, isEdit: boolean) => {
    const nowIso = new Date().toISOString();
    updateAppState((prev) => ({
      ...prev,
      boards: prev.boards.map((b) => {
        if (b.id !== boardId) return b;
        const items = isEdit
          ? b.items.map((it) => (it.id === item.id ? item : it))
          : [item, ...b.items];
        return { ...b, items, updatedAt: nowIso };
      }),
    }));
  };

  const handleToggleBoardItemDone = (boardId: string, itemId: string) => {
    const nowIso = new Date().toISOString();
    updateAppState((prev) => ({
      ...prev,
      boards: prev.boards.map((b) => {
        if (b.id !== boardId) return b;
        return {
          ...b,
          items: b.items.map((it) =>
            it.id === itemId ? { ...it, done: !it.done, updatedAt: nowIso } : it
          ),
          updatedAt: nowIso,
        };
      }),
    }));
  };

  const handleSnoozeBoardItem = (boardId: string, itemId: string, newDate: string) => {
    const nowIso = new Date().toISOString();
    updateAppState((prev) => ({
      ...prev,
      boards: prev.boards.map((b) => {
        if (b.id !== boardId) return b;
        return {
          ...b,
          items: b.items.map((it) =>
            it.id === itemId ? { ...it, reminderDate: newDate, updatedAt: nowIso } : it
          ),
          updatedAt: nowIso,
        };
      }),
    }));
  };

  const handleRequestDeleteBoardItem = (boardId: string, item: BoardItem) => {
    setConfirmDialog({
      title: 'Delete Item',
      message: `Delete ${item.title}`,
      confirmLabel: 'Delete',
      onConfirm: () => {
        const board = stateRef.current.boards.find((b) => b.id === boardId);
        const idx = board ? board.items.findIndex((it) => it.id === item.id) : 0;
        const nowIso = new Date().toISOString();
        updateAppState((prev) => ({
          ...prev,
          boards: prev.boards.map((b) =>
            b.id === boardId
              ? { ...b, items: b.items.filter((it) => it.id !== item.id), updatedAt: nowIso }
              : b
          ),
        }));
        setConfirmDialog(null);
        showUndo(`Deleted ${item.title}`, () => {
          updateAppState((prev) => ({
            ...prev,
            boards: prev.boards.map((b) => {
              if (b.id !== boardId) return b;
              if (b.items.some((it) => it.id === item.id)) return b;
              const copy = [...b.items];
              copy.splice(idx >= 0 ? idx : 0, 0, item);
              return { ...b, items: copy, updatedAt: new Date().toISOString() };
            }),
          }));
        });
      },
    });
  };

  const handleRequestRestoreBackup = (restored: AppState) => {
    setConfirmDialog({
      title: 'Restore Backup',
      message: 'Replace current saved data with the backup file',
      confirmLabel: 'Restore',
      onConfirm: () => {
        const previousSnapshot = stateRef.current;
        updateAppState(() => restored);
        setActiveBoardId(restored.boards[0]?.id ?? null);
        setConfirmDialog(null);
        showUndo('Backup restored', () => {
          updateAppState(() => previousSnapshot);
          setActiveBoardId(previousSnapshot.boards[0]?.id ?? null);
        });
      },
    });
  };

  const handleSearchResultSelect = (result: GlobalSearchResult) => {
    setMobileMenuOpen(false);
    if (result.type === 'followup') {
      setSection('followups');
      setDuplicateWarning(false);
      setViewingPersonId(result.person.id);
      return;
    }
    if (result.type === 'library') {
      setSection(result.kind);
      setLibraryOpenKey((prev) => ({
        kind: result.kind,
        id: result.item.id,
        seq: (prev?.seq ?? 0) + 1,
      }));
      return;
    }
    setActiveBoardId(result.board.id);
    setSection('board');
  };

  const navigateTo = (next: NavSection, boardId?: string) => {
    setSection(next);
    if (next === 'prompts' || next === 'strategies' || next === 'ideas') {
      setLibraryOpenKey(null);
    }
    if (boardId) setActiveBoardId(boardId);
    setMobileMenuOpen(false);
  };

  const viewingPerson = viewingPersonId
    ? state.followups.find((p) => p.id === viewingPersonId) ?? null
    : null;

  if (locked) {
    return (
      <UnlockScreen
        theme={state.theme}
        onToggleTheme={handleToggleTheme}
        onUnlocked={() => {
          setLocked(false);
          void syncFromRemote(true);
        }}
      />
    );
  }

  const renderSidebarNav = () => (
    <>
      <button
        type="button"
        className={`wd-nav-btn ${section === 'today' ? 'is-active' : ''}`}
        onClick={() => navigateTo('today')}
      >
        <span>Today</span>
        {todaySummary.totalDueCount > 0 && (
          <span className="wd-nav-badge">{todaySummary.totalDueCount}</span>
        )}
      </button>

      <button
        type="button"
        className={`wd-nav-btn ${section === 'followups' ? 'is-active' : ''}`}
        onClick={() => navigateTo('followups')}
      >
        <span>Followups</span>
        {todaySummary.followupDueCount > 0 && (
          <span className="wd-nav-badge">{todaySummary.followupDueCount}</span>
        )}
      </button>

      <button
        type="button"
        className={`wd-nav-btn ${section === 'prompts' ? 'is-active' : ''}`}
        onClick={() => navigateTo('prompts')}
      >
        <span>Prompts</span>
      </button>

      <button
        type="button"
        className={`wd-nav-btn ${section === 'strategies' ? 'is-active' : ''}`}
        onClick={() => navigateTo('strategies')}
      >
        <span>Comment Strategies</span>
      </button>

      <button
        type="button"
        className={`wd-nav-btn ${section === 'ideas' ? 'is-active' : ''}`}
        onClick={() => navigateTo('ideas')}
      >
        <span>Ideas</span>
      </button>

      <div className="wd-boards-header">
        <span className="wd-boards-label">My Boards</span>
        <button
          type="button"
          className="wd-btn wd-btn-sm"
          onClick={() => {
            setNewBoardOpen(true);
            setMobileMenuOpen(false);
          }}
        >
          <PlusIcon />
          <span>New Board</span>
        </button>
      </div>

      <div className="wd-boards-list">
        {state.boards.length === 0 ? (
          <button
            type="button"
            className={`wd-nav-btn ${section === 'board' ? 'is-active' : ''}`}
            onClick={() => navigateTo('board')}
          >
            <span>Open Boards</span>
          </button>
        ) : (
          state.boards.map((board) => (
            <button
              key={board.id}
              type="button"
              className={`wd-nav-btn ${
                section === 'board' &&
                (activeBoardId === board.id || (!activeBoardId && state.boards[0]?.id === board.id))
                  ? 'is-active'
                  : ''
              }`}
              onClick={() => navigateTo('board', board.id)}
            >
              <span
                style={{
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  whiteSpace: 'nowrap',
                }}
              >
                {board.name}
              </span>
            </button>
          ))
        )}
      </div>

      <div style={{ marginTop: 14, paddingTop: 12, borderTop: '1px solid var(--border)' }}>
        <button
          type="button"
          className={`wd-nav-btn ${section === 'settings' ? 'is-active' : ''}`}
          onClick={() => navigateTo('settings')}
        >
          <span>Settings</span>
        </button>
      </div>
    </>
  );

  return (
    <div className="wd-shell">
      <header className="wd-topbar">
        <div className="wd-topbar-left">
          <button
            type="button"
            className="wd-logo-btn"
            aria-label="Webixus Desk home"
            onClick={() => navigateTo('today')}
          >
            <WebixusLogo className="wd-logo-svg" />
            <span className="wd-desk-tag">Desk</span>
          </button>
        </div>

        <div className="wd-topbar-search">
          <GlobalSearchBar state={state} onSelectResult={handleSearchResultSelect} />
        </div>

        <div className="wd-topbar-right">
          <button
            type="button"
            className="wd-btn"
            onClick={handleToggleTheme}
            aria-label={state.theme === 'light' ? 'Switch to dark mode' : 'Switch to light mode'}
          >
            {state.theme === 'light' ? (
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

          <button
            type="button"
            className="wd-btn wd-mobile-menu-btn"
            aria-expanded={mobileMenuOpen}
            aria-label="Toggle menu"
            onClick={() => setMobileMenuOpen((v) => !v)}
          >
            {mobileMenuOpen ? <CloseIcon /> : <MenuIcon />}
            <span>Menu</span>
          </button>
        </div>
      </header>

      <div className="wd-mobile-search-bar">
        <GlobalSearchBar state={state} onSelectResult={handleSearchResultSelect} />
      </div>

      {mobileMenuOpen && <nav className="wd-mobile-drawer" aria-label="Mobile menu">{renderSidebarNav()}</nav>}

      <div className="wd-body">
        <aside className="wd-sidebar" aria-label="Sidebar">
          {renderSidebarNav()}
        </aside>

        <main className="wd-main">
          {dbStatus === 'error' && (
            <div className="wd-alert wd-alert-danger wd-row-between" style={{ marginBottom: 18 }}>
              <span>{dbError || 'Could not reach MongoDB'}</span>
              <button
                type="button"
                className="wd-btn wd-btn-sm"
                onClick={() => {
                  pendingSyncRef.current = stateRef.current;
                  void flushRemoteSave();
                }}
              >
                Retry Sync
              </button>
            </div>
          )}

          {migrationCandidate && dbStatus === 'connected' && (
            <div className="wd-card wd-row-between" style={{ marginBottom: 18 }}>
              <div>
                <div style={{ fontWeight: 600 }}>Saved browser items found</div>
                <div className="wd-hint">
                  Copy your existing local browser items into your MongoDB database
                </div>
              </div>
              <div className="wd-row">
                <button
                  type="button"
                  className="wd-btn wd-btn-primary"
                  onClick={() => {
                    const candidate = migrationCandidate;
                    setMigrationCandidate(null);
                    updateAppState(() => candidate);
                  }}
                >
                  Save to MongoDB
                </button>
                <button
                  type="button"
                  className="wd-btn"
                  onClick={() => setMigrationCandidate(null)}
                >
                  Dismiss
                </button>
              </div>
            </div>
          )}

          {section === 'today' && (
            <TodayView
              todayYmd={todayYmd}
              greeting={greeting}
              summary={todaySummary}
              notificationPermission={notifPermission}
              notifDismissed={notifDismissed}
              onEnableNotifications={handleEnableNotifications}
              onDismissNotifPrompt={() => setNotifDismissed(true)}
              onOpenPerson={(person) => {
                setDuplicateWarning(false);
                setViewingPersonId(person.id);
              }}
              onDonePerson={(person) => setDonePerson(person)}
              onSnoozePerson={handleSnoozePerson}
              onOpenBoard={(board) => navigateTo('board', board.id)}
              onDoneBoardItem={(boardId, item) => handleToggleBoardItemDone(boardId, item.id)}
              onSnoozeBoardItem={handleSnoozeBoardItem}
            />
          )}

          {section === 'followups' && (
            <FollowupsView
              people={state.followups}
              todayYmd={todayYmd}
              onAddPerson={handleOpenAddPerson}
              onOpenPerson={(person) => {
                setDuplicateWarning(false);
                setViewingPersonId(person.id);
              }}
              onDonePerson={(person) => setDonePerson(person)}
            />
          )}

          {(section === 'prompts' || section === 'strategies' || section === 'ideas') && (
            <LibraryView
              key={`${section}-${libraryOpenKey?.kind === section ? libraryOpenKey.seq : 'base'}`}
              kind={section}
              items={state[section]}
              initialViewingId={
                libraryOpenKey && libraryOpenKey.kind === section ? libraryOpenKey.id : null
              }
              onSaveItem={handleSaveLibraryItem}
              onTogglePin={handleToggleLibraryPin}
              onDeleteItem={handleRequestDeleteLibraryItem}
            />
          )}

          {section === 'board' && (
            <BoardsView
              key={activeBoardId ?? state.boards[0]?.id ?? 'empty'}
              boards={state.boards}
              activeBoardId={activeBoardId}
              todayYmd={todayYmd}
              onSelectBoard={(boardId) => setActiveBoardId(boardId)}
              onOpenNewBoard={() => setNewBoardOpen(true)}
              onRenameBoard={handleRenameBoard}
              onDeleteBoard={handleRequestDeleteBoard}
              onSaveBoardItem={handleSaveBoardItem}
              onToggleBoardItemDone={handleToggleBoardItemDone}
              onDeleteBoardItem={handleRequestDeleteBoardItem}
            />
          )}

          {section === 'settings' && (
            <SettingsView
              state={state}
              todayYmd={todayYmd}
              dbStatus={dbStatus}
              dbName={dbName}
              dbError={dbError}
              authRequired={authRequired}
              notificationPermission={notifPermission}
              onSetTheme={handleSetTheme}
              onSyncNow={() => {
                pendingSyncRef.current = stateRef.current;
                void flushRemoteSave();
              }}
              onLockApp={async () => {
                await lockDeskPasscode();
                setLocked(true);
              }}
              onEnableNotifications={handleEnableNotifications}
              onToggleNotificationsEnabled={(enabled) =>
                updateAppState((prev) => ({ ...prev, notificationsEnabled: enabled }))
              }
              onSendTestNotification={handleSendTestNotification}
              onRequestRestoreBackup={handleRequestRestoreBackup}
            />
          )}
        </main>
      </div>

      {personFormOpen && (
        <FollowupFormModal
          key={editingPerson?.id ?? 'new'}
          initialPerson={editingPerson}
          existingPeople={state.followups}
          onClose={() => {
            setPersonFormOpen(false);
            setEditingPerson(null);
          }}
          onSave={handleSavePerson}
          onOpenExisting={handleDuplicateFound}
        />
      )}

      {donePerson && (
        <DoneFollowupModal
          key={donePerson.id}
          person={donePerson}
          onClose={() => setDonePerson(null)}
          onConfirm={handleConfirmDoneFollowup}
        />
      )}

      {viewingPerson && (
        <PersonDetailModal
          key={viewingPerson.id}
          person={viewingPerson}
          duplicateWarning={duplicateWarning}
          todayYmd={todayYmd}
          onClose={() => {
            setViewingPersonId(null);
            setDuplicateWarning(false);
          }}
          onEdit={(person) => {
            setViewingPersonId(null);
            setDuplicateWarning(false);
            setEditingPerson(person);
            setPersonFormOpen(true);
          }}
          onDone={(person) => {
            setDonePerson(person);
          }}
          onSnooze={handleSnoozePerson}
          onChangeStatus={handleChangePersonStatus}
          onDelete={handleRequestDeletePerson}
        />
      )}

      {newBoardOpen && (
        <NewBoardModal
          onClose={() => setNewBoardOpen(false)}
          onCreate={handleCreateBoard}
        />
      )}

      <ConfirmDialog dialog={confirmDialog} onCancel={() => setConfirmDialog(null)} />
      <UndoBar
        undo={undoAction}
        onUndo={handleTriggerUndo}
        onDismiss={() => setUndoAction(null)}
      />
    </div>
  );
}
