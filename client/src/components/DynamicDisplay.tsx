// Co-locates SeatedCharacter / CharacterInfo type exports with the
// renderer. Seat coordinates moved to constants/roomScenes.ts so each
// scene owns its own layout.
import { useRef, useCallback, useState, useEffect, useMemo } from 'react';
import type { CharacterSprite } from '../constants/characterSprites';
import { ROOM_SCENES, type SceneId, type SceneSeat } from '../constants/roomScenes';
import CountryFlag from './CountryFlag';

interface DynamicDisplayProps {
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
  /**
   * Selects which background image to render. Defaults to the lecture-hall
   * 'classroom' scene so existing call sites keep working unchanged.
   */
  sceneId?: SceneId;
}

/** Seated character display info */
export interface CharacterInfo {
  nickname: string;
  /** ISO 3166-1 alpha-2 country code; rendered as a flag via <CountryFlag />. */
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

// Bubble fade in/out duration (ms) — applies to the whole white box.
// Also drives the matching `await wait(BUBBLE_FADE_DURATION)` step in
// the cycle so the gap only starts after the fade actually finishes.
const BUBBLE_FADE_DURATION = 1000;
// Typewriter interval per character (ms) — slower feels like the character
// is speaking word by word rather than streaming AI tokens
const TYPE_INTERVAL_MS = 110;
// Random per-cycle ranges, mirroring useBuildingThoughtCycle. Holding /
// gapping for variable durations gives every seated character their own
// rhythm instead of every bubble in the room ticking on the same beat.
const HOLD_MS_MIN = 5000;
const HOLD_MS_MAX = 10000;
const GAP_MS_MIN = 5000;
const GAP_MS_MAX = 10000;
const randomMs = (min: number, max: number): number => min + Math.random() * (max - min);

// Convert pixel coordinates to percentages
const toPercent = (seats: SceneSeat[]): SceneSeat[] =>
  seats.map((s) => ({
    id: s.id,
    x: (s.x / IMAGE_WIDTH) * 100,
    y: (s.y / IMAGE_HEIGHT) * 100,
    width: (s.width / IMAGE_WIDTH) * 100,
    height: (s.height / IMAGE_HEIGHT) * 100,
  }));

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
  containerH: number,
  seats: SceneSeat[]
): SceneSeat | null => {
  const { renderW, renderH, offsetX, offsetY } = getImageRect(containerW, containerH);

  const imgPercentX = ((mouseX - offsetX) / renderW) * 100;
  const imgPercentY = ((mouseY - offsetY) / renderH) * 100;

  if (imgPercentX < 0 || imgPercentX > 100 || imgPercentY < 0 || imgPercentY > 100) {
    return null;
  }

  for (const seat of seats) {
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
  seat: SceneSeat;
  overlayWidth: number;
  /** Scene-level Y offset (% of bg height); added to every character. */
  sceneCharacterOffsetY: number;
  /** Scene-level bubble size multiplier; 1 = no change. */
  sceneBubbleScale: number;
}> = ({ character, seat, overlayWidth, sceneCharacterOffsetY, sceneBubbleScale }) => {
  const { sprite, info } = character;
  const [currentIndex, setCurrentIndex] = useState(0);
  const [typedText, setTypedText] = useState('');
  const [bubbleVisible, setBubbleVisible] = useState(false);
  const [hovered, setHovered] = useState(false);

  // 0–5s random offset before this character's first bubble appears.
  // Without it, every seated character starts typing the moment the room
  // mounts and the room visibly stutters with synchronised bubbles.
  // Lazy-init so Math.random() runs once per mount.
  const [startupDelayMs] = useState(() => Math.random() * 5000);
  // Gate the main cycle behind a separate effect: the cycle effect early-
  // returns until `hasStartedUp` flips, and the startup effect owns the
  // single setTimeout that flips it. Keeps StrictMode's mount/unmount/mount
  // dance safe (the timer is cleared on each cleanup, restarted fresh on
  // re-mount), and avoids any "first-run flag turns false then a deps
  // change makes us skip the delay" bugs the previous ref-based gate had.
  const [hasStartedUp, setHasStartedUp] = useState(false);

  useEffect(() => {
    const t = window.setTimeout(() => setHasStartedUp(true), startupDelayMs);
    return () => window.clearTimeout(t);
  }, [startupDelayMs]);

  // Guard against currentIndex going out of range when thoughts shrinks.
  const safeIndex = info.thoughts.length > 0 ? Math.min(currentIndex, info.thoughts.length - 1) : 0;
  const currentThought = info.thoughts[safeIndex] ?? '';

  // Animation cycle: fade-out → fade-in → typewriter → hold (random) →
  // fade-out → cooldown gap (random, bubble fully gone) → advance to next
  // thought. The cycle restarts whenever the active thought string changes.
  // Single-thought characters skip the fade-out + advance and just hold
  // the bubble open so others can read it indefinitely.
  useEffect(() => {
    if (!hasStartedUp) return;

    let cancelled = false;
    const timers: number[] = [];
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        const t = window.setTimeout(() => {
          const idx = timers.indexOf(t);
          if (idx >= 0) timers.splice(idx, 1);
          resolve();
        }, ms);
        timers.push(t);
      });

    const run = async () => {
      // Defer the reset by one tick so the initial setStates aren't called
      // synchronously from the effect body (eslint
      // react-hooks/set-state-in-effect would otherwise flag them).
      await wait(0);
      if (cancelled) return;
      setBubbleVisible(false);
      setTypedText('');

      // Fade-in
      await wait(BUBBLE_FADE_DURATION);
      if (cancelled) return;
      setBubbleVisible(true);

      // Typewriter
      const text = currentThought;
      for (let i = 1; i <= text.length; i++) {
        if (cancelled) return;
        setTypedText(text.slice(0, i));
        await wait(TYPE_INTERVAL_MS);
      }

      // Hold the finished bubble for a random 5–10s.
      await wait(randomMs(HOLD_MS_MIN, HOLD_MS_MAX));
      if (cancelled) return;

      // Single thought ⇒ leave the bubble up; with only one line to show
      // there's nothing to advance to and hiding it would just waste the
      // viewer's chance to read it.
      if (info.thoughts.length <= 1) return;

      // Fade-out, then a 5–10s cooldown with the bubble fully gone, then
      // advance the index — re-triggers this effect via the dep array.
      setBubbleVisible(false);
      await wait(BUBBLE_FADE_DURATION);
      if (cancelled) return;

      await wait(randomMs(GAP_MS_MIN, GAP_MS_MAX));
      if (cancelled) return;

      setCurrentIndex((prev) => (prev + 1) % info.thoughts.length);
    };

    void run();

    return () => {
      cancelled = true;
      for (const t of timers) window.clearTimeout(t);
    };
  }, [hasStartedUp, currentThought, info.thoughts.length]);

  // Sprite anchor = seat center + per-character offset + per-scene offset
  const centerX = seat.x + seat.width / 2 + sprite.offsetX;
  const centerY = seat.y + seat.height / 2 + sprite.offsetY + sceneCharacterOffsetY;

  // Bubble position = sprite center + bubble offset
  const bubbleX = centerX + sprite.bubbleOffsetX;
  const bubbleY = centerY + sprite.bubbleOffsetY;

  // Plan B core: scale factor = overlay actual width / design base width,
  // multiplied by the scene's bubble-size knob.
  const scaleFactor = (overlayWidth / BUBBLE_DESIGN_BASE) * sceneBubbleScale;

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
              <CountryFlag cc={info.nationality} className="text-[11px] leading-none" />
              <span className="text-[11px] font-semibold text-gray-800 truncate leading-tight">
                {info.nickname}
              </span>
            </div>
            {info.major ? (
              <p className="text-[9px] text-gray-500 m-0 truncate leading-tight">{info.major}</p>
            ) : null}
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
  seatedCharacters,
  onSeatClick,
  pendingSeatId,
  sceneId = 'classroom',
}) => {
  const scene = ROOM_SCENES[sceneId];
  const bg = scene.bg;
  // Convert the scene's pixel-coord seats to percentages once per scene
  // change so all hit-test / lookup paths share the same array identity.
  const seats = useMemo(() => toPercent(scene.seats), [scene]);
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

      const seat = hitTestSeat(mouseX, mouseY, rect.width, rect.height, seats);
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
    [seatedCharacters, seats]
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

      const seat = hitTestSeat(mouseX, mouseY, rect.width, rect.height, seats);
      if (!seat) return;
      if (seatedCharacters.some((c) => c.seatId === seat.id)) return;

      onSeatClick?.(seat.id);
    },
    [onSeatClick, seatedCharacters, seats]
  );

  return (
    <div className="flex flex-col h-full bg-white overflow-hidden">
      {/* Classroom scene */}
      <div
        ref={containerRef}
        className="flex-1 relative overflow-hidden bg-gray-900"
        onMouseMove={handleMouseMove}
        onMouseLeave={handleMouseLeave}
        onClick={handleClick}
      >
        <img
          src={bg}
          alt="Classroom"
          className="w-full h-full object-contain pointer-events-none"
        />

        {/* Positioning overlay: aligned with image render area */}
        <div style={overlayStyle} className="pointer-events-none">
          {seatedCharacters.map((char) => {
            const seat = seats.find((s) => s.id === char.seatId);
            if (!seat) return null;

            return (
              <SeatCharacterView
                key={char.seatId}
                character={char}
                seat={seat}
                overlayWidth={overlayWidth}
                sceneCharacterOffsetY={scene.characterOffsetY ?? 0}
                sceneBubbleScale={scene.bubbleScale ?? 1}
              />
            );
          })}

          {/* Spinner on the seat the local user is moving to */}
          {(() => {
            if (!pendingSeatId) return null;
            const seat = seats.find((s) => s.id === pendingSeatId);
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
            const seat = seats.find((s) => s.id === hoveredEmptySeatId);
            if (!seat) return null;
            const cx = seat.x + seat.width / 2;
            const cy = seat.y;
            const scaleFactor = (overlayWidth / BUBBLE_DESIGN_BASE) * (scene.bubbleScale ?? 1);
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
