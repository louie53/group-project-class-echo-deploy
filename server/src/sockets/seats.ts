/**
 * Seat ID lists per scene. Must stay in sync with the per-scene seat
 * tables in client/src/constants/roomScenes.ts (the client renders the
 * scene; the server owns validation + random assignment).
 *
 * SceneId is mirrored from the client (see client/src/constants/roomScenes.ts).
 * RoomType -> SceneId mapping is defined here so seat helpers can be
 * called with either; FocusRoomSocket fetches Classroom.roomType once
 * on join and converts via sceneFromRoomType().
 */
import type { RoomType } from '../types/classroom';

export type SceneId = 'classroom' | 'study_space';

const buildClassroomSeatIds = (): string[] => {
  const ids: string[] = [];
  const ROWS = 4;
  const COLS = 17;
  for (let row = 1; row <= ROWS; row++) {
    for (let col = 1; col <= COLS; col++) {
      ids.push(`seat-row${row}-${col.toString().padStart(2, '0')}`);
    }
  }
  return ids;
};

const CLASSROOM_SEAT_IDS: string[] = buildClassroomSeatIds();

// Study space rows 1, 2, 3. Mirror of the client list in roomScenes.ts;
// both must change together.
const STUDY_SPACE_SEAT_IDS: string[] = [
  // Row 1
  'row1_seat_1',
  'row1_seat_2',
  'row1_seat_3',
  'row1_seat_4',
  'row1_seat_5',
  'row1_seat_6',
  // Row 2
  'row2_seat_1',
  'row2_seat_2',
  'row2_seat_3',
  'row2_seat_4',
  // Row 3
  'row3_seat_1',
  'row3_seat_2',
  'row3_seat_3',
  'row3_seat_4',
  'row3_seat_5',
  'row3_seat_6',
  'row3_seat_7',
];

export const sceneFromRoomType = (roomType: RoomType | string): SceneId => {
  return roomType === 'study_space' ? 'study_space' : 'classroom';
};

export const getSeatIds = (scene: SceneId): string[] => {
  return scene === 'study_space' ? STUDY_SPACE_SEAT_IDS : CLASSROOM_SEAT_IDS;
};

export const isValidSeatId = (scene: SceneId, id: string): boolean => {
  return getSeatIds(scene).includes(id);
};
