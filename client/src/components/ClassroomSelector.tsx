import { useEffect, useRef, useState } from 'react';
import type { Building } from './CampusMap';

interface Props {
  building: Building;
  onClose: () => void;
}

export function ClassroomSelector({ building, onClose }: Props) {
  const [query, setQuery] = useState('');
  const inputRef = useRef<HTMLInputElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);

  // Auto-focus search on open
  useEffect(() => {
    inputRef.current?.focus();
  }, []);

  // Close on Escape
  useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [onClose]);

  // Close on backdrop click
  const handleBackdropClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (e.target === overlayRef.current) onClose();
  };

  const filtered = building.classrooms.filter((room) =>
    room.toLowerCase().includes(query.toLowerCase()),
  );

  return (
    <div
      ref={overlayRef}
      className="cs-overlay"
      onClick={handleBackdropClick}
      aria-modal="true"
      role="dialog"
      aria-label={`Select a classroom in ${building.name}`}
    >
      <div className="cs-panel" style={{ '--panel-color': building.color } as React.CSSProperties}>
        {/* ── Panel Header ── */}
        <div className="cs-header" style={{ backgroundColor: building.color }}>
          <div className="cs-header-left">
            <span className="cs-header-icon">{building.icon}</span>
            <div>
              <p className="cs-header-eyebrow">Select Classroom</p>
              <h2 className="cs-header-title">{building.name}</h2>
            </div>
          </div>
          <button className="cs-close-btn" onClick={onClose} aria-label="Close">
            ✕
          </button>
        </div>

        {/* ── Search Bar ── */}
        <div className="cs-search-wrap">
          <span className="cs-search-icon">🔍</span>
          <input
            ref={inputRef}
            id="classroom-search"
            type="text"
            className="cs-search-input"
            placeholder="Type to find a classroom…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoComplete="off"
          />
          {query && (
            <button className="cs-search-clear" onClick={() => setQuery('')} aria-label="Clear">
              ✕
            </button>
          )}
        </div>

        {/* ── Room Count ── */}
        <p className="cs-room-count">
          {filtered.length === building.classrooms.length
            ? `${filtered.length} rooms available`
            : `${filtered.length} of ${building.classrooms.length} rooms match`}
        </p>

        {/* ── Room List ── */}
        <ul className="cs-room-list" role="listbox" aria-label="Available classrooms">
          {filtered.length === 0 ? (
            <li className="cs-no-results">
              <span>😕</span>
              <span>No rooms match "{query}"</span>
            </li>
          ) : (
            filtered.map((room) => {
              const [roomNum, ...rest] = room.split('–');
              return (
                <li key={room} role="option" aria-selected="false">
                  <button
                    className="cs-room-btn"
                    onClick={() => {
                      // Placeholder: future ticket will wire up session creation
                      alert(`Selected: ${room}\n(Session creation coming in next ticket)`);
                    }}
                  >
                    <span
                      className="cs-room-num"
                      style={{ backgroundColor: building.color + '22', color: building.color }}
                    >
                      {roomNum.trim()}
                    </span>
                    <span className="cs-room-name">{rest.join('–').trim()}</span>
                    <span className="cs-room-arrow">→</span>
                  </button>
                </li>
              );
            })
          )}
        </ul>

        {/* ── Footer ── */}
        <div className="cs-footer">
          <span className="cs-footer-hint">Press Esc or click outside to dismiss</span>
        </div>
      </div>
    </div>
  );
}
