// This file co-locates the SEATS table and seat/character types alongside the
// component because they are intrinsically tied to the seating coordinates.
// Vite's fast-refresh prefers files that only export components, but splitting
// this file would just shuffle a tightly-coupled definition into another
// module — disable the rule for clarity.
/* eslint-disable react-refresh/only-export-components */
import { useRef, useCallback, useState, useEffect } from 'react';
import { Users } from 'lucide-react';
import type { RoomUser } from '../types';
import focusRoomBg from '../assets/focus-room/focus_room_bg.png';
import type { CharacterSprite } from '../constants/characterSprites';

interface DynamicDisplayProps {
  roomName: string;
  users: RoomUser[];
  /**
   * Controlled list of seated characters. Owner of this prop is fully
   * responsible for adding/removing entries (e.g. via a socket hook).
   */
  seatedCharacters: SeatedCharacter[];
  /**
   * Fired when the user clicks a seat. The parent decides what to do
   * (e.g. emit room:seat over websocket). The component itself does not
   * mutate any local seating state.
   */
  onSeatClick?: (seatId: string) => void;
  /** Seat the local user is moving to; renders a spinner there until cleared. */
  pendingSeatId?: string | null;
  /** Optional element rendered next to the room title (e.g. a fullscreen toggle). */
  headerExtra?: React.ReactNode;
}

export interface Seat {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Seated character display info */
export interface CharacterInfo {
  nickname: string;
  nationality: string;
  major: string;
  thoughts: string[];
}

/** Seated character state */
export interface SeatedCharacter {
  seatId: string;
  sprite: CharacterSprite;
  info: CharacterInfo;
}

const IMAGE_WIDTH = 2816;
const IMAGE_HEIGHT = 1536;

/**
 * Bubble design base width: design with fixed px values at this base,
 * scaled at runtime via transform: scale()
 */
const BUBBLE_DESIGN_BASE = 2450;
/** Bubble design width (px, based on design base) */
const BUBBLE_DESIGN_WIDTH = 120;

// Bubble hover scale multiplier
const BUBBLE_HOVER_SCALE = 1.8;

// Bubble fade in/out duration (ms) — applies to the whole white box
const BUBBLE_FADE_DURATION = 250;
// Typewriter interval per character (ms) — slower feels like the character
// is speaking word by word rather than streaming AI tokens
const TYPE_INTERVAL_MS = 90;
// Hold after a thought finishes typing before advancing to the next (ms)
const POST_TYPE_HOLD_MS = 2500;

// Convert pixel coordinates to percentages
const toPercent = (seats: Seat[]): Seat[] =>
  seats.map((s) => ({
    id: s.id,
    x: (s.x / IMAGE_WIDTH) * 100,
    y: (s.y / IMAGE_HEIGHT) * 100,
    width: (s.width / IMAGE_WIDTH) * 100,
    height: (s.height / IMAGE_HEIGHT) * 100,
  }));

const SEATS_RAW: Seat[] = [
  { id: 'seat-row1-01', x: 212, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-02', x: 356, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-03', x: 500, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-04', x: 644, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-05', x: 788, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-06', x: 932, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-07', x: 1076, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-08', x: 1220, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-09', x: 1364, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-10', x: 1508, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-11', x: 1652, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-12', x: 1796, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-13', x: 1940, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-14', x: 2084, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-15', x: 2226, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-16', x: 2370, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-17', x: 2513, y: 396, width: 90, height: 80 },
  // Row 2
  { id: 'seat-row2-01', x: 212, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-02', x: 356, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-03', x: 500, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-04', x: 644, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-05', x: 788, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-06', x: 932, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-07', x: 1076, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-08', x: 1220, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-09', x: 1364, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-10', x: 1508, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-11', x: 1652, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-12', x: 1796, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-13', x: 1940, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-14', x: 2084, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-15', x: 2228, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-16', x: 2372, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-17', x: 2513, y: 605, width: 90, height: 80 },
  // Row 3
  { id: 'seat-row3-01', x: 212, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-02', x: 356, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-03', x: 500, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-04', x: 644, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-05', x: 788, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-06', x: 932, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-07', x: 1076, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-08', x: 1220, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-09', x: 1364, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-10', x: 1508, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-11', x: 1652, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-12', x: 1796, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-13', x: 1940, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-14', x: 2084, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-15', x: 2228, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-16', x: 2372, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-17', x: 2516, y: 814, width: 90, height: 80 },
  // Row 4
  { id: 'seat-row4-01', x: 212, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-02', x: 356, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-03', x: 500, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-04', x: 644, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-05', x: 788, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-06', x: 932, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-07', x: 1076, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-08', x: 1220, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-09', x: 1364, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-10', x: 1508, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-11', x: 1652, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-12', x: 1796, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-13', x: 1940, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-14', x: 2084, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-15', x: 2228, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-16', x: 2372, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-17', x: 2516, y: 1023, width: 90, height: 80 },
];

export const SEATS = toPercent(SEATS_RAW);

const IMAGE_ASPECT = IMAGE_WIDTH / IMAGE_HEIGHT;

/**
 * Calculate the actual image render area under object-fit: contain
 */
const getImageRect = (containerW: number, containerH: number) => {
  const containerAspect = containerW / containerH;
  let renderW: number, renderH: number, offsetX: number, offsetY: number;

  if (containerAspect > IMAGE_ASPECT) {
    renderH = containerH;
    renderW = containerH * IMAGE_ASPECT;
    offsetX = (containerW - renderW) / 2;
    offsetY = 0;
  } else {
    renderW = containerW;
    renderH = containerW / IMAGE_ASPECT;
    offsetX = 0;
    offsetY = (containerH - renderH) / 2;
  }

  return { renderW, renderH, offsetX, offsetY };
};

/**
 * Convert mouse coordinates (relative to container) to image percentage and hit-test seats
 */
const hitTestSeat = (
  mouseX: number,
  mouseY: number,
  containerW: number,
  containerH: number
): Seat | null => {
  const { renderW, renderH, offsetX, offsetY } = getImageRect(containerW, containerH);

  const imgPercentX = ((mouseX - offsetX) / renderW) * 100;
  const imgPercentY = ((mouseY - offsetY) / renderH) * 100;

  if (imgPercentX < 0 || imgPercentX > 100 || imgPercentY < 0 || imgPercentY > 100) {
    return null;
  }

  for (const seat of SEATS) {
    if (
      imgPercentX >= seat.x &&
      imgPercentX <= seat.x + seat.width &&
      imgPercentY >= seat.y &&
      imgPercentY <= seat.y + seat.height
    ) {
      return seat;
    }
  }

  return null;
};

/** Single seated character: sprite + speech bubble (fixed design size + transform scale) */
const SeatCharacterView: React.FC<{
  character: SeatedCharacter;
  seat: Seat;
  overlayWidth: number;
}> = ({ character, seat, overlayWidth }) => {
  const { sprite, info } = character;
  const [currentIndex, setCurrentIndex] = useState(0);
  const [typedText, setTypedText] = useState('');
  const [bubbleVisible, setBubbleVisible] = useState(false);
  const [hovered, setHovered] = useState(false);

  // Guard against currentIndex going out of range when thoughts shrinks.
  const safeIndex = info.thoughts.length > 0 ? Math.min(currentIndex, info.thoughts.length - 1) : 0;
  const currentThought = info.thoughts[safeIndex] ?? '';

  // Animation cycle: fade-out the whole bubble → fade-in → typewriter the
  // current thought → hold → advance to the next thought (if more than one).
  // The cycle restarts whenever the active thought string changes.
  useEffect(() => {
    let cancelled = false;
    let typingTimer: ReturnType<typeof setInterval> | undefined;
    let advanceTimer: ReturnType<typeof setTimeout> | undefined;

    // Reset state via a microtask so the setStates happen outside the effect
    // body itself (otherwise eslint react-hooks/set-state-in-effect flags it).
    const resetTimer = window.setTimeout(() => {
      if (cancelled) return;
      setBubbleVisible(false);
      setTypedText('');
    }, 0);

    const fadeInTimer = window.setTimeout(() => {
      if (cancelled) return;
      setBubbleVisible(true);

      const total = currentThought.length;
      let charIdx = 0;

      const scheduleAdvance = () => {
        if (info.thoughts.length <= 1) return;
        advanceTimer = window.setTimeout(() => {
          if (cancelled) return;
          setCurrentIndex((prev) => (prev + 1) % info.thoughts.length);
        }, POST_TYPE_HOLD_MS);
      };

      if (total === 0) {
        scheduleAdvance();
        return;
      }

      typingTimer = window.setInterval(() => {
        if (cancelled) return;
        charIdx += 1;
        setTypedText(currentThought.slice(0, charIdx));
        if (charIdx >= total) {
          if (typingTimer) window.clearInterval(typingTimer);
          scheduleAdvance();
        }
      }, TYPE_INTERVAL_MS);
    }, BUBBLE_FADE_DURATION);

    return () => {
      cancelled = true;
      window.clearTimeout(resetTimer);
      window.clearTimeout(fadeInTimer);
      if (typingTimer) window.clearInterval(typingTimer);
      if (advanceTimer) window.clearTimeout(advanceTimer);
    };
  }, [currentThought, info.thoughts.length]);

  // Sprite anchor = seat center + offset
  const centerX = seat.x + seat.width / 2 + sprite.offsetX;
  const centerY = seat.y + seat.height / 2 + sprite.offsetY;

  // Bubble position = sprite center + bubble offset
  const bubbleX = centerX + sprite.bubbleOffsetX;
  const bubbleY = centerY + sprite.bubbleOffsetY;

  // Plan B core: scale factor = overlay actual width / design base width
  const scaleFactor = overlayWidth / BUBBLE_DESIGN_BASE;

  return (
    <>
      {/* Speech bubble */}
      <div
        className="pointer-events-auto"
        onMouseEnter={() => setHovered(true)}
        onMouseLeave={() => setHovered(false)}
        style={{
          position: 'absolute',
          left: `${bubbleX}%`,
          top: `${bubbleY}%`,
          transformOrigin: 'bottom center',
          transform: `translate(-50%, -100%) scale(${scaleFactor * (hovered ? BUBBLE_HOVER_SCALE : 1)})`,
          transition: 'transform 0.2s ease',
          zIndex: hovered ? 10 : 1,
        }}
      >
        <div style={{ width: BUBBLE_DESIGN_WIDTH }}>
          <div
            className="bg-white/95 backdrop-blur-sm rounded-lg shadow-md border border-gray-200 px-2 py-1.5"
            style={{
              opacity: bubbleVisible ? 1 : 0,
              transition: `opacity ${BUBBLE_FADE_DURATION}ms ease-in-out`,
            }}
          >
            <div className="flex items-center gap-1 mb-0.5">
              <span className="text-[11px] leading-none">{info.nationality}</span>
              <span className="text-[11px] font-semibold text-gray-800 truncate leading-tight">
                {info.nickname}
              </span>
            </div>
            <p className="text-[9px] text-gray-500 m-0 truncate leading-tight">{info.major}</p>
            <p
              className="text-[10px] text-gray-700 m-0 mt-0.5 leading-tight"
              style={{
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
                minHeight: '1.2em',
              }}
            >
              &ldquo;{typedText}&rdquo;
            </p>
          </div>
        </div>
      </div>

      {/* Sprite */}
      <img
        src={sprite.src}
        alt={info.nickname}
        style={{
          position: 'absolute',
          width: `${sprite.scale}%`,
          left: `${centerX}%`,
          top: `${centerY}%`,
          transform: 'translate(-50%, -50%)',
        }}
      />
    </>
  );
};

const DynamicDisplay: React.FC<DynamicDisplayProps> = ({
  roomName,
  users,
  seatedCharacters,
  onSeatClick,
  pendingSeatId,
  headerExtra,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [overlayStyle, setOverlayStyle] = useState<React.CSSProperties>({});
  const [overlayWidth, setOverlayWidth] = useState(0);
  const [hoveredEmptySeatId, setHoveredEmptySeatId] = useState<string | null>(null);

  // Calculate overlay position and size to match the image render area
  const updateOverlay = useCallback(() => {
    const container = containerRef.current;
    if (!container) return;
    const { renderW, renderH, offsetX, offsetY } = getImageRect(
      container.clientWidth,
      container.clientHeight
    );
    setOverlayStyle({
      position: 'absolute',
      left: offsetX,
      top: offsetY,
      width: renderW,
      height: renderH,
    });
    setOverlayWidth(renderW);
  }, []);

  useEffect(() => {
    updateOverlay();
    const observer = new ResizeObserver(updateOverlay);
    if (containerRef.current) {
      observer.observe(containerRef.current);
    }
    return () => observer.disconnect();
  }, [updateOverlay]);

  const handleMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const container = containerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const seat = hitTestSeat(mouseX, mouseY, rect.width, rect.height);
      if (!seat) {
        container.style.cursor = 'default';
        setHoveredEmptySeatId(null);
        return;
      }

      const isOccupied = seatedCharacters.some((c) => c.seatId === seat.id);
      if (isOccupied) {
        container.style.cursor = 'default';
        setHoveredEmptySeatId(null);
      } else {
        container.style.cursor = 'pointer';
        setHoveredEmptySeatId((prev) => (prev === seat.id ? prev : seat.id));
      }
    },
    [seatedCharacters]
  );

  const handleMouseLeave = useCallback(() => {
    if (containerRef.current) containerRef.current.style.cursor = 'default';
    setHoveredEmptySeatId(null);
  }, []);

  const handleClick = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      const container = containerRef.current;
      if (!container) return;

      const rect = container.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      const mouseY = e.clientY - rect.top;

      const seat = hitTestSeat(mouseX, mouseY, rect.width, rect.height);
      if (!seat) return;
      if (seatedCharacters.some((c) => c.seatId === seat.id)) return;

      onSeatClick?.(seat.id);
    },
    [onSeatClick, seatedCharacters]
  );

  return (
    <div className="flex flex-col h-full bg-white overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-white z-10">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <Users size={18} className="text-blue-500" />
            <h2 className="text-sm font-semibold text-gray-800 m-0">{roomName}</h2>
          </div>
          {headerExtra}
        </div>
        <span className="text-xs text-gray-500 bg-gray-100 px-2 py-0.5 rounded-full">
          {users.length} online
        </span>
      </div>

      {/* Classroom scene */}
      <div
        ref={containerRef}
        className="flex-1 relative overflow-hidden bg-gray-900"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={handleClick}
      >
        <img
          src={focusRoomBg}
          alt="Classroom"
          className="w-full h-full object-contain pointer-events-none"
        />

        {/* Positioning overlay: aligned with image render area */}
        <div style={overlayStyle} className="pointer-events-none">
          {seatedCharacters.map((char) => {
            const seat = SEATS.find((s) => s.id === char.seatId);
            if (!seat) return null;

            return (
              <SeatCharacterView
                key={char.seatId}
                character={char}
                seat={seat}
                overlayWidth={overlayWidth}
              />
            );
          })}

          {/* Spinner on the seat the local user is moving to */}
          {(() => {
            if (!pendingSeatId) return null;
            const seat = SEATS.find((s) => s.id === pendingSeatId);
            if (!seat) return null;
            const cx = seat.x + seat.width / 2;
            const cy = seat.y + seat.height / 2;
            return (
              <div
                style={{
                  position: 'absolute',
                  left: `${cx}%`,
                  top: `${cy}%`,
                  transform: 'translate(-50%, -50%)',
                }}
              >
                <div className="w-6 h-6 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
              </div>
            );
          })()}

          {/* "Sit here" tooltip for the empty seat under the cursor */}
          {(() => {
            if (!hoveredEmptySeatId) return null;
            const seat = SEATS.find((s) => s.id === hoveredEmptySeatId);
            if (!seat) return null;
            const cx = seat.x + seat.width / 2;
            const cy = seat.y;
            const scaleFactor = overlayWidth / BUBBLE_DESIGN_BASE;
            return (
              <div
                style={{
                  position: 'absolute',
                  left: `${cx}%`,
                  top: `${cy}%`,
                  transformOrigin: 'bottom center',
                  transform: `translate(-50%, -100%) scale(${scaleFactor})`,
                  pointerEvents: 'none',
                  zIndex: 5,
                }}
              >
                <div className="relative bg-white rounded-md shadow-md border border-gray-200 px-2 py-1 text-[11px] font-medium text-gray-700 whitespace-nowrap">
                  Sit here
                  <div className="absolute -bottom-1 left-1/2 -translate-x-1/2 w-0 h-0 border-l-[5px] border-r-[5px] border-t-[5px] border-l-transparent border-r-transparent border-t-white" />
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    </div>
  );
};

export default DynamicDisplay;
