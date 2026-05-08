import { MapPin } from 'lucide-react';
import { useNavigate } from 'react-router-dom';

import type { BubbleState } from '../hooks/useMapZoom';
import type { Building, ClassroomApi } from '../types';
import { useCurrentRoom } from '../hooks/useCurrentRoom';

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
  const { enterRoom } = useCurrentRoom();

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
            placeholder="Search room (e.g. 101)..."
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
                  style={
                    {
                      '--panel-color': activeBuilding.color,
                      alignItems: 'center',
                    } as React.CSSProperties
                  }
                  onClick={(e) => {
                    e.stopPropagation();
                    // Hand the full classroom + building to the global Host
                    // before navigating. The RoomRouteBinder will also call
                    // enterRoom with the id alone (for deep-link / refresh
                    // cases), and the merge logic preserves the richer data
                    // we provide here.
                    enterRoom(room._id, room, activeBuilding);
                    navigate(`/focus-room/${room._id}`);
                  }}
                >
                  <div
                    style={{
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'flex-start',
                      flex: 1,
                      gap: '2px',
                    }}
                  >
                    <span
                      className="cs-room-name"
                      style={{ fontWeight: 800, fontSize: '0.85rem', color: 'var(--ink)' }}
                    >
                      {room.name}
                    </span>
                    <span
                      style={{
                        fontSize: '0.65rem',
                        color: 'var(--ink-light)',
                        display: 'flex',
                        alignItems: 'center',
                        gap: '4px',
                        fontWeight: 500,
                      }}
                    >
                      <MapPin size={10} color="currentColor" />
                      {activeBuilding.name} (Floor {room.floor})
                    </span>
                  </div>

                  <span
                    style={{
                      fontSize: '0.6rem',
                      fontWeight: 700,
                      color: 'var(--ink-light)',
                      background: 'var(--bg)',
                      border: '1px solid var(--border)',
                      padding: '2px 5px',
                      borderRadius: '4px',
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                    }}
                  >
                    {room.roomType.replace('_', ' ')}
                  </span>
                  <span className="cs-room-arrow" style={{ marginLeft: '4px' }}>
                    ›
                  </span>
                </button>
              </li>
            ))
          )}
        </ul>
      </div>
    </div>
  );
}
