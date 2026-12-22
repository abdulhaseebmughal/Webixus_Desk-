import { useState } from 'react';
import type { FollowupPerson, FollowupStatus } from '../types';
import {
  addDaysYmd,
  diffDaysYmd,
  formatDaysPassed,
  formatDisplayDate,
  formatDueStatus,
  getTodayKarachi,
} from '../utils/date';
import { generateId, normalizeLink, toSafeHttpUrl } from '../utils/storage';
import { CheckIcon, CloseIcon, ExternalLinkIcon } from './Icons';

const STATUSES: FollowupStatus[] = ['Waiting', 'Replied', 'Call Booked', 'Closed'];
const QUICK_DAYS = [2, 4, 7] as const;

export function FollowupFormModal({
  initialPerson,
  existingPeople,
  onClose,
  onSave,
  onOpenExisting,
}: {
  initialPerson: FollowupPerson | null;
  existingPeople: FollowupPerson[];
  onClose: () => void;
  onSave: (person: FollowupPerson, isEdit: boolean) => void;
  onOpenExisting: (person: FollowupPerson) => void;
}) {
  const today = getTodayKarachi();
  const isEdit = Boolean(initialPerson);

  const [name, setName] = useState(initialPerson?.name ?? '');
  const [link, setLink] = useState(initialPerson?.link ?? '');
  const [dateMessaged, setDateMessaged] = useState(initialPerson?.dateMessaged || today);
  const [lastMessage, setLastMessage] = useState(initialPerson?.lastMessage ?? '');
  const [nextFollowupDate, setNextFollowupDate] = useState(
    initialPerson
      ? initialPerson.nextFollowupDate || addDaysYmd(initialPerson.dateMessaged || today, 2)
      : addDaysYmd(today, 2)
  );
  const [autoOffset, setAutoOffset] = useState<number | null>(initialPerson ? null : 2);
  const [notes, setNotes] = useState(initialPerson?.notes ?? '');
  const [status, setStatus] = useState<FollowupStatus>(initialPerson?.status ?? 'Waiting');
  const [errorMsg, setErrorMsg] = useState('');

  const normalizedInputLink = normalizeLink(link);
  const duplicateMatch = normalizedInputLink
    ? existingPeople.find(
        (p) => p.id !== initialPerson?.id && normalizeLink(p.link) === normalizedInputLink
      ) ?? null
    : null;

  const handleDateMessagedChange = (newDate: string) => {
    setDateMessaged(newDate);
    if (!isEdit && autoOffset !== null && newDate) {
      setNextFollowupDate(addDaysYmd(newDate, autoOffset));
    }
  };

  const applyQuickDays = (days: number) => {
    const base = dateMessaged || getTodayKarachi();
    setNextFollowupDate(addDaysYmd(base, days));
    setAutoOffset(days);
  };

  const activeQuickDay =
    dateMessaged && nextFollowupDate ? diffDaysYmd(dateMessaged, nextFollowupDate) : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setErrorMsg('Please enter a name');
      return;
    }

    if (duplicateMatch) {
      onOpenExisting(duplicateMatch);
      return;
    }

    const nowIso = new Date().toISOString();
    if (initialPerson) {
      const updatedHistory = [...initialPerson.history];
      const hasContentChange =
        lastMessage !== initialPerson.lastMessage || dateMessaged !== initialPerson.dateMessaged;
      if (updatedHistory.length === 0 && (lastMessage.trim() || dateMessaged)) {
        updatedHistory.push({
          id: generateId('msg'),
          date: dateMessaged || today,
          message: lastMessage,
        });
      } else if (hasContentChange && updatedHistory.length > 0) {
        const lastIdx = updatedHistory.length - 1;
        updatedHistory[lastIdx] = {
          ...updatedHistory[lastIdx],
          date: dateMessaged || updatedHistory[lastIdx].date,
          message: lastMessage,
        };
      }

      onSave(
        {
          ...initialPerson,
          name: name.trim(),
          link: link.trim(),
          dateMessaged,
          lastMessage,
          nextFollowupDate,
          notes,
          status,
          history: updatedHistory,
          updatedAt: nowIso,
        },
        true
      );
      return;
    }

    const initialHistory =
      lastMessage.trim() || dateMessaged
        ? [
            {
              id: generateId('msg'),
              date: dateMessaged || today,
              message: lastMessage,
            },
          ]
        : [];

    onSave(
      {
        id: generateId('person'),
        name: name.trim(),
        link: link.trim(),
        dateMessaged: dateMessaged || today,
        lastMessage,
        nextFollowupDate: nextFollowupDate || addDaysYmd(dateMessaged || today, 2),
        notes,
        status,
        history: initialHistory,
        createdAt: nowIso,
        updatedAt: nowIso,
      },
      false
    );
  };

  return (
    <div className="wd-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="person-form-title">
      <form className="wd-modal" onSubmit={handleSubmit}>
        <div className="wd-row-between">
          <h2 id="person-form-title" className="wd-h2">
            {isEdit ? 'Edit Person' : 'Add Person'}
          </h2>
          <button
            type="button"
            className="wd-btn wd-btn-sm"
            aria-label="Close form"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>

        {errorMsg && <div className="wd-alert wd-alert-danger">{errorMsg}</div>}

        {duplicateMatch && (
          <div className="wd-alert wd-alert-danger">
            <div className="wd-row-between">
              <span>This link is already saved for {duplicateMatch.name}</span>
              <button
                type="button"
                className="wd-btn wd-btn-sm wd-btn-primary"
                onClick={() => onOpenExisting(duplicateMatch)}
              >
                Open Old Record
              </button>
            </div>
          </div>
        )}

        <div className="wd-field">
          <label htmlFor="person-name" className="wd-label">
            Name
          </label>
          <input
            id="person-name"
            type="text"
            className="wd-input"
            placeholder="Full name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            autoFocus
            required
          />
        </div>

        <div className="wd-field">
          <label htmlFor="person-link" className="wd-label">
            LinkedIn or Navigator link
          </label>
          <input
            id="person-link"
            type="url"
            className="wd-input"
            placeholder="Paste LinkedIn or Sales Navigator link"
            value={link}
            onChange={(e) => setLink(e.target.value)}
          />
        </div>

        <div className="wd-row" style={{ alignItems: 'flex-start' }}>
          <div className="wd-field" style={{ flex: '1 1 200px' }}>
            <label htmlFor="person-date-messaged" className="wd-label">
              Date messaged
            </label>
            <input
              id="person-date-messaged"
              type="date"
              className="wd-input"
              value={dateMessaged}
              onChange={(e) => handleDateMessagedChange(e.target.value)}
            />
          </div>

          <div className="wd-field" style={{ flex: '1 1 200px' }}>
            <label htmlFor="person-next-date" className="wd-label">
              Next followup date
            </label>
            <input
              id="person-next-date"
              type="date"
              className="wd-input"
              value={nextFollowupDate}
              onChange={(e) => {
                setNextFollowupDate(e.target.value);
                setAutoOffset(null);
              }}
            />
          </div>
        </div>

        <div className="wd-field">
          <span className="wd-hint">Quick reminder</span>
          <div className="wd-row">
            {QUICK_DAYS.map((days) => (
              <button
                key={days}
                type="button"
                className={`wd-btn wd-btn-sm ${activeQuickDay === days ? 'wd-btn-accent' : ''}`}
                onClick={() => applyQuickDays(days)}
              >
                {days} days
              </button>
            ))}
          </div>
        </div>

        <div className="wd-field">
          <label htmlFor="person-message" className="wd-label">
            Message I sent
          </label>
          <textarea
            id="person-message"
            className="wd-textarea"
            placeholder="Write the message you sent"
            value={lastMessage}
            onChange={(e) => setLastMessage(e.target.value)}
          />
        </div>

        <div className="wd-field">
          <span className="wd-label">Status</span>
          <div className="wd-row">
            {STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                className={`wd-btn wd-btn-sm ${status === s ? 'wd-btn-accent' : ''}`}
                onClick={() => setStatus(s)}
              >
                {s}
              </button>
            ))}
          </div>
        </div>

        <div className="wd-field">
          <label htmlFor="person-notes" className="wd-label">
            Notes
          </label>
          <textarea
            id="person-notes"
            className="wd-textarea"
            style={{ minHeight: 80 }}
            placeholder="Optional notes"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="wd-row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="wd-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="wd-btn wd-btn-primary">
            {isEdit ? 'Save Changes' : 'Save Person'}
          </button>
        </div>
      </form>
    </div>
  );
}

export function DoneFollowupModal({
  person,
  onClose,
  onConfirm,
}: {
  person: FollowupPerson;
  onClose: () => void;
  onConfirm: (sentMessage: string, nextDate: string, status: FollowupStatus) => void;
}) {
  const today = getTodayKarachi();
  const [sentMessage, setSentMessage] = useState('');
  const [nextDate, setNextDate] = useState(addDaysYmd(today, 2));
  const [status, setStatus] = useState<FollowupStatus>('Waiting');

  const activeQuickDay = nextDate ? diffDaysYmd(today, nextDate) : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onConfirm(sentMessage, nextDate || addDaysYmd(today, 2), status);
  };

  return (
    <div className="wd-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="done-modal-title">
      <form className="wd-modal" onSubmit={handleSubmit}>
        <div className="wd-row-between">
          <h2 id="done-modal-title" className="wd-h2">
            Followup sent to {person.name}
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

        <div className="wd-field">
          <label htmlFor="done-sent-msg" className="wd-label">
            What did you send
          </label>
          <textarea
            id="done-sent-msg"
            className="wd-textarea"
            placeholder="Write the message you sent"
            value={sentMessage}
            onChange={(e) => setSentMessage(e.target.value)}
            autoFocus
          />
        </div>

        <div className="wd-field">
          <label htmlFor="done-next-date" className="wd-label">
            Next followup date
          </label>
          <input
            id="done-next-date"
            type="date"
            className="wd-input"
            value={nextDate}
            onChange={(e) => setNextDate(e.target.value)}
          />
          <div className="wd-row">
            {QUICK_DAYS.map((days) => (
              <button
                key={days}
                type="button"
                className={`wd-btn wd-btn-sm ${activeQuickDay === days ? 'wd-btn-accent' : ''}`}
                onClick={() => setNextDate(addDaysYmd(today, days))}
              >
                {days} days
              </button>
            ))}
          </div>
        </div>

        <div className="wd-field">
          <span className="wd-label">Status after sending</span>
          <div className="wd-row">
            {STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                className={`wd-btn wd-btn-sm ${status === s ? 'wd-btn-accent' : ''}`}
                onClick={() => setStatus(s)}
              >
                {s}
              </button>
            ))}
          </div>
          {status !== 'Waiting' && (
            <span className="wd-hint">Reminders stop when status is {status}</span>
          )}
        </div>

        <div className="wd-row" style={{ justifyContent: 'flex-end' }}>
          <button type="button" className="wd-btn" onClick={onClose}>
            Cancel
          </button>
          <button type="submit" className="wd-btn wd-btn-primary">
            Save Followup
          </button>
        </div>
      </form>
    </div>
  );
}

export function PersonDetailModal({
  person,
  duplicateWarning,
  todayYmd,
  onClose,
  onEdit,
  onDone,
  onSnooze,
  onChangeStatus,
  onDelete,
}: {
  person: FollowupPerson;
  duplicateWarning: boolean;
  todayYmd: string;
  onClose: () => void;
  onEdit: (person: FollowupPerson) => void;
  onDone: (person: FollowupPerson) => void;
  onSnooze: (personId: string, newDate: string) => void;
  onChangeStatus: (personId: string, status: FollowupStatus) => void;
  onDelete: (person: FollowupPerson) => void;
}) {
  const [copied, setCopied] = useState(false);

  const safeUrl = toSafeHttpUrl(person.link);

  const handleCopyLast = async () => {
    if (!person.lastMessage) return;
    try {
      await navigator.clipboard.writeText(person.lastMessage);
      setCopied(true);
      setTimeout(() => setCopied(false), 1600);
    } catch {
      // Clipboard fallback ignored
    }
  };

  return (
    <div className="wd-modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="person-detail-title">
      <div className="wd-modal wd-modal-wide">
        <div className="wd-row-between">
          <div>
            <h2 id="person-detail-title" className="wd-h2">
              {person.name}
            </h2>
            <p className="wd-hint" style={{ margin: '4px 0 0' }}>
              {formatDaysPassed(person.dateMessaged, todayYmd)}
            </p>
          </div>
          <button
            type="button"
            className="wd-btn wd-btn-sm"
            aria-label="Close record"
            onClick={onClose}
          >
            <CloseIcon />
          </button>
        </div>

        {duplicateWarning && (
          <div className="wd-alert wd-alert-danger">
            This link is already saved so the existing record was opened
          </div>
        )}

        <div className="wd-field">
          <span className="wd-label">Status</span>
          <div className="wd-row">
            {STATUSES.map((s) => (
              <button
                key={s}
                type="button"
                className={`wd-btn wd-btn-sm ${person.status === s ? 'wd-btn-accent' : ''}`}
                onClick={() => onChangeStatus(person.id, s)}
              >
                {s}
              </button>
            ))}
          </div>
          <span className="wd-hint">
            {person.status === 'Waiting'
              ? person.nextFollowupDate
                ? `Next followup ${formatDisplayDate(person.nextFollowupDate)} (${formatDueStatus(person.nextFollowupDate, todayYmd)})`
                : 'No reminder date set'
              : 'Reminders are stopped for this person'}
          </span>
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
            <button type="button" className="wd-btn" disabled>
              Open LinkedIn
            </button>
          )}
          <button
            type="button"
            className="wd-btn"
            disabled={!person.lastMessage}
            onClick={handleCopyLast}
          >
            {copied ? (
              <>
                <CheckIcon />
                <span>Copied</span>
              </>
            ) : (
              <span>Copy Message</span>
            )}
          </button>
          <button type="button" className="wd-btn wd-btn-primary" onClick={() => onDone(person)}>
            Done
          </button>
          <button type="button" className="wd-btn" onClick={() => onEdit(person)}>
            Edit
          </button>
          <button type="button" className="wd-btn wd-btn-danger" onClick={() => onDelete(person)}>
            Delete
          </button>
        </div>

        {person.status === 'Waiting' && (
          <div className="wd-field">
            <span className="wd-hint">Snooze reminder from today</span>
            <div className="wd-row">
              {[1, 2, 4, 7].map((days) => (
                <button
                  key={days}
                  type="button"
                  className="wd-btn wd-btn-sm"
                  onClick={() => onSnooze(person.id, addDaysYmd(todayYmd, days))}
                >
                  {days === 1 ? '1 day' : `${days} days`}
                </button>
              ))}
            </div>
          </div>
        )}

        {person.notes && (
          <div className="wd-field">
            <span className="wd-label">Notes</span>
            <div className="wd-alert wd-prewrap">{person.notes}</div>
          </div>
        )}

        <div className="wd-field">
          <span className="wd-label">Message history</span>
          {person.history.length === 0 ? (
            <p className="wd-hint" style={{ margin: 0 }}>
              No messages logged yet
            </p>
          ) : (
            <div className="wd-stack" style={{ gap: 10 }}>
              {[...person.history].reverse().map((entry) => (
                <div
                  key={entry.id}
                  style={{
                    padding: '12px 14px',
                    borderRadius: 8,
                    border: '1px solid var(--border)',
                    backgroundColor: 'var(--bg)',
                  }}
                >
                  <div className="wd-hint" style={{ marginBottom: 4 }}>
                    {formatDisplayDate(entry.date)}
                  </div>
                  <div className="wd-prewrap">
                    {entry.message || 'No message text recorded'}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
