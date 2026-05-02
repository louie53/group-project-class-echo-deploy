import { useRef, useCallback, useState, useEffect } from 'react';
import { Users } from 'lucide-react';
import type { RoomUser } from '../types';
import focusRoomBg from '../assets/focus-room/focus_room_bg.png';
import character1 from '../assets/focus-room/character_1.png';
import character2 from '../assets/focus-room/character_2.png';
import character3 from '../assets/focus-room/character_3.png';
import character4 from '../assets/focus-room/character_4.png';
import character5 from '../assets/focus-room/character_5.png';
import character6 from '../assets/focus-room/character_6.png';

interface DynamicDisplayProps {
  roomName: string;
  users: RoomUser[];
}

interface Seat {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Per-sprite tuning config */
interface SpriteConfig {
  src: string;
  /** Sprite width as percentage of background image width */
  scale: number;
  /** Sprite anchor offset from seat center (%, relative to background image) */
  offsetX: number;
  offsetY: number;
  /** Bubble offset from sprite center (%, relative to background image) */
  bubbleOffsetX: number;
  bubbleOffsetY: number;
}

/** Seated character display info (mock) */
interface CharacterInfo {
  nickname: string;
  nationality: string;
  major: string;
  thoughts: string[];
}

/** Seated character state */
interface SeatedCharacter {
  seatId: string;
  sprite: SpriteConfig;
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

// Carousel interval (ms)
const CAROUSEL_INTERVAL = 4000;
// Fade in/out duration (ms)
const FADE_DURATION = 300;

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

const SEATS = toPercent(SEATS_RAW);

const IMAGE_ASPECT = IMAGE_WIDTH / IMAGE_HEIGHT;

// Sprite list, assigned in round-robin when clicking seats
const SPRITE_LIST: SpriteConfig[] = [
  {
    src: character1,
    scale: 5,
    offsetX: 0,
    offsetY: 0,
    bubbleOffsetX: 0,
    bubbleOffsetY: -4,
  },
  {
    src: character2,
    scale: 5,
    offsetX: 0,
    offsetY: 0,
    bubbleOffsetX: 0,
    bubbleOffsetY: -4,
  },
  {
    src: character3,
    scale: 5,
    offsetX: 0,
    offsetY: 0,
    bubbleOffsetX: 0,
    bubbleOffsetY: -4,
  },
  {
    src: character4,
    scale: 5,
    offsetX: 0,
    offsetY: 0,
    bubbleOffsetX: 0,
    bubbleOffsetY: -4,
  },
  {
    src: character5,
    scale: 5,
    offsetX: 0,
    offsetY: 0,
    bubbleOffsetX: 0,
    bubbleOffsetY: -4,
  },
  {
    src: character6,
    scale: 5,
    offsetX: 0,
    offsetY: 0,
    bubbleOffsetX: 0,
    bubbleOffsetY: -4,
  },
];

// Mock info pool, assigned sequentially; thoughts vary in length to test carousel
const MOCK_INFOS: CharacterInfo[] = [
  {
    nickname: 'Alice',
    nationality: '🇳🇿 NZ',
    major: 'Computer Science',
    thoughts: [
      'Reviewing lecture notes...',
      'The weather is amazing today, perfect for studying at the library!',
      'Coffee break~',
    ],
  },
  {
    nickname: 'Bob',
    nationality: '🇨🇳 CN',
    major: 'Data Science',
    thoughts: [
      'Need more coffee...',
      'Almost done!',
      'This regression model is driving me crazy, the R-squared is only 0.3...',
    ],
  },
  {
    nickname: 'Charlie',
    nationality: '🇰🇷 KR',
    major: 'Software Engineering',
    thoughts: [
      'Assignment due tomorrow!',
      'Debugging this for 2 hours now, finally found the bug was a missing semicolon.',
      'Lunch?',
    ],
  },
  {
    nickname: 'Diana',
    nationality: '🇯🇵 JP',
    major: 'Mathematics',
    thoughts: [
      'Love the sunny weather!',
      'Proof by contradiction it is.',
      'I wonder if anyone wants to grab dinner after this study session ends at 6pm?',
    ],
  },
  {
    nickname: 'Eve',
    nationality: '🇮🇳 IN',
    major: 'Statistics',
    thoughts: ['Finals are coming...', 'p < 0.05 please!', 'So sleepy...'],
  },
  {
    nickname: 'Frank',
    nationality: '🇺🇸 US',
    major: 'Physics',
    thoughts: [
      'This is so interesting!',
      'F = ma',
      'Just realized I have been studying the wrong chapter for the past hour lol',
    ],
  },
];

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

/** Single seated character: sprite + speech bubble (Plan B: fixed design size + transform scale) */
const SeatCharacterView: React.FC<{
  character: SeatedCharacter;
  seat: Seat;
  overlayWidth: number;
}> = ({ character, seat, overlayWidth }) => {
  const { sprite, info } = character;
  const [currentIndex, setCurrentIndex] = useState(0);
  const [opacity, setOpacity] = useState(1);
  const [hovered, setHovered] = useState(false);

  // Carousel
  useEffect(() => {
    if (info.thoughts.length <= 1) return;

    const timer = setInterval(() => {
      // Fade out first
      setOpacity(0);
      // After fade out, switch content and fade in
      setTimeout(() => {
        setCurrentIndex((prev) => (prev + 1) % info.thoughts.length);
        setOpacity(1);
      }, FADE_DURATION);
    }, CAROUSEL_INTERVAL);

    return () => clearInterval(timer);
  }, [info.thoughts.length]);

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
          <div className="bg-white/95 backdrop-blur-sm rounded-lg shadow-md border border-gray-200 px-2 py-1.5">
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
                opacity,
                transition: `opacity ${FADE_DURATION}ms ease-in-out`,
                display: '-webkit-box',
                WebkitLineClamp: 2,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }}
            >
              &ldquo;{info.thoughts[currentIndex]}&rdquo;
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

const DynamicDisplay: React.FC<DynamicDisplayProps> = ({ roomName, users }) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [seatedCharacters, setSeatedCharacters] = useState<SeatedCharacter[]>([]);
  const [overlayStyle, setOverlayStyle] = useState<React.CSSProperties>({});
  const [overlayWidth, setOverlayWidth] = useState(0);
  const mockIndexRef = useRef(0);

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

  const handleMouseMove = useCallback((e: React.MouseEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    if (!container) return;

    const rect = container.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;

    const seat = hitTestSeat(mouseX, mouseY, rect.width, rect.height);
    container.style.cursor = seat ? 'pointer' : 'default';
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

      const info = MOCK_INFOS[mockIndexRef.current % MOCK_INFOS.length];
      const sprite = SPRITE_LIST[mockIndexRef.current % SPRITE_LIST.length];
      mockIndexRef.current += 1;

      setSeatedCharacters((prev) => [...prev, { seatId: seat.id, sprite, info }]);
    },
    [seatedCharacters]
  );

  return (
    <div className="flex flex-col h-full bg-white overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100 bg-white z-10">
        <div className="flex items-center gap-2">
          <Users size={18} className="text-blue-500" />
          <h2 className="text-sm font-semibold text-gray-800 m-0">{roomName}</h2>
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
        </div>
      </div>
    </div>
  );
};

export default DynamicDisplay;
