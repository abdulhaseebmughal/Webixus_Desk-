import { useState } from 'react';
import type { Board, BoardItem, BoardItemType } from '../types';
import { addDaysYmd, formatDueStatus, formatShortDate, getTodayKarachi } from '../utils/date';
import { generateId, toSafeHttpUrl } from '../utils/storage';
import { CheckIcon, CloseIcon, ExternalLinkIcon, PlusIcon } from './Icons';

const ITEM_TYPES: Array<{ type: BoardItemType; label: string }> = [
  { type: 'task', label: 'Task' },
  { type: 'note', label: 'Note' },
  { type: 'link', label: 'Link' },
];

export function NewBoardModal({
  onClose,
  onCreate,
}: {
  onClose: () => void;
  onCreate: (name: string) => void;
}) {
  const [name, setName] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter a board name');
      return;
    }
    onCreate(name.trim());
  };

  return (
    <div className="wd-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="new-board-title">
      <form className="wd-modal" style={{ maxWidth: 480 }} onSubmit={handleSubmit}>
        <div className="wd-row-between">
          <h2 id="new-board-title" className="wd-h2">
            New Board
          </h2>
          <button
            type="button"
            className="wd-btn wd-btn-sm"
            aria-label="Close dialog"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>

        {error && <div className="wd-alert wd-alert-danger">{error}</div>}

        <div className="wd-field">
          <label htmlFor="board-name-input" className="wd-label">
            Board name
          </label>
          <input
            id="board-name-input"
            type="text"
            className="wd-input"
            placeholder="Name your board"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            required
          />
        </div>

        <div className="wd-row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="wd-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="wd-btn wd-btn-primary">
            Create Board
          </button>
        </div>
      </form>
    </div>
  );
}

export function BoardsView({
  boards,
  activeBoardId,
  todayYmd,
  onSelectBoard,
  onOpenNewBoard,
  onRenameBoard,
  onDeleteBoard,
  onSaveBoardItem,
  onToggleBoardItemDone,
  onDeleteBoardItem,
}: {
  boards: Board[];
  activeBoardId: string | null;
  todayYmd: string;
  onSelectBoard: (boardId: string) => void;
  onOpenNewBoard: () => void;
  onRenameBoard: (boardId: string, newName: string) => void;
  onDeleteBoard: (board: Board) => void;
  onSaveBoardItem: (boardId: string, item: BoardItem, isEdit: boolean) => void;
  onToggleBoardItemDone: (boardId: string, itemId: string) => void;
  onDeleteBoardItem: (boardId: string, item: BoardItem) => void;
}) {
  const activeBoard = boards.find((b) => b.id === activeBoardId) ?? boards[0] ?? null;

  const [renaming, setRenaming] = useState(false);
  const [renameText, setRenameText] = useState('');

  const [itemType, setItemType] = useState<BoardItemType>('task');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [url, setUrl] = useState('');
  const [reminderDate, setReminderDate] = useState('');
  const [editingItem, setEditingItem] = useState<BoardItem | null>(null);
  const [formError, setFormError] = useState('');

  if (!activeBoard) {
    return (
      <div>
        <header className="wd-page-head">
          <div>
            <h1 className="wd-h1">My Boards</h1>
            <p className="wd-subtitle">Organize tasks and notes and links in your own boards</p>
          </div>
          <button
            type="button"
            className="wd-btn wd-btn-primary wd-btn-lg"
            onClick={onOpenNewBoard}
          >
            <PlusIcon />
            <span>New Board</span>
          </button>
        </header>

        <div className="wd-card">
          <p className="wd-hint" style={{ margin: 0 }}>
            No boards created yet
          </p>
        </div>
      </div>
    );
  }

  const startRename = () => {
    setRenameText(activeBoard.name);
    setRenaming(true);
  };

  const handleRenameSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renameText.trim()) return;
    onRenameBoard(activeBoard.id, renameText.trim());
    setRenaming(false);
  };

  const resetItemForm = () => {
    setEditingItem(null);
    setItemType('task');
    setTitle('');
    setDetails('');
    setUrl('');
    setReminderDate('');
    setFormError('');
  };

  const startEditItem = (item: BoardItem) => {
    setEditingItem(item);
    setItemType(item.type);
    setTitle(item.title);
    setDetails(item.details);
    setUrl(item.url);
    setReminderDate(item.reminderDate);
    setFormError('');
  };

  const handleItemSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) {
      setFormError('Please enter a title');
      return;
    }

    const nowIso = new Date().toISOString();
    if (editingItem) {
      onSaveBoardItem(
        activeBoard.id,
        {
          ...editingItem,
          type: itemType,
          title: title.trim(),
          details,
          url: url.trim(),
          reminderDate,
          updatedAt: nowIso,
        },
        true
      );
      resetItemForm();
      return;
    }

    onSaveBoardItem(
      activeBoard.id,
      {
        id: generateId('bi'),
        type: itemType,
        title: title.trim(),
        details,
        url: url.trim(),
        reminderDate,
        done: false,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      false
    );
    resetItemForm();
  };

  const sortedItems = [...activeBoard.items].sort((a, b) => {
    if (a.done !== b.done) return a.done ? 1 : -1;
    return b.createdAt.localeCompare(a.createdAt);
  });

  return (
    <div>
      {boards.length > 1 && (
        <div className="wd-row" style={{ marginBottom: 16 }}>
          {boards.map((board) => (
            <button
              key={board.id}
              type="button"
              className={`wd-btn wd-btn-sm ${board.id === activeBoard.id ? 'wd-btn-accent' : ''}`}
              onClick={() => onSelectBoard(board.id)}
            >
              {board.name}
            </button>
          ))}
        </div>
      )}

      <header className="wd-page-head">
        {renaming ? (
          <form className="wd-row" onSubmit={handleRenameSubmit}>
            <input
              type="text"
              className="wd-input"
              style={{ width: 280 }}
              value={renameText}
              onChange={(e) => setRenameText(e.target.value)}
              autoFocus
            />
            <button type="submit" className="wd-btn wd-btn-primary">
              Save Name
            </button>
            <button type="button" className="wd-btn" onClick={() => setRenaming(false)}>
              Cancel
            </button>
          </form>
        ) : (
          <div>
            <h1 className="wd-h1">{activeBoard.name}</h1>
            <p className="wd-subtitle">Add tasks and notes and links with optional reminders</p>
          </div>
        )}

        <div className="wd-row">
          {!renaming && (
            <button type="button" className="wd-btn" onClick={startRename}>
              Rename
            </button>
          )}
          <button
            type="button"
            className="wd-btn wd-btn-danger"
            onClick={() => onDeleteBoard(activeBoard)}
          >
            Delete Board
          </button>
          <button type="button" className="wd-btn wd-btn-primary" onClick={onOpenNewBoard}>
            <PlusIcon />
            <span>New Board</span>
          </button>
        </div>
      </header>

      <form className="wd-card wd-stack" style={{ marginBottom: 24, gap: 14 }} onSubmit={handleItemSubmit}>
        <div className="wd-row-between">
          <h2 className="wd-h2">{editingItem ? 'Edit item' : 'Add to board'}</h2>
          <div className="wd-row">
            {ITEM_TYPES.map((t) => (
              <button
                key={t.type}
                type="button"
                className={`wd-btn wd-btn-sm ${itemType === t.type ? 'wd-btn-accent' : ''}`}
                onClick={() => setItemType(t.type)}
              >
                {t.label}
              </button>
            ))}
          </div>
        </div>

        {formError && <div className="wd-alert wd-alert-danger">{formError}</div>}

        <div className="wd-field">
          <label htmlFor="board-item-title" className="wd-label">
            Title
          </label>
          <input
            id="board-item-title"
            type="text"
            className="wd-input"
            placeholder="Write a task or note or link title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
        </div>

        {itemType === 'link' && (
          <div className="wd-field">
            <label htmlFor="board-item-url" className="wd-label">
              Link
            </label>
            <input
              id="board-item-url"
              type="url"
              className="wd-input"
              placeholder="Paste link"
              value={url}
              onChange={(e) => setUrl(e.target.value)}
            />
          </div>
        )}

        <div className="wd-field">
          <label htmlFor="board-item-details" className="wd-label">
            Details
          </label>
          <textarea
            id="board-item-details"
            className="wd-textarea"
            style={{ minHeight: 80 }}
            placeholder="Optional notes"
            value={details}
            onChange={(e) => setDetails(e.target.value)}
          />
        </div>

        <div className="wd-field">
          <label htmlFor="board-item-reminder" className="wd-label">
            Reminder date
          </label>
          <div className="wd-row">
            <input
              id="board-item-reminder"
              type="date"
              className="wd-input"
              style={{ maxWidth: 220 }}
              value={reminderDate}
              onChange={(e) => setReminderDate(e.target.value)}
            />
            <button
              type="button"
              className={`wd-btn wd-btn-sm ${reminderDate === todayYmd ? 'wd-btn-accent' : ''}`}
              onClick={() => setReminderDate(getTodayKarachi())}
            >
              Today
            </button>
            <button
              type="button"
              className={`wd-btn wd-btn-sm ${
                reminderDate === addDaysYmd(todayYmd, 2) ? 'wd-btn-accent' : ''
              }`}
              onClick={() => setReminderDate(addDaysYmd(getTodayKarachi(), 2))}
            >
              2 days
            </button>
            <button
              type="button"
              className={`wd-btn wd-btn-sm ${
                reminderDate === addDaysYmd(todayYmd, 4) ? 'wd-btn-accent' : ''
              }`}
              onClick={() => setReminderDate(addDaysYmd(getTodayKarachi(), 4))}
            >
              4 days
            </button>
            <button
              type="button"
              className={`wd-btn wd-btn-sm ${
                reminderDate === addDaysYmd(todayYmd, 7) ? 'wd-btn-accent' : ''
              }`}
              onClick={() => setReminderDate(addDaysYmd(getTodayKarachi(), 7))}
            >
              7 days
            </button>
            {reminderDate && (
              <button
                type="button"
                className="wd-btn wd-btn-sm"
                onClick={() => setReminderDate('')}
              >
                Clear
              </button>
            )}
          </div>
        </div>

        <div className="wd-row" style={{ justifyContent: 'flex-end' }}>
          {editingItem && (
            <button type="button" className="wd-btn" onClick={resetItemForm}>
              Cancel
            </button>
          )}
          <button type="submit" className="wd-btn wd-btn-primary">
            {editingItem ? 'Save Changes' : 'Add to Board'}
          </button>
        </div>
      </form>

      {sortedItems.length === 0 ? (
        <div className="wd-card">
          <p className="wd-hint" style={{ margin: 0 }}>
            No items in this board yet
          </p>
        </div>
      ) : (
        <div className="wd-stack">
          {sortedItems.map((item) => {
            const safeUrl = toSafeHttpUrl(item.url);
            const typeLabel =
              item.type === 'task' ? 'Task' : item.type === 'link' ? 'Link' : 'Note';

            return (
              <article key={item.id} className="wd-card wd-stack" style={{ gap: 10 }}>
                <div className="wd-row-between" style={{ alignItems: 'flex-start' }}>
                  <div className="wd-row" style={{ alignItems: 'center', gap: 10 }}>
                    <button
                      type="button"
                      className={`wd-btn wd-btn-sm ${item.done ? 'wd-btn-accent' : ''}`}
                      onClick={() => onToggleBoardItemDone(activeBoard.id, item.id)}
                      aria-label={item.done ? 'Mark active' : 'Mark done'}
                    >
                      <CheckIcon />
                      <span>{item.done ? 'Done' : 'Mark done'}</span>
                    </button>
                    <span className="wd-pill">{typeLabel}</span>
                    {item.reminderDate && !item.done && (
                      <span className="wd-pill wd-pill-accent">
                        {formatShortDate(item.reminderDate)} {formatDueStatus(item.reminderDate, todayYmd)}
                      </span>
                    )}
                  </div>

                  <div className="wd-row">
                    <button
                      type="button"
                      className="wd-btn wd-btn-sm"
                      onClick={() => startEditItem(item)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="wd-btn wd-btn-sm wd-btn-danger"
                      onClick={() => onDeleteBoardItem(activeBoard.id, item)}
                    >
                      Delete
                    </button>
                  </div>
                </div>

                <div
                  className="wd-prewrap"
                  style={{
                    fontSize: 18,
                    fontWeight: 600,
                    textDecoration: item.done ? 'line-through' : 'none',
                    opacity: item.done ? 0.65 : 1,
                  }}
                >
                  {item.title}
                </div>

                {item.details && (
                  <div className="wd-prewrap" style={{ color: 'var(--text-muted)' }}>
                    {item.details}
                  </div>
                )}

                {safeUrl && (
                  <div>
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="wd-btn wd-btn-sm wd-btn-primary"
                    >
                      <span>Open Link</span>
                      <ExternalLinkIcon />
                    </a>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
