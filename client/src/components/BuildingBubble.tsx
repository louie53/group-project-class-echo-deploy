import { useNavigate } from 'react-router-dom';

import type { Building, ClassroomApi } from '../types';
import type { BubbleState } from '../hooks/useMapZoom';

interface BuildingBubbleProps {
  activeBuilding: Building;
  bubbleState: BubbleState;
  classroomsLoading: boolean;
  query: string;
  setQuery: (q: string) => void;
  filtered: ClassroomApi[];
  onMouseEnter: () => void;
  onMouseLeave: () => void;
}

export default function BuildingBubble({
  activeBuilding,
  bubbleState,
  classroomsLoading,
  query,
  setQuery,
  filtered,
  onMouseEnter,
  onMouseLeave,
}: BuildingBubbleProps) {
  const navigate = useNavigate();

  return (
    <div
      style={bubbleState.style}
      className={`campus-bubble-wrapper ${bubbleState.showRight ? 'campus-bubble--right' : 'campus-bubble--left'}`}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      onWheel={(e) => e.stopPropagation()}
    >
      <div className="campus-bubble-tail" />

      <div className="campus-bubble">
        {/* ── Header ── */}
        <div className="campus-bubble-header" style={{ backgroundColor: activeBuilding.color }}>
          <span className="campus-bubble-icon">{activeBuilding.icon}</span>
          <div>
            <p className="campus-bubble-eyebrow">Select Classroom</p>
            <h3 className="campus-bubble-name">{activeBuilding.name}</h3>
          </div>
        </div>

        {/* ── Search ── */}
        <div className="campus-bubble-search">
          <span className="campus-bubble-search-icon">🔍</span>
          <input
            type="text"
            className="campus-bubble-input"
            placeholder="Type to find a room…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onClick={(e) => e.stopPropagation()}
            autoComplete="off"
          />
          {query && (
            <button
              className="campus-bubble-clear"
              onClick={(e) => {
                e.stopPropagation();
                setQuery('');
              }}
              aria-label="Clear"
            >
              ✕
            </button>
          )}
        </div>

        {/* ── Room count ── */}
        <p className="campus-bubble-count">
          {classroomsLoading
            ? 'Loading…'
            : `${filtered.length} room${filtered.length !== 1 ? 's' : ''} available`}
        </p>

        {/* ── Room list ── */}
        <ul className="cs-room-list">
          {classroomsLoading ? (
            <li className="campus-bubble-empty">Loading rooms…</li>
          ) : filtered.length === 0 ? (
            <li className="campus-bubble-empty">
              {query ? `No rooms match "${query}"` : 'No rooms available'}
            </li>
          ) : (
            filtered.map((room) => (
              <li key={room._id}>
                <button
                  className="cs-room-btn"
                  style={{ '--panel-color': activeBuilding.color } as React.CSSProperties}
                  onClick={(e) => {
                    e.stopPropagation();
                    navigate(`/focus-room/${room._id}`, {
                      state: { classroom: room, building: activeBuilding },
                    });
                  }}
                >
                  <span
                    className="cs-room-num"
                    style={{ color: activeBuilding.color, background: `${activeBuilding.color}1a` }}
                  >
                    {room.roomNumber}
                  </span>
                  <span className="cs-room-name">{room.name}</span>
                  <span className="cs-room-arrow">›</span>
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
