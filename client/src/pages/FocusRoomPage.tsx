import { useCallback, useEffect, useMemo, useState } from 'react';
import { useLocation, useParams } from 'react-router-dom';
import { ChevronLeft, ChevronRight, Maximize2, Minimize2 } from 'lucide-react';

import FocusTimer from '../components/FocusTimer';
import DynamicDisplay, { type SeatedCharacter } from '../components/DynamicDisplay';
import RealtimeChat from '../components/RealtimeChat';
import { DEFAULT_CHARACTER_ID, findCharacterSprite } from '../constants/characterSprites';
import { useFocusRoomSocket } from '../hooks/useFocusRoomSocket';
import type { Building, ClassroomApi, RoomUser } from '../types';
import type { FocusRoomMember, FocusRoomMemberStatus } from '../types/focusRoomSocket';
import { flagFromCountryCode } from '../utils/flag';
import { useChat } from '../hooks/useChat';
import { useAuth } from '../hooks/useAuth';

interface FocusRoomLocationState {
  classroom?: ClassroomApi;
  building?: Building;
}

const CURRENT_USER_ID = 'self';

const LEFT_DEFAULT = 300;
const LEFT_MIN = 300;
const LEFT_MAX = 500;
const RIGHT_DEFAULT = 300;
const RIGHT_MIN = 240;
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

const memberToSeated = (member: FocusRoomMember): SeatedCharacter => {
  const sprite = findCharacterSprite(member.profile.roomAvatarUrl || DEFAULT_CHARACTER_ID);
  const flag = flagFromCountryCode(member.profile.nationality);
  // Show flag only; the country code abbreviation is dropped because its
  // visual styling is inconsistent across emoji renderers.
  const nationalityDisplay = flag || '';

  return {
    seatId: member.seatId,
    sprite,
    info: {
      // RoomUser/CharacterInfo predates the rename; the value here is the
      // canonical user.name from the server.
      nickname: member.profile.name || 'Anon',
      nationality: nationalityDisplay,
      major: member.profile.major,
      thoughts: buildThoughts(member.status),
    },
  };
};

const memberToRoomUser = (member: FocusRoomMember): RoomUser => ({
  id: member.userId,
  nickname: member.profile.name || 'Anon',
  avatarUrl: member.profile.avatar,
  nationality: member.profile.nationality,
  major: member.profile.major,
});

const FocusRoomPage = () => {
  const { classroomId } = useParams<{ classroomId: string }>();
  const location = useLocation();
  const navState = (location.state ?? null) as FocusRoomLocationState | null;
  const classroom = navState?.classroom;
  const building = navState?.building;

  // Connect to focus room socket (includes real-time room state + shared socket instance)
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

  const toggleFocusMode = () => {
    const next = !focusMode;
    setLeftCollapsed(next);
    setRightCollapsed(next);
  };

  const roomName =
    building && classroom
      ? `${building.name} — ${classroom.roomNumber} ${classroom.name}`
      : `Room ${classroomId ?? 'unknown'}`;

  const seatedCharacters = useMemo(() => members.map(memberToSeated), [members]);
  const roomUsers = useMemo(() => members.map(memberToRoomUser), [members]);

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

  const sideTransition = isDragging ? 'none' : 'width 0.2s ease';

  return (
    <div className="flex h-[calc(100vh-60px)]">
      {/* Left panel */}
      <div
        className="relative bg-white border-r border-gray-200"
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
          className="absolute top-1/2 -translate-y-1/2 right-1 z-10
                     flex items-center justify-center w-6 h-14
                     bg-white border border-gray-300 rounded-md shadow-sm
                     text-gray-600 hover:text-gray-900 hover:bg-gray-50"
        >
          {leftCollapsed ? (
            <ChevronRight size={20} strokeWidth={2.5} />
          ) : (
            <ChevronLeft size={20} strokeWidth={2.5} />
          )}
        </button>
        <div
          style={{
            width: leftWidth,
            height: '100%',
            visibility: leftCollapsed ? 'hidden' : 'visible',
          }}
        >
          <FocusTimer onStart={handleSessionStart} />
        </div>
      </div>

      {/* Left drag handle */}
      {!leftCollapsed && (
        <div
          className="w-1 bg-gray-200 hover:bg-blue-300 active:bg-blue-400 transition-colors"
          style={{ cursor: 'col-resize', flexShrink: 0 }}
          onMouseDown={onLeftDragStart}
        />
      )}

      {/* Center scene */}
      <div className="flex-1 min-w-0 relative">
        <DynamicDisplay
          roomName={roomName}
          users={roomUsers}
          seatedCharacters={seatedCharacters}
          onSeatClick={handleSeatClick}
          pendingSeatId={pendingSeatId}
          headerExtra={
            <button
              type="button"
              onClick={toggleFocusMode}
              title={focusMode ? 'Restore side panels' : 'Hide side panels for an immersive view'}
              className="inline-flex items-center gap-1.5 rounded-md bg-blue-600 px-3 py-1
                         text-xs font-semibold text-white hover:bg-blue-700 active:bg-blue-800
                         shadow-sm"
            >
              {focusMode ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
              <span>{focusMode ? 'Exit fullscreen' : 'Fullscreen'}</span>
            </button>
          }
        />

        {!isConnected && !wasReplaced && (
          <div className="absolute top-2 left-1/2 -translate-x-1/2 bg-yellow-100 text-yellow-800 text-xs px-3 py-1 rounded shadow">
            Connecting to room...
          </div>
        )}

        {wasReplaced && (
          <div className="absolute inset-0 flex items-center justify-center bg-black/40">
            <div className="bg-white rounded-lg p-6 max-w-sm shadow-lg text-center">
              <p className="font-semibold text-gray-900 mb-2">Signed in on another device</p>
              <p className="text-sm text-gray-600">
                You were disconnected because the same account opened the app elsewhere. Refresh
                this page to take over the session here.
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
          className="w-1 bg-gray-200 hover:bg-blue-300 active:bg-blue-400 transition-colors"
          style={{ cursor: 'col-resize', flexShrink: 0 }}
          onMouseDown={onRightDragStart}
        />
      )}

      {/* Right panel */}
      <div
        className="relative bg-white border-l border-gray-200"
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
          className="absolute top-1/2 -translate-y-1/2 left-1 z-10
                     flex items-center justify-center w-6 h-14
                     bg-white border border-gray-300 rounded-md shadow-sm
                     text-gray-600 hover:text-gray-900 hover:bg-gray-50"
        >
          {rightCollapsed ? (
            <ChevronLeft size={20} strokeWidth={2.5} />
          ) : (
            <ChevronRight size={20} strokeWidth={2.5} />
          )}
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
  );
};

export default FocusRoomPage;
