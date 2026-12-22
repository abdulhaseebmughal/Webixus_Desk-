import { useEffect, useRef, useState } from 'react';
import type { AppState } from '../types';
import { searchApp, type GlobalSearchResult } from '../utils/reminders';
import { CloseIcon, SearchIcon } from './Icons';

export function GlobalSearchBar({
  state,
  onSelectResult,
}: {
  state: AppState;
  onSelectResult: (result: GlobalSearchResult) => void;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);

  const results = searchApp(state, query);

  useEffect(() => {
    const onPointerDown = (e: PointerEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
      }
    };
    document.addEventListener('pointerdown', onPointerDown);
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('keydown', onKeyDown);
    };
  }, []);

  const handlePick = (result: GlobalSearchResult) => {
    onSelectResult(result);
    setOpen(false);
    setQuery('');
  };

  return (
    <div ref={wrapRef} style={{ position: 'relative', width: '100%' }}>
      <div className="wd-search-wrap">
        <SearchIcon style={{ color: 'var(--text-muted)', flexShrink: 0 }} />
        <input
          type="search"
          className="wd-search-input"
          placeholder="Search anything"
          aria-label="Search the whole app"
          value={query}
          onFocus={() => setOpen(true)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
        />
        {query && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQuery('');
              setOpen(false);
            }}
            style={{
              border: 'none',
              background: 'transparent',
              padding: 2,
              display: 'inline-flex',
              color: 'var(--text-muted)',
            }}
          >
            <CloseIcon />
          </button>
        )}
      </div>

      {open && query.trim().length > 0 && (
        <div className="wd-search-dropdown" role="listbox" aria-label="Search results">
          {results.length === 0 ? (
            <div style={{ padding: '12px 14px' }} className="wd-hint">
              No results found
            </div>
          ) : (
            results.map((result) => (
              <button
                key={`${result.type}-${result.id}`}
                type="button"
                className="wd-search-result"
                onClick={() => handlePick(result)}
              >
                <div className="wd-row-between" style={{ width: '100%' }}>
                  <span style={{ fontWeight: 600 }}>{result.title}</span>
                  <span className="wd-pill">{result.sectionLabel}</span>
                </div>
                {result.subtitle && (
                  <span
                    className="wd-hint"
                    style={{
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                      width: '100%',
                    }}
                  >
                    {result.subtitle}
                  </span>
                )}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );
}
