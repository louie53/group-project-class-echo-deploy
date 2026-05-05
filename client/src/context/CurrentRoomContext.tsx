import React, { useCallback, useEffect, useRef, useState } from 'react';

import {
  CURRENT_ROOM_STORAGE_KEY,
  CurrentRoomContext,
  type CurrentRoomSnapshot,
} from './current-room-context';
import { useAuth } from '../hooks/useAuth';
import { logger } from '../utils/logger';

const readFromSession = (): CurrentRoomSnapshot | null => {
  try {
    const raw = sessionStorage.getItem(CURRENT_ROOM_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CurrentRoomSnapshot;
    if (!parsed || typeof parsed.classroomId !== 'string') return null;
    return parsed;
  } catch (err) {
    logger.warn('CurrentRoomProvider', 'Failed to parse stored room snapshot', err);
    return null;
  }
};

export const CurrentRoomProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Hydrate from sessionStorage so a hard refresh on /focus-room/:id keeps the
  // record. sessionStorage is per-tab and clears when the tab closes, which
  // matches the "closing the page = leaving the room" semantics.
  const [currentRoom, setCurrentRoomState] = useState<CurrentRoomSnapshot | null>(() =>
    readFromSession()
  );

  const setCurrentRoom = useCallback((room: CurrentRoomSnapshot) => {
    // Merge with the previous snapshot so partial updates (e.g. a fresh
    // setCurrentRoom call from a page that does not know lastSeatId) do not
    // wipe fields the user already accumulated.
    setCurrentRoomState((prev) => {
      if (prev && prev.classroomId === room.classroomId) {
        return { ...prev, ...room };
      }
      return room;
    });
  }, []);

  const updateLastSeat = useCallback((seatId: string) => {
    setCurrentRoomState((prev) => (prev ? { ...prev, lastSeatId: seatId } : prev));
  }, []);

  const clearCurrentRoom = useCallback(() => {
    setCurrentRoomState(null);
  }, []);

  useEffect(() => {
    try {
      if (currentRoom) {
        sessionStorage.setItem(CURRENT_ROOM_STORAGE_KEY, JSON.stringify(currentRoom));
      } else {
        sessionStorage.removeItem(CURRENT_ROOM_STORAGE_KEY);
      }
    } catch (err) {
      logger.warn('CurrentRoomProvider', 'Failed to persist room snapshot', err);
    }
  }, [currentRoom]);

  // Clear the room snapshot when the user logs out. Tracked via a ref so we
  // do not clear on the initial mount (when user may transiently be null
  // while the session is being restored from the stored token).
  const { user, isLoading } = useAuth();
  const wasAuthenticatedRef = useRef(false);
  useEffect(() => {
    if (isLoading) return;
    if (user) {
      wasAuthenticatedRef.current = true;
      return;
    }
    if (!wasAuthenticatedRef.current) return;
    wasAuthenticatedRef.current = false;
    // Defer the setState so the effect body itself is synchronous, matching
    // the project's react-hooks/set-state-in-effect lint rule.
    const timer = window.setTimeout(() => clearCurrentRoom(), 0);
    return () => window.clearTimeout(timer);
  }, [user, isLoading, clearCurrentRoom]);

  return (
    <CurrentRoomContext.Provider
      value={{ currentRoom, setCurrentRoom, updateLastSeat, clearCurrentRoom }}
    >
      {children}
    </CurrentRoomContext.Provider>
  );
};
