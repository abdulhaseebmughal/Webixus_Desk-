import { useState } from 'react';
import type { LibraryItem, LibraryKind } from '../types';
import { formatDisplayDate, formatShortDate, getTodayKarachi } from '../utils/date';
import { generateId } from '../utils/storage';
import { CheckIcon, CloseIcon, PinIcon, PlusIcon } from './Icons';

const SECTION_COPY: Record<
  LibraryKind,
  { title: string; subtitle: string; newButton: string; emptyText: string }
> = {
  prompts: {
    title: 'Prompts',
    subtitle: 'Save and copy your AI prompts anytime',
    newButton: 'New Prompt',
    emptyText: 'No prompts saved yet',
  },
  strategies: {
    title: 'Comment Strategies',
    subtitle: 'Keep your comment structures ready to copy',
    newButton: 'New Strategy',
    emptyText: 'No comment strategies saved yet',
  },
  ideas: {
    title: 'Ideas',
    subtitle: 'Capture notes and angles while they are fresh',
    newButton: 'New Idea',
    emptyText: 'No ideas saved yet',
  },
};

export function LibraryView({
  kind,
  items,
  initialViewingId,
  onSaveItem,
  onTogglePin,
  onDeleteItem,
}: {
  kind: LibraryKind;
  items: LibraryItem[];
  initialViewingId: string | null;
  onSaveItem: (kind: LibraryKind, item: LibraryItem, isEdit: boolean) => void;
  onTogglePin: (kind: LibraryKind, id: string) => void;
  onDeleteItem: (kind: LibraryKind, item: LibraryItem) => void;
}) {
  const copy = SECTION_COPY[kind];
  const [composeOpen, setComposeOpen] = useState(false);
  const [composeTitle, setComposeTitle] = useState('');
  const [composeContent, setComposeContent] = useState('');
  const [composePinned, setComposePinned] = useState(false);
  const [composeError, setComposeError] = useState('');

  const [viewingItemId, setViewingItemId] = useState<string | null>(initialViewingId);
  const [editingInModal, setEditingInModal] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editContent, setEditContent] = useState('');
  const [editError, setEditError] = useState('');
  const [copied, setCopied] = useState(false);

  const viewingItem = viewingItemId ? items.find((i) => i.id === viewingItemId) ?? null : null;

  const sortedItems = [...items].sort((a, b) => {
    if (a.pinned !== b.pinned) return a.pinned ? -1 : 1;
    return b.createdAt.localeCompare(a.createdAt);
  });

  const openCompose = () => {
    setComposeTitle('');
    setComposeContent('');
    setComposePinned(false);
    setComposeError('');
    setComposeOpen(true);
  };

  const handleSaveNew = (e: React.FormEvent) => {
    e.preventDefault();
    if (!composeTitle.trim()) {
      setComposeError('Please add a name');
      return;
    }
    if (!composeContent.trim()) {
      setComposeError('Please paste or write your text');
      return;
    }

    const today = getTodayKarachi();
    const nowIso = new Date().toISOString();
    onSaveItem(
      kind,
      {
        id: generateId(kind),
        kind,
        title: composeTitle.trim(),
        content: composeContent,
        date: today,
        pinned: composePinned,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      false
    );
    setComposeOpen(false);
  };

  const startEdit = () => {
    if (!viewingItem) return;
    setEditTitle(viewingItem.title);
    setEditContent(viewingItem.content);
    setEditError('');
    setEditingInModal(true);
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!viewingItem) return;
    if (!editTitle.trim()) {
      setEditError('Please add a name');
      return;
    }
    if (!editContent.trim()) {
      setEditError('Please enter text');
      return;
    }
    onSaveItem(
      kind,
      {
        ...viewingItem,
        title: editTitle.trim(),
        content: editContent,
        updatedAt: new Date().toISOString(),
      },
      true
    );
    setEditingInModal(false);
  };

  const handleCopyFull = async () => {
    if (!viewingItem) return;
    try {
      await navigator.clipboard.writeText(viewingItem.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div>
      <header className="wd-page-head">
        <div>
          <h1 className="wd-h1">{copy.title}</h1>
          <p className="wd-subtitle">{copy.subtitle}</p>
        </div>
        <button type="button" className="wd-btn wd-btn-primary wd-btn-lg" onClick={openCompose}>
          <PlusIcon />
          <span>{copy.newButton}</span>
        </button>
      </header>

      {sortedItems.length === 0 ? (
        <div className="wd-card">
          <p className="wd-hint" style={{ margin: 0 }}>
            {copy.emptyText}
          </p>
        </div>
      ) : (
        <div className="wd-grid">
          {sortedItems.map((item) => (
            <article
              key={item.id}
              className="wd-card wd-card-clickable wd-stack"
              style={{ gap: 10 }}
              onClick={() => {
                setViewingItemId(item.id);
                setEditingInModal(false);
                setCopied(false);
              }}
            >
              <div className="wd-row-between" style={{ alignItems: 'flex-start' }}>
                <div style={{ fontSize: 19, fontWeight: 600 }}>{item.title}</div>
                <button
                  type="button"
                  className={`wd-btn wd-btn-sm ${item.pinned ? 'wd-btn-accent' : ''}`}
                  aria-label={item.pinned ? 'Unpin item' : 'Pin item'}
                  onClick={(e) => {
                    e.stopPropagation();
                    onTogglePin(kind, item.id);
                  }}
                >
                  <PinIcon filled={item.pinned} />
                  <span>{item.pinned ? 'Pinned' : 'Pin'}</span>
                </button>
              </div>

              <div className="wd-hint">{formatShortDate(item.date)}</div>

              <div className="wd-clamp-2" style={{ color: 'var(--text)' }}>
                {item.content}
              </div>
            </article>
          ))}
        </div>
      )}

      {composeOpen && (
        <div className="wd-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="compose-title">
          <form className="wd-modal wd-modal-wide" onSubmit={handleSaveNew}>
            <div className="wd-row-between">
              <div>
                <h2 id="compose-title" className="wd-h2">
                  {copy.newButton}
                </h2>
                <div className="wd-hint" style={{ marginTop: 4 }}>
                  {formatDisplayDate(getTodayKarachi())}
                </div>
              </div>
              <button
                type="button"
                className="wd-btn wd-btn-sm"
                aria-label="Close box"
                onClick={() => setComposeOpen(false)}
              >
                <CloseIcon />
              </button>
            </div>

            {composeError && <div className="wd-alert wd-alert-danger">{composeError}</div>}

            <div className="wd-field">
              <label htmlFor="compose-text" className="wd-label">
                Text
              </label>
              <textarea
                id="compose-text"
                className="wd-textarea wd-textarea-chat"
                placeholder="Paste or write your text here"
                value={composeContent}
                onChange={(e) => setComposeContent(e.target.value)}
                autoFocus
              />
            </div>

            <div className="wd-row" style={{ alignItems: 'flex-end' }}>
              <div className="wd-field" style={{ flex: '1 1 260px' }}>
                <label htmlFor="compose-name" className="wd-label">
                  Name
                </label>
                <input
                  id="compose-name"
                  type="text"
                  className="wd-input"
                  placeholder="Give it a short name"
                  value={composeTitle}
                  onChange={(e) => setComposeTitle(e.target.value)}
                />
              </div>

              <button
                type="button"
                className={`wd-btn ${composePinned ? 'wd-btn-accent' : ''}`}
                onClick={() => setComposePinned((p) => !p)}
              >
                <PinIcon filled={composePinned} />
                <span>{composePinned ? 'Pinned to top' : 'Pin to top'}</span>
              </button>
            </div>

            <div className="wd-row" style={{ justifyContent: 'flex-end' }}>
              <button type="button" className="wd-btn" onClick={() => setComposeOpen(false)}>
                Cancel
              </button>
              <button type="submit" className="wd-btn wd-btn-primary wd-btn-lg">
                Save
              </button>
            </div>
          </form>
        </div>
      )}

      {viewingItem && (
        <div className="wd-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="reader-title">
          <div className="wd-modal wd-modal-wide">
            <div className="wd-row-between" style={{ alignItems: 'flex-start' }}>
              <div>
                <h2 id="reader-title" className="wd-h2">
                  {viewingItem.title}
                </h2>
                <div className="wd-hint" style={{ marginTop: 4 }}>
                  {formatDisplayDate(viewingItem.date)}
                </div>
              </div>
              <div className="wd-row">
                <button
                  type="button"
                  className={`wd-btn wd-btn-sm ${viewingItem.pinned ? 'wd-btn-accent' : ''}`}
                  onClick={() => onTogglePin(kind, viewingItem.id)}
                >
                  <PinIcon filled={viewingItem.pinned} />
                  <span>{viewingItem.pinned ? 'Pinned' : 'Pin'}</span>
                </button>
                <button
                  type="button"
                  className="wd-btn wd-btn-sm"
                  aria-label="Close item"
                  onClick={() => setViewingItemId(null)}
                >
                  <CloseIcon />
                </button>
              </div>
            </div>

            {editingInModal ? (
              <form className="wd-stack" onSubmit={handleSaveEdit}>
                {editError && <div className="wd-alert wd-alert-danger">{editError}</div>}
                <div className="wd-field">
                  <label htmlFor="edit-item-title" className="wd-label">
                    Name
                  </label>
                  <input
                    id="edit-item-title"
                    type="text"
                    className="wd-input"
                    value={editTitle}
                    onChange={(e) => setEditTitle(e.target.value)}
                  />
                </div>
                <div className="wd-field">
                  <label htmlFor="edit-item-body" className="wd-label">
                    Text
                  </label>
                  <textarea
                    id="edit-item-body"
                    className="wd-textarea wd-textarea-chat"
                    value={editContent}
                    onChange={(e) => setEditContent(e.target.value)}
                  />
                </div>
                <div className="wd-row" style={{ justifyContent: 'flex-end' }}>
                  <button
                    type="button"
                    className="wd-btn"
                    onClick={() => setEditingInModal(false)}
                  >
                    Cancel
                  </button>
                  <button type="submit" className="wd-btn wd-btn-primary">
                    Save Changes
                  </button>
                </div>
              </form>
            ) : (
              <>
                <div
                  className="wd-prewrap"
                  style={{
                    backgroundColor: 'var(--bg)',
                    border: '1px solid var(--border)',
                    borderRadius: 8,
                    padding: 18,
                    fontSize: 17,
                    lineHeight: 1.65,
                    maxHeight: '48vh',
                    overflowY: 'auto',
                  }}
                >
                  {viewingItem.content}
                </div>

                <div className="wd-row-between">
                  <button
                    type="button"
                    className="wd-btn wd-btn-primary wd-btn-lg"
                    style={{ minWidth: 160 }}
                    onClick={handleCopyFull}
                  >
                    {copied ? (
                      <>
                        <CheckIcon />
                        <span>Copied</span>
                      </>
                    ) : (
                      <span>Copy</span>
                    )}
                  </button>

                  <div className="wd-row">
                    <button type="button" className="wd-btn" onClick={startEdit}>
                      Edit
                    </button>
                    <button
                      type="button"
                      className="wd-btn wd-btn-danger"
                      onClick={() => onDeleteItem(kind, viewingItem)}
                    >
                      Delete
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
