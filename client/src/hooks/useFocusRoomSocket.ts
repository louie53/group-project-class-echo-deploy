import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';

import { getStoredToken } from '../services/authService';
import { createFocusRoomSocket } from '../services/socketClient';
import type {
  FocusRoomMember,
  FocusRoomMemberStatus,
  RoomErrorPayload,
  RoomMemberJoinedPayload,
  RoomMemberLeftPayload,
  RoomMemberSeatedPayload,
  RoomMemberStatusPayload,
  RoomStatePayload,
} from '../types/focusRoomSocket';
import { logger } from '../utils/logger';

// Matches the error message thrown by the server's singleConnectionMiddleware
// (server/src/sockets/socketAuth.ts → ERR_IN_SESSION_ELSEWHERE) when another
// tab/device is already holding the session. RoomRouteBinder's preflight
// normally catches this before mount; this handles the race where preflight
// passes but a concurrent tab claims the session before our handshake lands.
const ERR_IN_SESSION_ELSEWHERE = 'in_session_elsewhere';

export interface UseFocusRoomSocketResult {
  isConnected: boolean;
  members: FocusRoomMember[];
  changeSeat: (seatId: string) => void;
  /** Push the local user's session status (goal + thoughts) to the room. */
  setStatus: (status: FocusRoomMemberStatus) => void;
  /** Seat the user is trying to move to; cleared on server confirm or error. */
  pendingSeatId: string | null;
  lastError: RoomErrorPayload | null;
  wasReplaced: boolean;
  /** Raw socket exposed for chat (and other features) to attach listeners. */
  socket: Socket | null;
}

export const useFocusRoomSocket = (
  classroomId: string | undefined,
  preferredSeatId?: string
): UseFocusRoomSocketResult => {
  const [isConnected, setIsConnected] = useState(false);
  const [members, setMembers] = useState<FocusRoomMember[]>([]);
  const [pendingSeatId, setPendingSeatId] = useState<string | null>(null);
  const [lastError, setLastError] = useState<RoomErrorPayload | null>(null);
  const [wasReplaced, setWasReplaced] = useState(false);
  const [socket, setSocket] = useState<Socket | null>(null);

  const pendingSeatIdRef = useRef<string | null>(null);
  // Held in a ref so updates to preferredSeatId (e.g. user changes seat after
  // joining) do not tear down and reconnect the socket; only consulted at the
  // moment of room:join.
  const preferredSeatIdRef = useRef<string | undefined>(preferredSeatId);
  useEffect(() => {
    preferredSeatIdRef.current = preferredSeatId;
  }, [preferredSeatId]);

  useEffect(() => {
    if (!classroomId) return undefined;

    const token = getStoredToken();
    if (!token) {
      logger.warn('useFocusRoomSocket', 'No JWT token available; cannot connect');
      return undefined;
    }

    const socket = createFocusRoomSocket(token);
    // Initial socket state setup needs to be synchronous so consumers
    // (e.g. chat hooks reading `.socket`) see the new instance immediately
    // on the next render. Microtask deferral would briefly leak `null`.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSocket(socket);

    setMembers([]);
    setPendingSeatId(null);
    pendingSeatIdRef.current = null;
    setLastError(null);
    setWasReplaced(false);

    socket.on('connect', () => {
      setIsConnected(true);
      socket.emit('room:join', {
        classroomId,
        preferredSeatId: preferredSeatIdRef.current,
      });
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    socket.on('connect_error', (err: Error) => {
      logger.error('useFocusRoomSocket', 'Socket connect error', err);
      if (err.message === ERR_IN_SESSION_ELSEWHERE) {
        // Race: RoomRouteBinder's preflight passed but another tab claimed
        // the session before our handshake landed. Stop reconnect attempts
        // and signal upward; the host will leaveRoom() so RoomRouteBinder
        // re-runs preflight and shows the rejection UI.
        socket.io.reconnection(false);
        setWasReplaced(true);
        return;
      }
      setLastError({ code: 'invalid_classroom', message: err.message });
    });

    socket.on('room:state', (payload: RoomStatePayload) => {
      setMembers(payload.members);
    });

    socket.on('room:member-joined', (payload: RoomMemberJoinedPayload) => {
      setMembers((prev) => {
        if (prev.some((m) => m.userId === payload.member.userId)) return prev;
        return [...prev, payload.member];
      });
    });

    socket.on('room:member-left', (payload: RoomMemberLeftPayload) => {
      setMembers((prev) => prev.filter((m) => m.userId !== payload.userId));
    });

    socket.on('room:member-seated', (payload: RoomMemberSeatedPayload) => {
      setMembers((prev) =>
        prev.map((m) => (m.userId === payload.userId ? { ...m, seatId: payload.seatId } : m))
      );
      // Clear pending if the resolved seat matches what we were waiting for —
      // either we got it, or someone beat us to it (server will also send room:error in that case).
      if (pendingSeatIdRef.current === payload.seatId) {
        pendingSeatIdRef.current = null;
        setPendingSeatId(null);
      }
    });

    socket.on('room:member-status', (payload: RoomMemberStatusPayload) => {
      setMembers((prev) =>
        prev.map((m) => (m.userId === payload.userId ? { ...m, status: payload.status } : m))
      );
    });

    socket.on('room:error', (payload: RoomErrorPayload) => {
      logger.warn('useFocusRoomSocket', `Server error: ${payload.code}`, payload);
      setLastError(payload);
      // Any server-side error means the in-flight seat request (if any) has resolved.
      pendingSeatIdRef.current = null;
      setPendingSeatId(null);
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
      setSocket(null);
      setIsConnected(false);
    };
  }, [classroomId]);

  const changeSeat = useCallback(
    (seatId: string) => {
      if (!socket || !socket.connected) return;
      if (pendingSeatIdRef.current) return; // Block while a previous request is in flight
      pendingSeatIdRef.current = seatId;
      setPendingSeatId(seatId);
      socket.emit('room:seat', { seatId });
    },
    [socket]
  );

  const setStatus = useCallback(
    (status: FocusRoomMemberStatus) => {
      if (!socket || !socket.connected) return;
      socket.emit('room:status', status);
    },
    [socket]
  );

  return {
    isConnected,
    members,
    changeSeat,
    setStatus,
    pendingSeatId,
    lastError,
    wasReplaced,
    socket,
  };
};
