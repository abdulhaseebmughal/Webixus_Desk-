import { useState } from 'react';
import type { FollowupPerson, FollowupStatus } from '../types';
import { formatDaysPassed, formatDueStatus, formatShortDate } from '../utils/date';
import { toSafeHttpUrl } from '../utils/storage';
import { CheckIcon, ExternalLinkIcon, PlusIcon } from './Icons';

const STATUS_FILTERS: Array<'All' | FollowupStatus> = [
  'All',
  'Waiting',
  'Replied',
  'Call Booked',
  'Closed',
];

export function FollowupsView({
  people,
  todayYmd,
  onAddPerson,
  onOpenPerson,
  onDonePerson,
}: {
  people: FollowupPerson[];
  todayYmd: string;
  onAddPerson: () => void;
  onOpenPerson: (person: FollowupPerson) => void;
  onDonePerson: (person: FollowupPerson) => void;
}) {
  const [nameQuery, setNameQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | FollowupStatus>('All');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const filtered = people
    .filter((p) => {
      if (statusFilter !== 'All' && p.status !== statusFilter) return false;
      if (nameQuery.trim() && !p.name.toLowerCase().includes(nameQuery.trim().toLowerCase())) {
        return false;
      }
      return true;
    })
    .sort((a, b) => {
      if (a.status === 'Waiting' && b.status !== 'Waiting') return -1;
      if (a.status !== 'Waiting' && b.status === 'Waiting') return 1;
      return (a.nextFollowupDate || '9999').localeCompare(b.nextFollowupDate || '9999');
    });

  const handleCopy = async (e: React.MouseEvent, person: FollowupPerson) => {
    e.stopPropagation();
    if (!person.lastMessage) return;
    try {
      await navigator.clipboard.writeText(person.lastMessage);
      setCopiedId(person.id);
      setTimeout(() => setCopiedId((prev) => (prev === person.id ? null : prev)), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  return (
    <div>
      <header className="wd-page-head">
        <div>
          <h1 className="wd-h1">Followups</h1>
          <p className="wd-subtitle">Keep track of LinkedIn messages and reminder dates</p>
        </div>
        <button type="button" className="wd-btn wd-btn-primary wd-btn-lg" onClick={onAddPerson}>
          <PlusIcon />
          <span>Add Person</span>
        </button>
      </header>

      <div className="wd-card wd-stack" style={{ marginBottom: 20, gap: 14 }}>
        <input
          type="search"
          className="wd-input"
          placeholder="Search by name"
          value={nameQuery}
          onChange={(e) => setNameQuery(e.target.value)}
          aria-label="Search followups by name"
        />

        <div className="wd-row">
          {STATUS_FILTERS.map((status) => (
            <button
              key={status}
              type="button"
              className={`wd-btn wd-btn-sm ${statusFilter === status ? 'wd-btn-accent' : ''}`}
              onClick={() => setStatusFilter(status)}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      {filtered.length === 0 ? (
        <div className="wd-card">
          <p className="wd-hint" style={{ margin: 0 }}>
            {people.length === 0
              ? 'No people added yet'
              : 'No matching followups found'}
          </p>
        </div>
      ) : (
        <div className="wd-stack">
          {filtered.map((person) => {
            const safeUrl = toSafeHttpUrl(person.link);
            const isCopied = copiedId === person.id;
            const isWaiting = person.status === 'Waiting';

            return (
              <article
                key={person.id}
                className="wd-card wd-card-clickable wd-stack"
                style={{ gap: 12 }}
                onClick={() => onOpenPerson(person)}
              >
                <div className="wd-row-between" style={{ alignItems: 'flex-start' }}>
                  <div>
                    <div style={{ fontSize: 20, fontWeight: 600 }}>{person.name}</div>
                    <div className="wd-row" style={{ marginTop: 6, gap: 8 }}>
                      <span className={`wd-pill ${isWaiting ? 'wd-pill-accent' : ''}`}>
                        {person.status}
                      </span>
                      <span className="wd-hint">
                        {formatDaysPassed(person.dateMessaged, todayYmd)}
                      </span>
                    </div>
                  </div>
                  <span className="wd-pill">
                    {isWaiting
                      ? `${formatShortDate(person.nextFollowupDate)} ${formatDueStatus(person.nextFollowupDate, todayYmd)}`
                      : 'Reminders stopped'}
                  </span>
                </div>

                {person.lastMessage && (
                  <div
                    className="wd-clamp-2"
                    style={{
                      backgroundColor: 'var(--bg)',
                      border: '1px solid var(--border)',
                      borderRadius: 8,
                      padding: '10px 14px',
                    }}
                  >
                    {person.lastMessage}
                  </div>
                )}

                <div className="wd-row" onClick={(e) => e.stopPropagation()}>
                  {safeUrl ? (
                    <a
                      href={safeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="wd-btn wd-btn-primary wd-btn-sm"
                    >
                      <span>Open LinkedIn</span>
                      <ExternalLinkIcon />
                    </a>
                  ) : (
                    <button type="button" className="wd-btn wd-btn-sm" disabled>
                      Open LinkedIn
                    </button>
                  )}

                  <button
                    type="button"
                    className="wd-btn wd-btn-sm"
                    disabled={!person.lastMessage}
                    onClick={(e) => handleCopy(e, person)}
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
                    className="wd-btn wd-btn-sm"
                    onClick={() => onDonePerson(person)}
                  >
                    Done
                  </button>

                  <button
                    type="button"
                    className="wd-btn wd-btn-sm"
                    onClick={() => onOpenPerson(person)}
                  >
                    History ({person.history.length})
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
