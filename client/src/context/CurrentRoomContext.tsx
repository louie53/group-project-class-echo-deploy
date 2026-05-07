import React, { useCallback, useEffect, useRef, useState } from 'react';

import {
  CURRENT_ROOM_STORAGE_KEY,
  CurrentRoomContext,
  type CurrentRoomState,
} from './current-room-context';
import { useAuth } from '../hooks/useAuth';
import { logger } from '../utils/logger';
import type { Building, ClassroomApi } from '../types';

const readClassroomIdFromSession = (): string | null => {
  try {
    const raw = sessionStorage.getItem(CURRENT_ROOM_STORAGE_KEY);
    if (!raw || typeof raw !== 'string') return null;
    return raw;
  } catch (err) {
    logger.warn('CurrentRoomProvider', 'Failed to read stored room id', err);
    return null;
  }
};

export const CurrentRoomProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Hydrate classroomId from sessionStorage so a hard refresh on a focus-room
  // URL — or on /profile while still "in" a room — restores the membership.
  // classroom/building are not persisted; they live in memory only and may
  // be undefined post-refresh until the user re-enters via the map.
  const [current, setCurrent] = useState<CurrentRoomState | null>(() => {
    const id = readClassroomIdFromSession();
    return id ? { classroomId: id } : null;
  });

  const enterRoom = useCallback(
    (classroomId: string, classroom?: ClassroomApi, building?: Building) => {
      setCurrent((prev) => {
        // Same room: merge in any newer classroom/building hints from the
        // caller without resetting state (so downstream effects keyed on
        // classroomId don't re-fire spuriously).
        if (prev && prev.classroomId === classroomId) {
          return {
            classroomId,
            classroom: classroom ?? prev.classroom,
            building: building ?? prev.building,
          };
        }
        return { classroomId, classroom, building };
      });
    },
    []
  );

  const leaveRoom = useCallback(() => {
    setCurrent(null);
  }, []);

  // Persist only the id. Sync writes mirror the in-memory state.
  useEffect(() => {
    try {
      if (current) {
        sessionStorage.setItem(CURRENT_ROOM_STORAGE_KEY, current.classroomId);
      } else {
        sessionStorage.removeItem(CURRENT_ROOM_STORAGE_KEY);
      }
    } catch (err) {
      logger.warn('CurrentRoomProvider', 'Failed to persist room id', err);
    }
  }, [current]);

  // Clear on logout. Tracked via a ref so the initial null-user phase (during
  // session restore) doesn't trip the clear.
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
    const timer = window.setTimeout(() => leaveRoom(), 0);
    return () => window.clearTimeout(timer);
  }, [user, isLoading, leaveRoom]);

  return (
    <CurrentRoomContext.Provider value={{ current, enterRoom, leaveRoom }}>
      {children}
    </CurrentRoomContext.Provider>
  );
};
