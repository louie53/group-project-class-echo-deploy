import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import {
  ChevronLeft,
  ChevronRight,
  LogOut,
  Maximize2,
  Minimize2,
  Users,
} from '../components/icons/PixelIcons';

import FocusTimer from '../components/FocusTimer';
import DynamicDisplay, { type SeatedCharacter } from '../components/DynamicDisplay';
import RealtimeChat from '../components/RealtimeChat';
import { DEFAULT_CHARACTER_ID, findCharacterSprite } from '../constants/characterSprites';
import { useFocusRoomSocket } from '../hooks/useFocusRoomSocket';
import type { Building, ClassroomApi } from '../types';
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

interface FocusRoomLocationState {
  classroom?: ClassroomApi;
  building?: Building;
}

const LEFT_DEFAULT = 300;
const LEFT_MIN = 300;
const LEFT_MAX = 500;
const RIGHT_DEFAULT = 300;
// Mirror the left side so user-dragged widths stay symmetric.
const RIGHT_MIN = 300;
const RIGHT_MAX = 500;
const COLLAPSED_STRIP = 24;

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
      nickname: profile?.name || 'Anon',
      nationality: nationalityDisplay,
      major: profile?.major ?? '',
      thoughts: buildThoughts(member.status),
    },
  };
};

const FocusRoomPage = () => {
  const { classroomId } = useParams<{ classroomId: string }>();
  const location = useLocation();
  const navigate = useNavigate();
  const { currentRoom, setCurrentRoom, updateLastSeat, clearCurrentRoom } = useCurrentRoom();
  const navState = (location.state ?? null) as FocusRoomLocationState | null;
  // Resolution order for the classroom/building details: react-router state
  // (freshest, used when arriving from CampusMap or Header), then the
  // session-persisted snapshot (survives refresh and Header navigations that
  // don't pass state). Last resort: the page renders with classroomId only.
  const snapshotMatchesRoute = currentRoom?.classroomId === classroomId;
  const classroom =
    navState?.classroom ?? (snapshotMatchesRoute ? currentRoom?.classroom : undefined);
  const building = navState?.building ?? (snapshotMatchesRoute ? currentRoom?.building : undefined);

  // Connect to focus room socket. preferredSeatId asks the server to put the
  // user back in their previous seat (this room) if it is still free.
  const preferredSeatId = snapshotMatchesRoute ? currentRoom?.lastSeatId : undefined;
  const {
    members,
    changeSeat,
    setStatus,
    pendingSeatId,
    isConnected,
    lastError,
    wasReplaced,
    socket,
  } = useFocusRoomSocket(classroomId, preferredSeatId);
  // Chat state & actions (uses the same socket; no new connection is created)
  const { messages, sendMessage } = useChat(socket);
  // Get current logged-in user from global auth context
  // Note: This is NOT derived from room members — it's the authenticated user identity
  // Used for chat UI (e.g. align my messages to the right)
  const { user } = useAuth();
  const currentUserId = user?._id ?? '';

  const [leftWidth, setLeftWidth] = useState(LEFT_DEFAULT);
  const [rightWidth, setRightWidth] = useState(RIGHT_DEFAULT);
  const [leftCollapsed, setLeftCollapsed] = useState(false);
  const [rightCollapsed, setRightCollapsed] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const focusMode = leftCollapsed && rightCollapsed;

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

  const setFocusMode = useCallback((next: boolean) => {
    setLeftCollapsed(next);
    setRightCollapsed(next);
  }, []);

  const exitFocusMode = useCallback(() => setFocusMode(false), [setFocusMode]);

  // Esc exits fullscreen so the user is never stranded when the Header (and
  // its Fullscreen toggle) is hidden.
  useEffect(() => {
    if (!focusMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') exitFocusMode();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [focusMode, exitFocusMode]);

  // Auto-collapse the chat panel after a short grace period when the user
  // first lands in a focus room, so the chat is briefly visible (3s) and
  // then slides away to give the classroom scene the spotlight. The user
  // can still re-open it manually via the toggle button afterwards.
  useEffect(() => {
    const t = window.setTimeout(() => setRightCollapsed(true), 2000);
    return () => window.clearTimeout(t);
  }, []);

  // When the user clicks Start in the timer (fresh or resume), wait 1s and
  // then collapse the left panel — the existing 1.5s eased width transition
  // carries the slide-away animation. Lets the classroom scene take over
  // once the user has committed to a focus session.
  const handleTimerStart = useCallback(() => {
    //window.setTimeout(() => setLeftCollapsed(true), 1000);
  }, []);

  const roomName =
    building && classroom
      ? `${building.name} — ${classroom.roomNumber} ${classroom.name}`
      : `Room ${classroomId ?? 'unknown'}`;

  // Register the room into the global "current room" snapshot so the Header's
  // Study Room button can navigate the user back here even after they wander
  // off to /profile or /. The full classroom + building objects are stashed
  // so the room title renders correctly on refresh and on Header-button
  // navigations (which don't carry react-router state). Cleared explicitly
  // via the Leave button, on wasReplaced, or on logout — NOT on unmount,
  // since route changes also unmount this page.
  useEffect(() => {
    if (!classroomId) return;
    setCurrentRoom({ classroomId, classroom, building });
  }, [classroomId, classroom, building, setCurrentRoom]);

  // Track the user's current seat in the snapshot so a future re-join asks
  // the server to give the same seat back (preferredSeatId).
  const myMemberSeatId = useMemo(
    () => members.find((m) => m.userId === currentUserId)?.seatId,
    [members, currentUserId]
  );
  useEffect(() => {
    if (myMemberSeatId) updateLastSeat(myMemberSeatId);
  }, [myMemberSeatId, updateLastSeat]);

  // If the server kicked us (same account joined elsewhere), drop the local
  // record so the Header button does not pretend we are still in.
  useEffect(() => {
    if (wasReplaced) clearCurrentRoom();
  }, [wasReplaced, clearCurrentRoom]);

  const handleLeaveRoom = useCallback(() => {
    clearCurrentRoom();
    toast.success('Left the classroom');
    navigate('/');
  }, [clearCurrentRoom, navigate]);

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
    // Show via a microtask so the setState is not synchronous within the
    // effect body (eslint react-hooks/set-state-in-effect).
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

  // 600ms eased width transition gives the auto-collapse a calm, deliberate
  // feel; bypassed during manual drag so the resize tracks the cursor 1:1.
  const sideTransition = isDragging ? 'none' : 'width 1.5s cubic-bezier(0.4, 0, 0.2, 1)';

  // Inject room info + Fullscreen toggle into the global Header. When in
  // fullscreen, hide the Header entirely; the floating exit button below
  // takes over.
  const headerSlot = useMemo(
    () => (
      <div className="flex items-center gap-3 min-w-0">
        <div className="flex items-center gap-2 min-w-0">
          <Users size={18} className="text-white shrink-0" />
          <h2 className="text-sm font-semibold text-[#fff8f0] m-0 truncate [text-shadow:1px_1px_0_#5a3010]">
            {roomName}
          </h2>
        </div>
        <span className="text-xs text-[var(--ink-light)] bg-[var(--bg-panel)] border-2 border-[var(--border)] px-2 py-0.5 rounded-md shrink-0">
          {members.length} online
        </span>
        <button
          type="button"
          onClick={() => setFocusMode(true)}
          title="Hide side panels and the top bar for an immersive view"
          className="inline-flex items-center gap-1.5 bg-[var(--gold-mid)] px-3 py-1 rounded-md
                     text-xs font-semibold text-white border-2 border-[var(--shadow)]
                     shadow-[2px_2px_0_0_var(--shadow)]
                     hover:bg-[var(--gold-lo)]
                     active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0_0_var(--shadow)]
                     transition-[transform,box-shadow,background-color] duration-75 shrink-0"
        >
          <Maximize2 size={14} />
          <span>Fullscreen</span>
        </button>
        <button
          type="button"
          onClick={handleLeaveRoom}
          title="Leave this classroom and return to the campus map"
          className="inline-flex items-center gap-1.5 bg-red-500 px-3 py-1 rounded-md
                     text-xs font-semibold text-white border-2 border-[var(--shadow)]
                     shadow-[2px_2px_0_0_var(--shadow)]
                     hover:bg-red-600
                     active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0_0_var(--shadow)]
                     transition-[transform,box-shadow,background-color] duration-75 shrink-0"
        >
          <LogOut size={14} />
          <span>Leave</span>
        </button>
      </div>
    ),
    [roomName, members.length, setFocusMode, handleLeaveRoom]
  );

  useHeaderSlot(headerSlot, { hidden: focusMode });

  // Outer height: when the global Header is visible, leave 60px for it.
  // When fullscreen hides it, take the whole viewport.
  const containerHeight = focusMode ? '100vh' : 'calc(100vh - 60px)';

  return (
    <div className="flex flex-col" style={{ height: containerHeight }}>
      {/* Inner row — left panel + drag handle + center scene + drag handle +
          right panel. Wrapped in a flex column with the unified footer below
          so drag handles and panel content end naturally above the shelf,
          without needing absolute positioning or height calc. */}
      <div className="flex flex-1 min-h-0">
        {/* Left panel — outer wrapper has no border; the drag handle to the
          right of it serves as the only vertical separator. The inner
          FocusTimer's `.sdv-sidebar` border-right and box-shadow are
          suppressed, and its own `.sdv-footer` is hidden because we render
          a single unified shelf at the page bottom. */}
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
            onClick={() => setLeftCollapsed((prev) => !prev)}
            title={leftCollapsed ? 'Show focus timer' : 'Hide focus timer'}
            className="absolute top-[calc(50%-28px)] right-1 z-10
                     flex items-center justify-center w-6 h-14
                     bg-[var(--bg-panel)] border-2 border-[var(--border)] rounded-md
                     shadow-[2px_2px_0_0_var(--shadow)]
                     text-[var(--ink)] hover:bg-[var(--gold-mid)] hover:text-white
                     active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0_0_var(--shadow)]
                     transition-[transform,box-shadow,background-color,color] duration-75"
          >
            {leftCollapsed ? <ChevronRight size={20} /> : <ChevronLeft size={20} />}
          </button>
          <div
            style={{
              width: leftWidth,
              height: '100%',
              visibility: leftCollapsed ? 'hidden' : 'visible',
            }}
          >
            <FocusTimer onStart={handleSessionStart} onTimerStart={handleTimerStart} />
          </div>
        </div>

        {/* Left drag handle */}
        {!leftCollapsed && (
          <div
            className="w-1 bg-[var(--border)] hover:bg-[var(--gold-mid)] active:bg-[var(--gold-lo)] transition-colors"
            style={{ cursor: 'col-resize', flexShrink: 0 }}
            onMouseDown={onLeftDragStart}
          />
        )}

        {/* Center scene */}
        <div className="flex-1 min-w-0 relative">
          <DynamicDisplay
            seatedCharacters={seatedCharacters}
            onSeatClick={handleSeatClick}
            pendingSeatId={pendingSeatId}
          />

          {/* Floating exit-fullscreen button: only shown in fullscreen, since
            the Header (with the regular Fullscreen toggle) is hidden then. */}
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

        {/* Right drag handle */}
        {!rightCollapsed && (
          <div
            className="w-1 bg-[var(--border)] hover:bg-[var(--gold-mid)] active:bg-[var(--gold-lo)] transition-colors"
            style={{ cursor: 'col-resize', flexShrink: 0 }}
            onMouseDown={onRightDragStart}
          />
        )}

        {/* Right panel — same logic as left, drag handle is the divider. */}
        <div
          className="relative bg-[var(--bg)]"
          style={{
            width: rightCollapsed ? COLLAPSED_STRIP : rightWidth,
            flexShrink: 0,
            overflow: 'hidden',
            transition: sideTransition,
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
              visibility: rightCollapsed ? 'hidden' : 'visible',
            }}
          >
            <RealtimeChat
              messages={messages}
              onSendMessage={sendMessage}
              currentUserId={currentUserId}
            />
          </div>
        </div>
      </div>

      {/* Unified wood-grain footer spanning the full page width, replacing
          the per-panel shelves so the shelf reads as one continuous surface. */}
      <div className="h-7 shrink-0 bg-[linear-gradient(180deg,#b8845a_0%,#a07048_60%,#7a5030_100%)]" />
    </div>
  );
};

export default FocusRoomPage;
