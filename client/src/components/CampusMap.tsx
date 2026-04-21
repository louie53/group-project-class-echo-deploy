import { useCallback, useEffect, useRef, useState } from 'react';
import campusMapImg from '../assets/CampusMap.png';

// ─────────────────────────────────────────────
// Building hot-zone definitions (% of container)
// ─────────────────────────────────────────────
export interface Building {
  id: string;
  name: string;
  x: number;
  y: number;
  w: number;
  h: number;
  classrooms: string[];
  color: string;
  icon: string;
}

const BUILDINGS: Building[] = [
  {
    id: 'clock-tower',
    name: 'Clock Tower (Old Arts)',
    x: 42.5, y: 13, w: 15, h: 26,
    color: '#6366f1', icon: '🏛️',
    classrooms: [
      '101 – Lecture Hall A', '102 – Tutorial Room B',
      '201 – Seminar Room', '202 – Exhibition Hall', '301 – Conference Suite',
    ],
  },
  {
    id: 'arts-north',
    name: 'Arts North Building',
    x: 26, y: 20, w: 13, h: 18,
    color: '#f97316', icon: '🎓',
    classrooms: [
      '101 – Humanities Hall', '102 – Languages Lab',
      '201 – Philosophy Room', '202 – History Archive',
    ],
  },
  {
    id: 'science-bldg',
    name: 'Science Building',
    x: 60, y: 15, w: 18, h: 21,
    color: '#3b82f6', icon: '🔬',
    classrooms: [
      '301 – Physics Lab', '302 – Chemistry Lab', '303 – Biology Lab',
      '401 – Research Hub', '402 – Computer Lab', '403 – Data Science Suite',
    ],
  },
  {
    id: 'library',
    name: 'Kate Edger Library',
    x: 4, y: 28, w: 10, h: 16,
    color: '#ef4444', icon: '📚',
    classrooms: [
      'Level 1 – Silent Study', 'Level 2 – Group Study A',
      'Level 2 – Group Study B', 'Level 3 – Special Collections', 'Level 4 – Postgrad Suite',
    ],
  },
  {
    id: 'rec-center',
    name: 'Recreation Centre',
    x: 1, y: 65, w: 16, h: 25,
    color: '#14b8a6', icon: '🏃',
    classrooms: [
      'G01 – Main Hall', 'G02 – Fitness Studio',
      '101 – Squash Courts', '102 – Meeting Room A',
    ],
  },
  {
    id: 'arts-south',
    name: 'Arts South',
    x: 28, y: 55, w: 14, h: 19,
    color: '#f59e0b', icon: '🎨',
    classrooms: [
      '101 – Drawing Studio', '102 – Painting Room',
      '201 – Sculpture Workshop', '202 – Digital Media Lab',
    ],
  },
  {
    id: 'engineering',
    name: 'Engineering Block',
    x: 59, y: 64, w: 14, h: 16,
    color: '#10b981', icon: '⚙️',
    classrooms: [
      '201 – Workshop A', '202 – Workshop B', '301 – CAD Lab',
      '302 – Robotics Lab', '303 – Electronics Room',
    ],
  },
  {
    id: 'business',
    name: 'Business School',
    x: 82, y: 47, w: 14, h: 16,
    color: '#8b5cf6', icon: '💼',
    classrooms: [
      'G01 – Trading Room', 'G02 – Case Study Hall',
      '101 – Finance Lab', '201 – Boardroom Suite', '202 – Innovation Hub',
    ],
  },
  {
    id: 'law-bldg',
    name: 'Law Building',
    x: 29, y: 88, w: 13, h: 20,
    color: '#64748b', icon: '⚖️',
    classrooms: [
      'G01 – Moot Court', '101 – Law Library',
      '201 – Seminar Suite A', '202 – Seminar Suite B',
    ],
  },
  {
    id: 'architecture',
    name: 'Architecture & Planning',
    x: 55, y: 88, w: 20, h: 14,
    color: '#ec4899', icon: '📐',
    classrooms: [
      'G01 – Design Studio', '101 – Model Workshop',
      '201 – Planning Lab', '301 – Exhibition Space',
    ],
  },
];

// ─────────────────────────────────────────────
// Zoom constants
// ─────────────────────────────────────────────
const MIN_SCALE = 1;
const MAX_SCALE = 4;
const ZOOM_STEP = 0.3;

function clamp(v: number, lo: number, hi: number) {
  return Math.max(lo, Math.min(hi, v));
}

// ─────────────────────────────────────────────
// Component
// ─────────────────────────────────────────────
export default function CampusMap() {
  // ── Hover / classroom state ──
  const [activeId, setActiveId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Zoom & pan state ──
  const [scale, setScale] = useState(1);
  const [translate, setTranslate] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragOrigin = useRef({ mx: 0, my: 0, tx: 0, ty: 0 });

  const containerRef = useRef<HTMLDivElement>(null);

  const activeBuilding = BUILDINGS.find((b) => b.id === activeId) ?? null;

  // ── Hover helpers ──
  const show = useCallback((bldg: Building) => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
    setActiveId((prev) => {
      if (prev !== bldg.id) setQuery('');
      return bldg.id;
    });
  }, []);

  const scheduleHide = useCallback(() => {
    hideTimer.current = setTimeout(() => { setActiveId(null); setQuery(''); }, 150);
  }, []);

  const cancelHide = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
  }, []);

  const filtered = activeBuilding
    ? activeBuilding.classrooms.filter((r) =>
      r.toLowerCase().includes(query.toLowerCase()),
    )
    : [];

  // ── Clamp translate so map always fills viewport ──
  const clampT = useCallback((tx: number, ty: number, s: number) => {
    const cont = containerRef.current;
    if (!cont) return { x: tx, y: ty };
    return {
      x: clamp(tx, -(cont.clientWidth * (s - 1)), 0),
      y: clamp(ty, -(cont.clientHeight * (s - 1)), 0),
    };
  }, []);

  // ── Wheel zoom (zoom at cursor) ──
  const handleWheel = useCallback((e: WheelEvent) => {
    // If the scroll originated inside the bubble card, let it scroll naturally
    const target = e.target as HTMLElement;
    if (target.closest('.campus-bubble')) return;

    e.preventDefault();
    const cont = containerRef.current;
    if (!cont) return;
    const rect = cont.getBoundingClientRect();
    const cx = e.clientX - rect.left;
    const cy = e.clientY - rect.top;

    setScale((prev) => {
      const next = clamp(prev + (e.deltaY < 0 ? ZOOM_STEP : -ZOOM_STEP), MIN_SCALE, MAX_SCALE);
      setTranslate((pt) =>
        clampT(
          cx - (cx - pt.x) * (next / prev),
          cy - (cy - pt.y) * (next / prev),
          next,
        ),
      );
      return next;
    });
  }, [clampT]);

  useEffect(() => {
    const cont = containerRef.current;
    if (!cont) return;
    cont.addEventListener('wheel', handleWheel, { passive: false });
    return () => cont.removeEventListener('wheel', handleWheel);
  }, [handleWheel]);

  // ── Drag pan ──
  const onMouseDown = (e: React.MouseEvent) => {
    if (scale <= 1) return;
    e.preventDefault();
    setIsDragging(true);
    dragOrigin.current = { mx: e.clientX, my: e.clientY, tx: translate.x, ty: translate.y };
  };

  const onMouseMove = (e: React.MouseEvent) => {
    if (!isDragging) return;
    setTranslate(
      clampT(
        dragOrigin.current.tx + (e.clientX - dragOrigin.current.mx),
        dragOrigin.current.ty + (e.clientY - dragOrigin.current.my),
        scale,
      ),
    );
  };

  const onMouseUp = () => setIsDragging(false);
  const onMouseLeaveContainer = () => setIsDragging(false);

  // ── Button zoom (zoom toward centre) ──
  const zoomToward = useCallback((direction: 1 | -1) => {
    const cont = containerRef.current;
    if (!cont) return;
    const cx = cont.clientWidth / 2;
    const cy = cont.clientHeight / 2;
    setScale((prev) => {
      const next = clamp(prev + direction * ZOOM_STEP, MIN_SCALE, MAX_SCALE);
      setTranslate((pt) =>
        clampT(
          cx - (cx - pt.x) * (next / prev),
          cy - (cy - pt.y) * (next / prev),
          next,
        ),
      );
      return next;
    });
  }, [clampT]);

  const resetZoom = () => { setScale(1); setTranslate({ x: 0, y: 0 }); };

  // ── Smart Bubble screen-space position (left/right placement) ──
  const getBubbleState = () => {
    if (!activeBuilding || !containerRef.current) return null;
    const { clientWidth: cw, clientHeight: ch } = containerRef.current;

    // Building boundaries in screen-space
    const buildingRightEdge = ((activeBuilding.x + activeBuilding.w) / 100) * cw * scale + translate.x;
    const buildingLeftEdge  = (activeBuilding.x / 100) * cw * scale + translate.x;
    const screenCenterY     = ((activeBuilding.y + activeBuilding.h / 2) / 100) * ch * scale + translate.y;
    const screenCenterX     = ((activeBuilding.x + activeBuilding.w / 2) / 100) * cw * scale + translate.x;

    const bubbleWidth = 560;
    
    // Default: choose based on which half of the screen the building is in
    let showRight = screenCenterX < cw / 2;
    
    let leftPos = showRight ? buildingRightEdge + 16 : buildingLeftEdge - bubbleWidth - 16;

    // Failsafe clamping for edge cases
    if (showRight && leftPos + bubbleWidth > cw - 16) {
      showRight = false;
      leftPos = buildingLeftEdge - bubbleWidth - 16;
    } else if (!showRight && leftPos < 16) {
      showRight = true;
      leftPos = buildingRightEdge + 16;
    }

    // Final horizontal clamp so bubble never goes off-screen
    leftPos = clamp(leftPos, 12, cw - bubbleWidth - 12);

    // Clamp Y to stay on screen (vertically centered)
    const halfHeight = 220; // Generous half height of bubble
    let clampedY = screenCenterY;
    if (clampedY - halfHeight < 8) clampedY = halfHeight + 8;
    if (clampedY + halfHeight > ch - 8) clampedY = ch - halfHeight - 8;

    const tailOffset = screenCenterY - clampedY;

    return {
      showRight,
      style: {
        left: leftPos,
        top: clampedY,
        transform: 'translateY(-50%)',
        '--bubble-color': activeBuilding.color,
        '--tail-offset': `${tailOffset}px`,
      } as React.CSSProperties
    };
  };

  const bubbleState = getBubbleState();

  return (
    <div className="campus-map-wrapper">
      <div
        ref={containerRef}
        className="campus-map-container"
        style={{ cursor: scale > 1 ? (isDragging ? 'grabbing' : 'grab') : 'default' }}
        onMouseDown={onMouseDown}
        onMouseMove={onMouseMove}
        onMouseUp={onMouseUp}
        onMouseLeave={onMouseLeaveContainer}
      >
        {/* ── Inner scalable layer (image + zones + pins) ── */}
        <div
          className="campus-map-inner"
          style={{
            transform: `translate(${translate.x}px, ${translate.y}px) scale(${scale})`,
          }}
        >
          <img
            src={campusMapImg}
            alt="UoA Campus"
            className="campus-map-img"
            draggable={false}
          />

          {/* Building zones */}
          {BUILDINGS.map((bldg) => (
            <button
              key={bldg.id}
              className={`campus-zone ${activeId === bldg.id ? 'campus-zone--active' : ''}`}
              style={{
                left: `${bldg.x}%`, top: `${bldg.y}%`,
                width: `${bldg.w}%`, height: `${bldg.h}%`,
                '--zone-color': bldg.color,
              } as React.CSSProperties}
              onMouseEnter={() => { if (!isDragging) show(bldg); }}
              onMouseLeave={scheduleHide}
              aria-label={bldg.name}
            />
          ))}

          {/* Pin icons */}
          {BUILDINGS.map((bldg) => (
            <div
              key={`pin-${bldg.id}`}
              className={`campus-pin ${activeId === bldg.id ? 'campus-pin--active' : ''}`}
              style={{
                left: `${bldg.x + bldg.w / 2}%`,
                top: `${bldg.y}%`,
                '--pin-color': bldg.color,
              } as React.CSSProperties}
            >
              <span className="campus-pin-icon">{bldg.icon}</span>
            </div>
          ))}
        </div>

        {/* ── Bubble card — outside the transform, screen-space positioned ── */}
        {activeBuilding && bubbleState && (
          <div
            className={`campus-bubble ${bubbleState.showRight ? 'campus-bubble--right' : 'campus-bubble--left'}`}
            style={bubbleState.style}
            onMouseEnter={cancelHide}
            onMouseLeave={scheduleHide}
            onWheel={(e) => e.stopPropagation()}
          >
            <div className="campus-bubble-header" style={{ backgroundColor: activeBuilding.color }}>
              <span className="campus-bubble-icon">{activeBuilding.icon}</span>
              <div>
                <p className="campus-bubble-eyebrow">Select Classroom</p>
                <h3 className="campus-bubble-name">{activeBuilding.name}</h3>
              </div>
            </div>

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
                  onClick={(e) => { e.stopPropagation(); setQuery(''); }}
                  aria-label="Clear"
                >✕</button>
              )}
            </div>

            <p className="campus-bubble-count">
              {filtered.length} room{filtered.length !== 1 ? 's' : ''} available
            </p>

            <ul className="campus-bubble-list">
              {filtered.length === 0 ? (
                <li className="campus-bubble-empty">No rooms match "{query}"</li>
              ) : filtered.map((room) => {
                const dash = room.indexOf('–');
                const num = dash >= 0 ? room.slice(0, dash).trim() : room;
                const name = dash >= 0 ? room.slice(dash + 1).trim() : '';
                // deterministic hue offset per room for illustration variety
                const hueShift = (num.charCodeAt(0) || 0) % 60;
                return (
                  <li key={room}>
                    <button
                      className="campus-bubble-room"
                      onClick={(e) => {
                        e.stopPropagation();
                        alert(`Selected: ${room}\n(Session creation coming in next ticket)`);
                      }}
                    >
                      {/* Virtual classroom illustration */}
                      <div className="campus-bubble-room-img">
                        <svg viewBox="0 0 200 90" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
                          {/* room floor */}
                          <rect x="0" y="0" width="200" height="90" fill="none" />
                          {/* back wall whiteboard */}
                          <rect x="20" y="10" width="160" height="38" rx="3" fill="white" fillOpacity="0.55" />
                          <rect x="24" y="14" width="152" height="30" rx="2" fill="white" fillOpacity="0.35" />
                          {/* writing lines on board */}
                          <line x1="32" y1="22" x2="110" y2="22" stroke={activeBuilding?.color ?? '#6366f1'} strokeWidth="1.4" strokeOpacity="0.6" />
                          <line x1="32" y1="28" x2="88" y2="28" stroke={activeBuilding?.color ?? '#6366f1'} strokeWidth="1.4" strokeOpacity="0.4" />
                          <line x1="32" y1="34" x2="100" y2="34" stroke={activeBuilding?.color ?? '#6366f1'} strokeWidth="1.4" strokeOpacity="0.5" />
                          {/* desk rows */}
                          {[60, 72, 84].map((y, ri) =>
                            [22, 54, 86, 118, 150].map((x, ci) => (
                              <rect key={`d-${ri}-${ci}`} x={x} y={y} width="22" height="9" rx="2"
                                fill="white" fillOpacity={0.45 + (ri + ci) * 0.03} />
                            ))
                          )}
                          {/* teacher desk */}
                          <rect x="76" y="51" width="48" height="8" rx="3" fill="white" fillOpacity="0.65" />
                          {/* room number badge overlay */}
                          <text x="174" y="86" textAnchor="end" fontSize="8" fontWeight="800"
                            fill={activeBuilding?.color ?? '#6366f1'} fillOpacity="0.7"
                            fontFamily="Inter, sans-serif"
                          >{num}</text>
                        </svg>
                      </div>
                      <div className="campus-bubble-room-info">
                        <span
                          className="campus-bubble-room-num"
                          style={{ color: activeBuilding?.color, background: `${activeBuilding?.color}1a` }}
                        >{num}</span>
                        <span className="campus-bubble-room-name">{name}</span>
                      </div>
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="campus-bubble-tail" />
          </div>
        )}

        {/* ── Zoom controls ── */}
        <div className="campus-zoom-controls">
          <button
            className="campus-zoom-btn"
            onClick={() => zoomToward(1)}
            disabled={scale >= MAX_SCALE}
            aria-label="Zoom in"
            title="Zoom in"
          >＋</button>

          <button
            className="campus-zoom-btn campus-zoom-pct"
            onClick={resetZoom}
            title="Reset zoom"
            aria-label="Reset zoom"
          >
            {Math.round(scale * 100)}%
          </button>

          <button
            className="campus-zoom-btn"
            onClick={() => zoomToward(-1)}
            disabled={scale <= MIN_SCALE}
            aria-label="Zoom out"
            title="Zoom out"
          >－</button>
        </div>

        {/* ── Hint when zoomed in ── */}
        {scale > 1 && (
          <div className="campus-drag-hint">
            🖱️ Drag to pan
          </div>
        )}
      </div>
    </div>
  );
}
