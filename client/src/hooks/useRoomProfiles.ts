import { useCallback, useEffect, useRef, useState } from 'react';
import type { Socket } from 'socket.io-client';

import { fetchUsersByIds } from '../services/userService';
import type { RoomUserProfile, UserProfileUpdatedPayload } from '../types/focusRoomSocket';
import { logger } from '../utils/logger';

/**
 * Resolves render-time profile data for a set of room members.
 *
 * The map this hook returns is React state, not a long-lived cache: when a
 * member leaves the room they are dropped, and when the server broadcasts
 * `user:profile-updated` the affected entry is refetched from the DB. This
 * keeps the focus room visually in sync with profile edits without ever
 * snapshotting profile data on the server side.
 */
export const useRoomProfiles = (
  memberIds: string[],
  socket: Socket | null
): Map<string, RoomUserProfile> => {
  const [profiles, setProfiles] = useState<Map<string, RoomUserProfile>>(new Map());

  // Hold the latest known ids in a ref so the socket-event handler always reads
  // a current copy instead of binding to a stale closure each rerender.
  const knownIdsRef = useRef<Set<string>>(new Set());

  const refetchSingle = useCallback(async (userId: string) => {
    try {
      const fresh = await fetchUsersByIds([userId]);
      const next = fresh[0];
      if (!next) return;
      setProfiles((prev) => {
        const updated = new Map(prev);
        updated.set(userId, next);
        return updated;
      });
    } catch (err) {
      logger.warn('useRoomProfiles', `Failed to refetch profile for ${userId}`, err);
    }
  }, []);

  // Reconcile the known map with the current memberIds set: fetch ids that
  // arrived this tick, drop ids that left.
  useEffect(() => {
    const idSet = new Set(memberIds);
    knownIdsRef.current = idSet;

    setProfiles((prev) => {
      let changed = false;
      const trimmed = new Map(prev);
      for (const id of trimmed.keys()) {
        if (!idSet.has(id)) {
          trimmed.delete(id);
          changed = true;
        }
      }
      return changed ? trimmed : prev;
    });

    const missing = memberIds.filter((id) => !profiles.has(id));
    if (missing.length === 0) return;

    let cancelled = false;
    fetchUsersByIds(missing)
      .then((fetched) => {
        if (cancelled) return;
        setProfiles((prev) => {
          const next = new Map(prev);
          for (const profile of fetched) {
            // Guard against members who left between request and response.
            if (knownIdsRef.current.has(profile._id)) {
              next.set(profile._id, profile);
            }
          }
          return next;
        });
      })
      .catch((err) => {
        logger.warn('useRoomProfiles', 'Batch fetch failed', err);
      });

    return () => {
      cancelled = true;
    };
    // `profiles` intentionally excluded from deps: including it would cause an
    // extra render cycle every time we set state. We only need the *current*
    // membership list to drive fetches; profiles is read via .has() above.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [memberIds]);

  // Refetch a single user's profile when the server reports they changed it.
  useEffect(() => {
    if (!socket) return;
    const handler = (payload: UserProfileUpdatedPayload) => {
      if (!payload?.userId) return;
      // Only refetch if this user is currently visible in our room — otherwise
      // the broadcast is for a room we are no longer in (rare, but possible
      // during a race with leaving) and we should not pollute the map.
      if (!knownIdsRef.current.has(payload.userId)) return;
      void refetchSingle(payload.userId);
    };
    socket.on('user:profile-updated', handler);
    return () => {
      socket.off('user:profile-updated', handler);
    };
  }, [socket, refetchSingle]);

  return profiles;
};
