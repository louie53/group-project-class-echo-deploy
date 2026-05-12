import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';

import { MAP_OVERLAYS } from '../constants/mapOverlays';
import { useCurrentRoom } from '../hooks/useCurrentRoom';
import { fetchClassroomById } from '../services/buildingService';
import { preflightFocusRoomSession } from '../services/focusRoomService';
import type { Building } from '../types';
import { logger } from '../utils/logger';

/**
 * Acts as the route element for `/focus-room/:classroomId`. Two jobs:
 *
 *  1. Gate entry behind a preflight check against the server. If another
 *     tab/device already holds the focus-room session for this user, we
 *     render a "single window" modal and never call enterRoom — so the
 *     app never enters the room and FocusRoomHost never mounts. Doing
 *     the rejection at this level (rather than after enterRoom) avoids a
 *     leaveRoom() → unmount → re-fetch → re-enter loop that would
 *     otherwise flicker the modal.
 *  2. If preflight passes, fetch the classroom record so enterRoom can
 *     be called with full data; once that lands, the App-level
 *     FocusRoomHost takes over the visible UI and this binder renders
 *     nothing.
 *
 * Why fetch here at all: membership state is intentionally not persisted
 * (no sessionStorage), so a hard refresh / deep-link arrives with
 * `current` still null. The URL is the source of truth, and this binder
 * is what turns that URL back into a fully populated active room.
 */
const RoomRouteBinder = () => {
  const { classroomId } = useParams<{ classroomId: string }>();
  const { current, enterRoom } = useCurrentRoom();
  const navigate = useNavigate();
  const [rejected, setRejected] = useState(false);

  // Skip everything if we're already in this room — entering via the map
  // already wired up enterRoom with full data; refetching/re-preflighting
  // would be wasted work (and would cause flashes on every route change
  // inside the same room).
  const alreadyInRoom = !!current && current.classroomId === classroomId && !!current.classroom;

  useEffect(() => {
    if (!classroomId) {
      navigate('/', { replace: true });
      return;
    }
    if (alreadyInRoom) return;
    if (rejected) return;

    let cancelled = false;

    (async () => {
      const allowed = await preflightFocusRoomSession();
      if (cancelled) return;
      if (!allowed) {
        setRejected(true);
        return;
      }

      try {
        const result = await fetchClassroomById(classroomId);
        if (cancelled) return;

        if (!result) {
          toast.error('Classroom not found');
          navigate('/', { replace: true });
          return;
        }

        // Merge map-overlay metadata onto the building so it matches
        // the shape produced by useCampusData (Building, not BuildingApi).
        const overlay = MAP_OVERLAYS[result.building.code];
        if (!overlay) {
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
  }, [classroomId, alreadyInRoom, rejected, enterRoom, navigate]);

  if (rejected) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center bg-[var(--bg)] p-6">
        <div className="bg-[var(--bg-panel)] border-2 border-[var(--border)] rounded-md p-6 max-w-md shadow-[3px_3px_0_0_var(--shadow)]">
          <p className="font-semibold text-[var(--ink)] mb-3 text-center">
            Already in a Focus Room
          </p>
          <p className="text-sm text-[var(--ink-light)] mb-4">
            Your account is already inside a Focus Room somewhere else. Rush Hours only allows one
            active Focus Room session at a time, so we can't open another one here.
          </p>
          <p className="text-sm text-[var(--ink-light)] mb-2">
            Please check these places for an open Focus Room and close it:
          </p>
          <ul className="text-sm text-[var(--ink-light)] list-disc pl-5 mb-4 space-y-1">
            <li>Other tabs or windows in this browser</li>
            <li>Another browser you may be signed in to (Chrome, Safari, Firefox, Edge, …)</li>
            <li>Other devices — your phone, tablet, or another computer</li>
          </ul>
          <p className="text-sm text-[var(--ink-light)]">
            Once the other Focus Room is closed, refresh this page to join here.
          </p>
        </div>
      </div>
    );
  }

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
