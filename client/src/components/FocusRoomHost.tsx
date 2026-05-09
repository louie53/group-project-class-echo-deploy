import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { ChevronLeft, ChevronRight, LogOut, Maximize2, Minimize2, Users } from './icons/PixelIcons';

import FocusTimer from './FocusTimer';
import DynamicDisplay, { type SeatedCharacter } from './DynamicDisplay';
import RealtimeChat from './RealtimeChat';
import { HEADER_HEIGHT_COMPACT } from './Header';
import { DEFAULT_CHARACTER_ID, findCharacterSprite } from '../constants/characterSprites';
import {
  MOCKUP_NPC_ROOM_NAMES,
  buildMockupClassroomNpcs,
} from '../constants/mockupClassroomNpcs';
import { sceneIdFromRoomType } from '../constants/roomScenes';
import { useFocusRoomSocket } from '../hooks/useFocusRoomSocket';
import type {
  FocusRoomMember,
  FocusRoomMemberStatus,
  RoomUserProfile,
} from '../types/focusRoomSocket';
import { flagFromCountryCode } from '../utils/flag';
import { useChat } from '../hooks/useChat';
import { useAuth } from '../hooks/useAuth';
import { useCurrentRoom } from '../hooks/useCurrentRoom';
import { useHeaderSlot } from '../hooks/useHeaderSlot';
import { useRoomProfiles } from '../hooks/useRoomProfiles';
import type { Building, ClassroomApi } from '../types';

interface FocusRoomHostProps {
  classroomId: string;
  classroom?: ClassroomApi;
  building?: Building;
}

const LEFT_DEFAULT = 240;
const LEFT_MIN = 240;
const LEFT_MAX = 400;
const RIGHT_DEFAULT = 300;
// Mirror the left side so user-dragged widths stay symmetric.
const RIGHT_MIN = 300;
const RIGHT_MAX = 500;
const COLLAPSED_STRIP = 24;
// Layout always renders the compact (42px) header on /focus-room/*, so the
// host's top offset matches that height. We import the constant from
// Header.tsx to keep the two values in lockstep.
const HEADER_HEIGHT = HEADER_HEIGHT_COMPACT;

const clamp = (value: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, value));

const buildThoughts = (status: FocusRoomMemberStatus | undefined | null): string[] => {
  const goal = status?.goal ?? '';
  // Server may send thoughts as null if the member hasn't started a session yet.
  const thoughts = Array.isArray(status?.thoughts) ? status!.thoughts : [];
  const collected = [goal, ...thoughts]
    .map((s) => (typeof s === 'string' ? s.trim() : ''))
    .filter(Boolean);
  return collected.length > 0 ? collected : ['Studying...'];
};

// Pairs a room member (which now carries only seat + status) with the
// freshest profile we know about. `profile` is undefined while the initial
// GET /users/by-ids fetch is in flight or for users we haven't fetched yet —
// fall back to neutral defaults so the seat still renders.
const memberToSeated = (
  member: FocusRoomMember,
  profile: RoomUserProfile | undefined
): SeatedCharacter => {
  const sprite = findCharacterSprite(profile?.roomAvatarUrl || DEFAULT_CHARACTER_ID);
  const flag = flagFromCountryCode(profile?.nationality ?? '');
  // Show flag only; the country code abbreviation is dropped because its
  // visual styling is inconsistent across emoji renderers.
  const nationalityDisplay = flag || '';

  return {
    seatId: member.seatId,
    sprite,
    info: {
      nickname: profile?.name || 'Anonymous',
      nationality: nationalityDisplay,
      major: profile?.major ?? '',
      thoughts: buildThoughts(member.status),
    },
  };
};

/**
 * Mounted at the App level (sibling of <Routes>) and stays alive across
 * navigation between /, /profile, /focus-room/:id, etc. — so the socket,
 * timer, chat history, and panel state survive without explicit
 * persistence. Visibility is toggled via `visibility: hidden` (not
 * unmounting and not display:none) so DynamicDisplay's ResizeObserver can
 * always read accurate container dimensions.
 *
 * Prerequisite: only renders when `current` is non-null (gated at the call
 * site in App.tsx).
 */
const FocusRoomHost = ({ classroomId, classroom, building }: FocusRoomHostProps) => {
  const location = useLocation();
  const navigate = useNavigate();
  const { leaveRoom } = useCurrentRoom();

  // True when the URL is showing the focus room. When false, the Host stays
  // mounted (preserving all socket / timer / chat state) but is hidden and
  // non-interactive.
  const isViewingRoom = location.pathname.startsWith('/focus-room/');

  const {
    members,
    changeSeat,
    setStatus,
    pendingSeatId,
    isConnected,
    lastError,
    wasReplaced,
    socket,
  } = useFocusRoomSocket(classroomId);

  const { messages, sendMessage, pendingMessage, forceSend, cancelPending, isSending, isBlocked } =
    useChat(socket, classroomId);

  const { user } = useAuth();
  const currentUserId = user?._id ?? '';

  const [leftWidth, setLeftWidth] = useState(LEFT_DEFAULT);
  const [rightWidth, setRightWidth] = useState(RIGHT_DEFAULT);
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  // When true, the right panel's width change skips its CSS transition.
  // Used on room entry to snap the panel open without an enter animation;
  // the subsequent auto-collapse re-enables the transition so the close
  // animation still plays.
  const [skipRightTransition, setSkipRightTransition] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  // focusMode is now an explicit state — only the Fullscreen button / Esc /
  // Exit-fullscreen button toggle it. Collapsing both side panels manually
  // does NOT auto-enter fullscreen anymore (that auto-derivation surprised
  // users who just wanted plain panel collapse).
  const [focusMode, setFocusMode] = useState(false);

  // Proximity-based visibility for the left panel's collapse chevron. When
  // expanded, the button shows only while the mouse is within ±30px of the
  // resize bar; when collapsed, the button is always visible (it's the
  // only way back). A 500ms cooldown after click / drag-end keeps the
  // button steady so it doesn't snap away as the layout reflows.
  const [leftBtnHover, setLeftBtnHover] = useState(false);
  const leftBtnCooldownUntilRef = useRef(0);
  const leftBtnVisible = leftCollapsed || leftBtnHover;

  const startSideDrag = useCallback(
    (side: 'left' | 'right', startX: number, startWidth: number) => {
      setIsDragging(true);
      const handleMove = (event: MouseEvent) => {
        const delta = event.clientX - startX;
        if (side === 'left') {
          setLeftWidth(clamp(startWidth + delta, LEFT_MIN, LEFT_MAX));
        } else {
          setRightWidth(clamp(startWidth - delta, RIGHT_MIN, RIGHT_MAX));
        }
      };
      const handleUp = () => {
        setIsDragging(false);
        // Hold the chevron in its current state for a moment so it doesn't
        // pop out from under the cursor if the user yanks the mouse away
        // immediately after release.
        if (side === 'left') {
          leftBtnCooldownUntilRef.current = Date.now() + 500;
        }
        document.removeEventListener('mousemove', handleMove);
        document.removeEventListener('mouseup', handleUp);
      };
      document.addEventListener('mousemove', handleMove);
      document.addEventListener('mouseup', handleUp);
    },
    []
  );

  const onLeftDragStart = (event: React.MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    startSideDrag('left', event.clientX, leftWidth);
  };

  const onRightDragStart = (event: React.MouseEvent<HTMLDivElement>) => {
    event.preventDefault();
    startSideDrag('right', event.clientX, rightWidth);
  };

  // Fullscreen entry/exit also collapses/uncollapses both side panels so
  // the visible space matches the user's intent. Pre-fullscreen panel state
  // is intentionally NOT preserved across the toggle — keeping it would
  // mean exit-fullscreen could leave the user with a half-collapsed view
  // that doesn't match what they see in either mode.
  const enterFocusMode = useCallback(() => {
    setFocusMode(true);
    setLeftCollapsed(true);
    setRightCollapsed(true);
  }, []);

  const exitFocusMode = useCallback(() => {
    setFocusMode(false);
    setLeftCollapsed(false);
    setRightCollapsed(false);
  }, []);

  // Cooldown-aware setter used by mouse proximity tracking. Click handlers
  // bypass this and call setLeftBtnHover directly (so the click can force
  // visibility regardless of cooldown state).
  const updateLeftBtnHoverFromProximity = useCallback((next: boolean) => {
    if (Date.now() < leftBtnCooldownUntilRef.current) return;
    setLeftBtnHover(next);
  }, []);

  const onHostMouseMove = useCallback(
    (e: React.MouseEvent<HTMLDivElement>) => {
      // When collapsed the chevron is always visible (per UX request),
      // so proximity tracking is unnecessary. Skip the layout read.
      if (leftCollapsed) return;
      const rect = e.currentTarget.getBoundingClientRect();
      const mouseX = e.clientX - rect.left;
      // Bar's left edge sits at exactly leftWidth from the host's left.
      updateLeftBtnHoverFromProximity(Math.abs(mouseX - leftWidth) <= 30);
    },
    [leftCollapsed, leftWidth, updateLeftBtnHoverFromProximity]
  );

  const onHostMouseLeave = useCallback(() => {
    if (leftCollapsed) return;
    updateLeftBtnHoverFromProximity(false);
  }, [leftCollapsed, updateLeftBtnHoverFromProximity]);

  const onLeftCollapseToggle = useCallback(() => {
    setLeftCollapsed((prev) => !prev);
    // Force-show + start a 500ms cooldown so the button doesn't blink off
    // as the panel re-sizes underneath the cursor.
    setLeftBtnHover(true);
    leftBtnCooldownUntilRef.current = Date.now() + 500;
  }, []);

  // Esc exits fullscreen so the user is never stranded when the Header (and
  // its Fullscreen toggle) is hidden. Only active while the room is on screen.
  useEffect(() => {
    if (!focusMode || !isViewingRoom) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') exitFocusMode();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focusMode, isViewingRoom, exitFocusMode]);

  // Auto-collapse the chat panel after a short grace period whenever the
  // user enters a new room — keyed on classroomId so it re-fires on a
  // room switch but NOT on every visibility toggle. The "snap open" is
  // done with the width-transition disabled (skipRightTransition=true)
  // so users don't see the panel slide in on entry; we re-enable the
  // transition before the auto-collapse fires so the close animation
  // still plays. All setStates are deferred via setTimeout(...,0) to
  // match the project's react-hooks/set-state-in-effect lint rule.
  useEffect(() => {
    const snapOpenTimer = window.setTimeout(() => {
      setSkipRightTransition(true);
      setRightCollapsed(false);
    }, 0);
    const restoreTimer = window.setTimeout(() => setSkipRightTransition(false), 50);
    const hideTimer = window.setTimeout(() => setRightCollapsed(true), 2000);
    return () => {
      window.clearTimeout(snapOpenTimer);
      window.clearTimeout(restoreTimer);
      window.clearTimeout(hideTimer);
    };
  }, [classroomId]);

  const handleTimerStart = useCallback(() => {
    //window.setTimeout(() => setLeftCollapsed(true), 1000);
  }, []);

  const roomName =
    building && classroom
      ? `${building.name} — ${classroom.roomNumber} ${classroom.name}`
      : `Room ${classroomId}`;

  // If the server kicked us (same account joined elsewhere), drop the local
  // record so the Header button does not pretend we are still in.
  useEffect(() => {
    if (wasReplaced) leaveRoom();
  }, [wasReplaced, leaveRoom]);

  const handleLeaveRoom = useCallback(() => {
    leaveRoom();
    toast.success('Left the classroom');
    navigate('/');
  }, [leaveRoom, navigate]);

  // Resolve member display data from the DB, refreshed via the
  // user:profile-updated socket event. The member array carries no profile
  // snapshot, so this hook is the single source of truth for what each seat
  // shows.
  const memberIds = useMemo(() => members.map((m) => m.userId), [members]);
  const profilesMap = useRoomProfiles(memberIds, socket);

  const seatedCharacters = useMemo(
    () => members.map((m) => memberToSeated(m, profilesMap.get(m.userId))),
    [members, profilesMap]
  );

  // Mockup NPCs for the demo classroom only. Picked once per room entry
  // (so they don't jump around as real members join), and re-shuffled on
  // a page refresh. Final dedupe in `seatedWithMocks` ensures a real user
  // wins if their seat collides with a mock.
  const mockNpcs = useMemo(() => {
    if (!classroom?.name || !MOCKUP_NPC_ROOM_NAMES.includes(classroom.name)) return [];
    return buildMockupClassroomNpcs(sceneIdFromRoomType(classroom.roomType), new Set());
  }, [classroom?.name, classroom?.roomType]);

  const seatedWithMocks = useMemo(() => {
    if (mockNpcs.length === 0) return seatedCharacters;
    const realSeatIds = new Set(seatedCharacters.map((c) => c.seatId));
    const filteredMocks = mockNpcs.filter((m) => !realSeatIds.has(m.seatId));
    return [...seatedCharacters, ...filteredMocks];
  }, [seatedCharacters, mockNpcs]);

  const handleSeatClick = useCallback(
    (seatId: string) => {
      changeSeat(seatId);
    },
    [changeSeat]
  );

  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  useEffect(() => {
    if (!lastError) return;
    const map: Partial<Record<typeof lastError.code, string>> = {
      seat_taken: 'That seat was just taken.',
      classroom_full: 'Sorry, this classroom is full.',
    };
    const msg = map[lastError.code];
    if (!msg) return;
    const showTimer = window.setTimeout(() => setErrorBanner(msg), 0);
    const hideTimer = window.setTimeout(() => setErrorBanner(null), 3000);
    return () => {
      window.clearTimeout(showTimer);
      window.clearTimeout(hideTimer);
    };
  }, [lastError]);

  const handleSessionStart = useCallback(
    (payload: FocusRoomMemberStatus) => {
      setStatus(payload);
    },
    [setStatus]
  );

  const sideTransition = isDragging ? 'none' : 'width 1.5s cubic-bezier(0.4, 0, 0.2, 1)';

  // Inject room info + Fullscreen toggle into the global Header — but only
  // when the room is on screen. Sized to match the compact header that
  // Layout renders for /focus-room/*.
  const headerSlot = useMemo(
    () => (
      <div className="flex items-center gap-2 min-w-0">
        <div className="flex items-center gap-1.5 min-w-0">
          <Users size={14} className="text-white shrink-0" />
          <h2 className="text-xs font-semibold text-[#fff8f0] m-0 truncate [text-shadow:1px_1px_0_#5a3010]">
            {roomName}
          </h2>
        </div>
        <span className="text-[10px] text-[var(--ink-light)] bg-[var(--bg-panel)] border-2 border-[var(--border)] px-1.5 py-0 rounded-md shrink-0">
          {members.length} online
        </span>
        <button
          type="button"
          onClick={enterFocusMode}
          title="Hide side panels and the top bar for an immersive view"
          className="inline-flex items-center gap-1 bg-[var(--gold-mid)] px-2 py-0.5 rounded-md
                     text-[10px] font-semibold text-white border-2 border-[var(--shadow)]
                     shadow-[2px_2px_0_0_var(--shadow)]
                     hover:bg-[var(--gold-lo)]
                     active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0_0_var(--shadow)]
                     transition-[transform,box-shadow,background-color] duration-75 shrink-0"
        >
          <Maximize2 size={10} />
          <span>Fullscreen</span>
        </button>
        <button
          type="button"
          onClick={handleLeaveRoom}
          title="Leave this classroom and return to the campus map"
          className="inline-flex items-center gap-1 bg-red-500 px-2 py-0.5 rounded-md
                     text-[10px] font-semibold text-white border-2 border-[var(--shadow)]
                     shadow-[2px_2px_0_0_var(--shadow)]
                     hover:bg-red-600
                     active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0_0_var(--shadow)]
                     transition-[transform,box-shadow,background-color] duration-75 shrink-0"
        >
          <LogOut size={10} />
          <span>Leave</span>
        </button>
      </div>
    ),
    [roomName, members.length, enterFocusMode, handleLeaveRoom]
  );

  // Hide the global Header entirely in fullscreen; otherwise render the
  // room slot only when the room is on screen so other pages keep their
  // normal header (the slot is null when isViewingRoom is false).
  useHeaderSlot(isViewingRoom ? headerSlot : null, {
    hidden: isViewingRoom && focusMode,
  });

  return (
    <div
      // Fixed-position overlay covering the area below the global Header
      // (or the entire viewport when in fullscreen). Z-index sits above
      // Layout's <main> but well below sonner toasts.
      className="flex flex-col bg-[var(--bg)]"
      style={{
        position: 'fixed',
        left: 0,
        right: 0,
        top: focusMode ? 0 : HEADER_HEIGHT,
        bottom: 0,
        zIndex: 30,
        // visibility (not display:none) keeps DynamicDisplay's container at
        // its real size so ResizeObserver dimensions never go to 0 and the
        // bubble scale doesn't pop on becoming visible.
        visibility: isViewingRoom ? 'visible' : 'hidden',
        pointerEvents: isViewingRoom ? 'auto' : 'none',
      }}
      aria-hidden={!isViewingRoom}
      onMouseMove={onHostMouseMove}
      onMouseLeave={onHostMouseLeave}
    >
      <div className="flex flex-1 min-h-0">
        <div
          className="relative bg-[var(--bg)] [&_.sdv-sidebar]:!border-r-0 [&_.sdv-sidebar]:!shadow-none [&_.sdv-footer]:!hidden"
          style={{
            width: leftCollapsed ? COLLAPSED_STRIP : leftWidth,
            flexShrink: 0,
            overflow: 'hidden',
            transition: sideTransition,
          }}
        >
          <button
            type="button"
            onClick={onLeftCollapseToggle}
            title={leftCollapsed ? 'Show focus timer' : 'Hide focus timer'}
            // opacity + pointer-events tied to leftBtnVisible so the button
            // fades in only when the cursor approaches the resize bar
            // (or when the panel is collapsed and the chevron is the only
            // way back). Inline `transition` lists both opacity (slow fade)
            // and the existing transform/shadow/color transitions so the
            // active-press feedback still works.
            style={{
              opacity: leftBtnVisible ? 1 : 0,
              pointerEvents: leftBtnVisible ? 'auto' : 'none',
              transition:
                'opacity 0.4s ease, transform 75ms, box-shadow 75ms, background-color 75ms, color 75ms',
            }}
            className="absolute top-[calc(50%-28px)] right-1 z-10
                     flex items-center justify-center w-6 h-14
                     bg-[var(--bg-panel)] border-2 border-[var(--border)] rounded-md
                     shadow-[2px_2px_0_0_var(--shadow)]
                     text-[var(--ink)] hover:bg-[var(--gold-mid)] hover:text-white
                     active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0_0_var(--shadow)]"
          >
            {leftCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
          </button>
          <div
            style={{
              width: leftWidth,
              height: '100%',
              // Don't set `visibility: visible` explicitly — that would
              // override the host wrapper's `visibility: hidden` when the
              // user navigates to /profile etc. (CSS visibility:visible
              // beats an ancestor's visibility:hidden.) Leaving it
              // undefined lets it inherit, so the panel hides correctly
              // alongside the rest of the room.
              visibility: leftCollapsed ? 'hidden' : undefined,
            }}
          >
            <FocusTimer
              // key=classroomId forces a fresh FocusTimer instance whenever
              // the user moves to a different classroom — the unmount cleanup
              // closes any in-flight focus_history record before the new
              // instance starts. See docs/focus-history.md.
              key={classroomId}
              classroomId={classroomId}
              onStart={handleSessionStart}
              onTimerStart={handleTimerStart}
            />
          </div>
        </div>

        {!leftCollapsed && (
          <div
            className="w-1 bg-[var(--border)] hover:bg-[var(--gold-mid)] active:bg-[var(--gold-lo)] transition-colors"
            style={{ cursor: 'col-resize', flexShrink: 0 }}
            onMouseDown={onLeftDragStart}
          />
        )}

        <div className="flex-1 min-w-0 relative">
          <DynamicDisplay
            seatedCharacters={seatedWithMocks}
            onSeatClick={handleSeatClick}
            pendingSeatId={pendingSeatId}
            sceneId={sceneIdFromRoomType(classroom?.roomType)}
          />

          {focusMode && (
            <button
              type="button"
              onClick={exitFocusMode}
              title="Exit fullscreen (Esc)"
              className="absolute top-3 right-3 z-20 inline-flex items-center gap-1.5
                       bg-[var(--gold-mid)] hover:bg-[var(--gold-lo)]
                       px-3 py-1.5 rounded-md text-xs font-semibold text-white
                       border-2 border-[var(--shadow)] shadow-[3px_3px_0_0_var(--shadow)]
                       active:translate-x-[1px] active:translate-y-[1px] active:shadow-[2px_2px_0_0_var(--shadow)]
                       transition-[transform,box-shadow,background-color] duration-75"
            >
              <Minimize2 size={14} />
              <span>Exit fullscreen</span>
            </button>
          )}

          {!isConnected && !wasReplaced && (
            <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-yellow-100 text-yellow-800 text-xs px-3 py-1 rounded shadow">
              Connecting to room...
            </div>
          )}

          {wasReplaced && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/40">
              <div className="bg-[var(--bg-panel)] border-2 border-[var(--border)] rounded-md p-6 max-w-sm shadow-[3px_3px_0_0_var(--shadow)] text-center">
                <p className="font-semibold text-[var(--ink)] mb-2">Signed in on another device</p>
                <p className="text-sm text-[var(--ink-light)]">
                  You were disconnected because the same account opened the app elsewhere. Refresh
                  this page to take over the session here.
                </p>
                <p className="text-xs text-[var(--ink-light)] opacity-70 mt-3">
                  This is expected — Rush Hours uses one active session per account.
                </p>
              </div>
            </div>
          )}

          {errorBanner && (
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 bg-red-100 text-red-800 text-xs px-3 py-1 rounded shadow">
              {errorBanner}
            </div>
          )}
        </div>

        {!rightCollapsed && (
          <div
            className="w-1 bg-[var(--border)] hover:bg-[var(--gold-mid)] active:bg-[var(--gold-lo)] transition-colors"
            style={{ cursor: 'col-resize', flexShrink: 0 }}
            onMouseDown={onRightDragStart}
          />
        )}

        <div
          className="relative bg-[var(--bg)]"
          style={{
            width: rightCollapsed ? COLLAPSED_STRIP : rightWidth,
            flexShrink: 0,
            overflow: 'hidden',
            transition: skipRightTransition ? 'none' : sideTransition,
          }}
        >
          <button
            type="button"
            onClick={() => setRightCollapsed((prev) => !prev)}
            title={rightCollapsed ? 'Show chat' : 'Hide chat'}
            className="absolute top-[calc(50%-28px)] left-1 z-10
                     flex items-center justify-center w-6 h-14
                     bg-[var(--bg-panel)] border-2 border-[var(--border)] rounded-md
                     shadow-[2px_2px_0_0_var(--shadow)]
                     text-[var(--ink)] hover:bg-[var(--gold-mid)] hover:text-white
                     active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0_0_var(--shadow)]
                     transition-[transform,box-shadow,background-color,color] duration-75"
          >
            {rightCollapsed ? <ChevronLeft size={20} /> : <ChevronRight size={20} />}
          </button>
          <div
            style={{
              width: rightWidth,
              height: '100%',
              // Same as the left panel: leave undefined so it inherits the
              // host's hidden state on /profile etc.
              visibility: rightCollapsed ? 'hidden' : undefined,
            }}
          >
            <RealtimeChat
              key={classroomId}
              classroomId={classroomId}
              messages={messages}
              onSendMessage={sendMessage}
              currentUserId={currentUserId}
              pendingMessage={pendingMessage}
              onForceSend={forceSend}
              onCancelPending={cancelPending}
              isSending={isSending}
              isBlocked={isBlocked}
            />
          </div>
        </div>
      </div>

      <div className="h-7 shrink-0 bg-[linear-gradient(180deg,#b8845a_0%,#a07048_60%,#7a5030_100%)]" />
    </div>
  );
};

export default FocusRoomHost;
