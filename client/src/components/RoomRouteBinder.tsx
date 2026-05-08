import { useEffect } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';

import { MAP_OVERLAYS } from '../constants/mapOverlays';
import { useCurrentRoom } from '../hooks/useCurrentRoom';
import { fetchClassroomById } from '../services/buildingService';
import type { Building } from '../types';
import { logger } from '../utils/logger';

/**
 * Acts as the route element for `/focus-room/:classroomId`. Renders a
 * spinner while fetching the classroom record so `enterRoom` can be
 * called with full data; once that lands, the App-level FocusRoomHost
 * takes over the visible UI and this binder renders nothing.
 *
 * Why fetch here: membership state is intentionally not persisted (no
 * sessionStorage), so a hard refresh / deep-link arrives with `current`
 * still null. The URL is the source of truth, and this binder is what
 * turns that URL back into a fully populated active room.
 *
 * No local status state — `alreadyInRoom` is derived from the room
 * context, and flips to `true` on the render after `enterRoom`. That's
 * what gates the spinner vs null, so the effect never has to call
 * setState itself (only `enterRoom`, deferred behind `await`).
 */
const RoomRouteBinder = () => {
  const { classroomId } = useParams<{ classroomId: string }>();
  const { current, enterRoom } = useCurrentRoom();
  const navigate = useNavigate();

  // Skip the fetch if we're already in this room — entering via the map
  // already wired up enterRoom with full data; refetching would be wasted
  // work (and would cause flashes on every route change inside the same room).
  const alreadyInRoom = !!current && current.classroomId === classroomId && !!current.classroom;

  useEffect(() => {
    if (!classroomId) {
      navigate('/', { replace: true });
      return;
    }
    if (alreadyInRoom) return;

    let cancelled = false;

    (async () => {
      try {
        const result = await fetchClassroomById(classroomId);
        if (cancelled) return;

        if (!result) {
          // Server said 404 — invalid classroom id in the URL.
          toast.error('Classroom not found');
          navigate('/', { replace: true });
          return;
        }

        // Merge map-overlay metadata onto the building so it matches
        // the shape produced by useCampusData (Building, not BuildingApi).
        const overlay = MAP_OVERLAYS[result.building.code];
        if (!overlay) {
          // No overlay means we can't display this building on the map,
          // but the room itself is still valid for focus use. Fall back
          // to a neutral overlay so callers downstream don't crash.
          logger.warn(
            'RoomRouteBinder',
            `No MAP_OVERLAYS entry for building code ${result.building.code}`
          );
        }
        const fullBuilding: Building = {
          ...result.building,
          ...(overlay ?? { x: 0, y: 0, w: 0, h: 0, color: '#888', icon: '🏫' }),
        };

        enterRoom(classroomId, result.classroom, fullBuilding);
      } catch (error) {
        if (cancelled) return;
        logger.error('RoomRouteBinder', 'Failed to load classroom', error);
        toast.error('Could not load classroom');
        navigate('/', { replace: true });
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [classroomId, alreadyInRoom, enterRoom, navigate]);

  if (alreadyInRoom) return null;

  return (
    <div className="min-h-[60vh] flex items-center justify-center bg-[var(--bg)]">
      <div className="flex flex-col items-center gap-3 text-[var(--ink-light)]">
        <div className="w-8 h-8 border-4 border-[var(--gold-mid)] border-t-transparent rounded-full animate-spin" />
        <p className="text-sm">Loading classroom...</p>
      </div>
    </div>
  );
};

export default RoomRouteBinder;
