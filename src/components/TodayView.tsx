import { useState } from 'react';
import type { Board, BoardItem, FollowupPerson } from '../types';
import {
  addDaysYmd,
  formatDaysPassed,
  formatDueStatus,
  formatFullDayDate,
  formatShortDate,
} from '../utils/date';
import type { TodayReminderEntry, TodaySummary } from '../utils/reminders';
import { toSafeHttpUrl } from '../utils/storage';
import { CheckIcon, ExternalLinkIcon } from './Icons';

export function TodayView({
  todayYmd,
  greeting,
  summary,
  notificationPermission,
  notifDismissed,
  onEnableNotifications,
  onDismissNotifPrompt,
  onOpenPerson,
  onDonePerson,
  onSnoozePerson,
  onOpenBoard,
  onDoneBoardItem,
  onSnoozeBoardItem,
}: {
  todayYmd: string;
  greeting: string;
  summary: TodaySummary;
  notificationPermission: NotificationPermission | 'unsupported';
  notifDismissed: boolean;
  onEnableNotifications: () => void;
  onDismissNotifPrompt: () => void;
  onOpenPerson: (person: FollowupPerson) => void;
  onDonePerson: (person: FollowupPerson) => void;
  onSnoozePerson: (personId: string, newDate: string) => void;
  onOpenBoard: (board: Board) => void;
  onDoneBoardItem: (boardId: string, item: BoardItem) => void;
  onSnoozeBoardItem: (boardId: string, itemId: string, newDate: string) => void;
}) {
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [snoozeOpenId, setSnoozeOpenId] = useState<string | null>(null);

  const fullDate = formatFullDayDate(todayYmd);
  const allClear = summary.overdue.length === 0 && summary.dueToday.length === 0;

  const handleCopyMessage = async (id: string, text: string) => {
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
    } catch {
      // Ignore clipboard error
    }
  };

  const renderFollowupCard = (entry: Extract<TodayReminderEntry, { kind: 'followup' }>) => {
    const { person } = entry;
    const safeUrl = toSafeHttpUrl(person.link);
    const isCopied = copiedId === person.id;
    const isSnoozing = snoozeOpenId === `f:${person.id}`;

    return (
      <article key={`f-${person.id}`} className="wd-card wd-stack" style={{ gap: 14 }}>
        <div className="wd-row-between" style={{ alignItems: 'flex-start' }}>
          <div>
            <button
              type="button"
              onClick={() => onOpenPerson(person)}
              style={{
                border: 'none',
                background: 'transparent',
                padding: 0,
                fontSize: 20,
                fontWeight: 600,
                textAlign: 'left',
                color: 'var(--text)',
              }}
            >
              {person.name}
            </button>
            <div className="wd-row" style={{ marginTop: 6, gap: 8 }}>
              <span className="wd-hint">{formatDaysPassed(person.dateMessaged, todayYmd)}</span>
              <span className="wd-pill">{formatShortDate(person.nextFollowupDate)}</span>
            </div>
          </div>
          <span
            className={`wd-pill ${
              entry.bucket === 'overdue'
                ? 'wd-pill-danger'
                : entry.bucket === 'dueToday'
                  ? 'wd-pill-accent'
                  : ''
            }`}
          >
            {formatDueStatus(person.nextFollowupDate, todayYmd)}
          </span>
        </div>

        <div
          className="wd-prewrap"
          style={{
            fontSize: 16,
            color: person.lastMessage ? 'var(--text)' : 'var(--text-muted)',
            backgroundColor: 'var(--bg)',
            border: '1px solid var(--border)',
            borderRadius: 8,
            padding: '12px 14px',
          }}
        >
          {person.lastMessage || 'No message saved'}
        </div>

        <div className="wd-row">
          {safeUrl ? (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="wd-btn wd-btn-primary"
            >
              <span>Open LinkedIn</span>
              <ExternalLinkIcon />
            </a>
          ) : (
            <button type="button" className="wd-btn" disabled title="No link saved">
              Open LinkedIn
            </button>
          )}

          <button
            type="button"
            className="wd-btn"
            disabled={!person.lastMessage}
            onClick={() => handleCopyMessage(person.id, person.lastMessage)}
          >
            {isCopied ? (
              <>
                <CheckIcon />
                <span>Copied</span>
              </>
            ) : (
              <span>Copy Message</span>
            )}
          </button>

          <button
            type="button"
            className="wd-btn wd-btn-primary"
            onClick={() => onDonePerson(person)}
          >
            Done
          </button>

          <button
            type="button"
            className="wd-btn"
            onClick={() =>
              setSnoozeOpenId((prev) => (prev === `f:${person.id}` ? null : `f:${person.id}`))
            }
          >
            Snooze
          </button>
        </div>

        {isSnoozing && (
          <div className="wd-row" style={{ paddingTop: 4 }}>
            <span className="wd-hint">Move reminder to</span>
            {[1, 2, 4, 7].map((days) => (
              <button
                key={days}
                type="button"
                className="wd-btn wd-btn-sm"
                onClick={() => {
                  onSnoozePerson(person.id, addDaysYmd(todayYmd, days));
                  setSnoozeOpenId(null);
                }}
              >
                {days === 1 ? '1 day' : `${days} days`}
              </button>
            ))}
          </div>
        )}
      </article>
    );
  };

  const renderBoardItemCard = (entry: Extract<TodayReminderEntry, { kind: 'boardItem' }>) => {
    const { board, item } = entry;
    const safeUrl = toSafeHttpUrl(item.url);
    const isSnoozing = snoozeOpenId === `b:${board.id}:${item.id}`;
    const typeLabel =
      item.type === 'task' ? 'Task' : item.type === 'link' ? 'Link' : 'Note';

    return (
      <article key={`b-${board.id}-${item.id}`} className="wd-card wd-stack" style={{ gap: 12 }}>
        <div className="wd-row-between" style={{ alignItems: 'flex-start' }}>
          <div>
            <div className="wd-row" style={{ gap: 8, marginBottom: 6 }}>
              <span className="wd-pill">{board.name}</span>
              <span className="wd-pill">{typeLabel}</span>
            </div>
            <div style={{ fontSize: 19, fontWeight: 600 }} className="wd-prewrap">
              {item.title}
            </div>
          </div>
          <span
            className={`wd-pill ${
              entry.bucket === 'overdue'
                ? 'wd-pill-danger'
                : entry.bucket === 'dueToday'
                  ? 'wd-pill-accent'
                  : ''
            }`}
          >
            {formatDueStatus(item.reminderDate, todayYmd)}
          </span>
        </div>

        {item.details && (
          <div
            className="wd-prewrap"
            style={{
              backgroundColor: 'var(--bg)',
              border: '1px solid var(--border)',
              borderRadius: 8,
              padding: '10px 14px',
            }}
          >
            {item.details}
          </div>
        )}

        <div className="wd-row">
          {safeUrl && (
            <a
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="wd-btn wd-btn-primary"
            >
              <span>Open Link</span>
              <ExternalLinkIcon />
            </a>
          )}
          <button type="button" className="wd-btn" onClick={() => onOpenBoard(board)}>
            Open Board
          </button>
          <button
            type="button"
            className="wd-btn wd-btn-primary"
            onClick={() => onDoneBoardItem(board.id, item)}
          >
            Done
          </button>
          <button
            type="button"
            className="wd-btn"
            onClick={() =>
              setSnoozeOpenId((prev) =>
                prev === `b:${board.id}:${item.id}` ? null : `b:${board.id}:${item.id}`
              )
            }
          >
            Snooze
          </button>
        </div>

        {isSnoozing && (
          <div className="wd-row" style={{ paddingTop: 4 }}>
            <span className="wd-hint">Move reminder to</span>
            {[1, 2, 4, 7].map((days) => (
              <button
                key={days}
                type="button"
                className="wd-btn wd-btn-sm"
                onClick={() => {
                  onSnoozeBoardItem(board.id, item.id, addDaysYmd(todayYmd, days));
                  setSnoozeOpenId(null);
                }}
              >
                {days === 1 ? '1 day' : `${days} days`}
              </button>
            ))}
          </div>
        )}
      </article>
    );
  };

  const renderGroup = (
    title: string,
    emptyText: string,
    items: TodayReminderEntry[],
    accentPill: boolean
  ) => (
    <section className="wd-section">
      <h2 className="wd-section-title">
        <span>{title}</span>
        {items.length > 0 && (
          <span className={`wd-pill ${accentPill ? 'wd-pill-accent' : ''}`}>{items.length}</span>
        )}
      </h2>
      {items.length === 0 ? (
        <div className="wd-card">
          <span className="wd-hint">{emptyText}</span>
        </div>
      ) : (
        <div className="wd-stack">
          {items.map((entry) =>
            entry.kind === 'followup' ? renderFollowupCard(entry) : renderBoardItemCard(entry)
          )}
        </div>
      )}
    </section>
  );

  return (
    <div>
      <header className="wd-page-head">
        <div>
          <h1 className="wd-h1">{greeting}</h1>
          <p className="wd-subtitle">{fullDate}</p>
        </div>
      </header>

      {notificationPermission === 'default' && !notifDismissed && (
        <div className="wd-card wd-row-between" style={{ marginBottom: 22 }}>
          <div>
            <div style={{ fontWeight: 600 }}>Browser reminders</div>
            <div className="wd-hint">
              Browser notifications only work while this app is open in a browser tab
            </div>
          </div>
          <div className="wd-row">
            <button type="button" className="wd-btn wd-btn-primary" onClick={onEnableNotifications}>
              Enable Notifications
            </button>
            <button type="button" className="wd-btn" onClick={onDismissNotifPrompt}>
              Later
            </button>
          </div>
        </div>
      )}

      {allClear && (
        <div className="wd-card" style={{ marginBottom: 22 }}>
          <div style={{ fontSize: 20, fontWeight: 600 }}>You are all clear today</div>
        </div>
      )}

      {renderGroup('Overdue', 'Nothing overdue', summary.overdue, false)}
      {renderGroup('Due Today', 'Nothing due today', summary.dueToday, true)}
      {renderGroup('Coming Next', 'Nothing coming next', summary.comingNext, false)}
    </div>
  );
}
