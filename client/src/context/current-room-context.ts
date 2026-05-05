import { createContext } from 'react';

import type { Building, ClassroomApi } from '../types';

export interface CurrentRoomSnapshot {
  classroomId: string;
  /** Full classroom record from the API; lets the room page render the proper
   *  title (Building — Room# Name) without depending on react-router state,
   *  which is lost on refresh and on Header-button navigation. */
  classroom?: ClassroomApi;
  /** Full building record (includes the map overlay geometry). Stored so the
   *  page can offer back-to-map context if needed. */
  building?: Building;
  /** Last seat the user occupied in this room. Sent to the server as
   *  preferredSeatId when re-joining; if the seat is still free, the server
   *  hands it back. Falls back silently to a random free seat. */
  lastSeatId?: string;
}

export interface CurrentRoomContextValue {
  currentRoom: CurrentRoomSnapshot | null;
  setCurrentRoom: (room: CurrentRoomSnapshot) => void;
  updateLastSeat: (seatId: string) => void;
  clearCurrentRoom: () => void;
}

export const CurrentRoomContext = createContext<CurrentRoomContextValue | undefined>(undefined);

export const CURRENT_ROOM_STORAGE_KEY = 'rushhours.currentRoom';
