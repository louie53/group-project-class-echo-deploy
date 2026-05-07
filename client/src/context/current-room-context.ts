import { createContext } from 'react';

import type { Building, ClassroomApi } from '../types';

export interface CurrentRoomState {
  classroomId: string;
  /**
   * Full classroom record. In-memory only — survives in-tab navigation
   * because FocusRoomHost stays mounted, but is lost on page refresh.
   * Host falls back to "Room <id>" for the title in that case.
   */
  classroom?: ClassroomApi;
  /** Full building record. In-memory only, same lifecycle as `classroom`. */
  building?: Building;
}

export interface CurrentRoomContextValue {
  /** Identity of the room the user is currently a member of, or null. */
  current: CurrentRoomState | null;
  /**
   * Mark the user as having joined a room. Idempotent: re-calling with the
   * same classroomId merges new classroom/building data without churning
   * downstream effects.
   */
  enterRoom: (
    classroomId: string,
    classroom?: ClassroomApi,
    building?: Building
  ) => void;
  /** Clear the active room (Leave button, account replacement, logout). */
  leaveRoom: () => void;
}

export const CurrentRoomContext = createContext<CurrentRoomContextValue | undefined>(undefined);

// sessionStorage holds ONLY the classroomId. classroom/building are in-memory
// because the Host stays mounted across page navigation; on a hard refresh
// we fall back to displaying "Room <id>" until the user re-enters via the map.
export const CURRENT_ROOM_STORAGE_KEY = 'rushhours.currentRoom.classroomId';
