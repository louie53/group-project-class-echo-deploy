import React, { useCallback, useEffect, useRef, useState } from 'react';

import { CurrentRoomContext, type CurrentRoomState } from './current-room-context';
import { useAuth } from '../hooks/useAuth';
import type { Building, ClassroomApi } from '../types';

export const CurrentRoomProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  // Membership lives in memory only. A hard refresh resets state to null;
  // RoomRouteBinder rehydrates from the URL by re-fetching the classroom
  // when the user lands on /focus-room/:id, so deep links still work.
  const [current, setCurrent] = useState<CurrentRoomState | null>(null);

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
