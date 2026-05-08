// Scene registry: each Classroom's roomType maps to one visual scene
// (background + seat layout). Both the bg image and the seat coordinates
// belong here so adding a new scene is one source of truth.
//
// Seat coordinates are in pixel space referenced to the canonical
// 2816x1536 background canvas. DynamicDisplay converts to percentages
// at runtime so the scene can be rendered at any container size.
import classroomBg from '../assets/focus-room/focus_room_bg.png';
import studySpaceBg from '../assets/focus-room/study_space_bg.png';

export type SceneId = 'classroom' | 'study_space';

/** Seat hit-zone in pixel coords on the 2816x1536 background canvas. */
export interface SceneSeat {
  id: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface RoomScene {
  bg: string;
  seats: SceneSeat[];
  /**
   * Per-scene vertical offset added to every character sprite
   * (% of bg image height). Lets each scene compensate for chair art
   * differences — e.g. study_space chairs are smaller and the
   * characters need a global lift to sit on them naturally. Added on
   * top of each CharacterSprite's own offsetY. Defaults to 0.
   */
  characterOffsetY?: number;
  /**
   * Per-scene multiplier on the speech-bubble base size (and the
   * "Sit here" tooltip). Lets roomier scenes use bigger bubbles for
   * legibility — e.g. study_space has fewer seats with more space
   * between them, so a larger bubble doesn't overlap neighbors.
   * Multiplied on top of the base `overlayWidth / BUBBLE_DESIGN_BASE`
   * scale. Defaults to 1 (no change).
   */
  bubbleScale?: number;
}

const CLASSROOM_SEATS: SceneSeat[] = [
  { id: 'seat-row1-01', x: 212, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-02', x: 356, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-03', x: 500, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-04', x: 644, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-05', x: 788, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-06', x: 932, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-07', x: 1076, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-08', x: 1220, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-09', x: 1364, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-10', x: 1508, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-11', x: 1652, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-12', x: 1796, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-13', x: 1940, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-14', x: 2084, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-15', x: 2226, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-16', x: 2370, y: 396, width: 90, height: 80 },
  { id: 'seat-row1-17', x: 2513, y: 396, width: 90, height: 80 },
  // Row 2
  { id: 'seat-row2-01', x: 212, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-02', x: 356, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-03', x: 500, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-04', x: 644, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-05', x: 788, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-06', x: 932, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-07', x: 1076, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-08', x: 1220, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-09', x: 1364, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-10', x: 1508, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-11', x: 1652, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-12', x: 1796, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-13', x: 1940, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-14', x: 2084, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-15', x: 2228, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-16', x: 2372, y: 605, width: 90, height: 80 },
  { id: 'seat-row2-17', x: 2513, y: 605, width: 90, height: 80 },
  // Row 3
  { id: 'seat-row3-01', x: 212, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-02', x: 356, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-03', x: 500, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-04', x: 644, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-05', x: 788, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-06', x: 932, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-07', x: 1076, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-08', x: 1220, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-09', x: 1364, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-10', x: 1508, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-11', x: 1652, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-12', x: 1796, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-13', x: 1940, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-14', x: 2084, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-15', x: 2228, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-16', x: 2372, y: 814, width: 90, height: 80 },
  { id: 'seat-row3-17', x: 2516, y: 814, width: 90, height: 80 },
  // Row 4
  { id: 'seat-row4-01', x: 212, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-02', x: 356, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-03', x: 500, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-04', x: 644, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-05', x: 788, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-06', x: 932, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-07', x: 1076, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-08', x: 1220, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-09', x: 1364, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-10', x: 1508, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-11', x: 1652, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-12', x: 1796, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-13', x: 1940, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-14', x: 2084, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-15', x: 2228, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-16', x: 2372, y: 1023, width: 90, height: 80 },
  { id: 'seat-row4-17', x: 2516, y: 1023, width: 90, height: 80 },
];

// Study space: rows 1, 2, 3.
const STUDY_SPACE_SEATS: SceneSeat[] = [
  // Row 1
  { id: 'row1_seat_1', x: 278, y: 307, width: 69, height: 53 },
  { id: 'row1_seat_2', x: 434, y: 307, width: 69, height: 53 },
  { id: 'row1_seat_3', x: 593, y: 307, width: 69, height: 53 },
  { id: 'row1_seat_4', x: 1356, y: 307, width: 69, height: 53 },
  { id: 'row1_seat_5', x: 1505, y: 307, width: 69, height: 53 },
  { id: 'row1_seat_6', x: 1647, y: 307, width: 69, height: 53 },
  // Row 2
  { id: 'row2_seat_1', x: 858, y: 666, width: 69, height: 53 },
  { id: 'row2_seat_2', x: 1016, y: 666, width: 69, height: 53 },
  { id: 'row2_seat_3', x: 1920, y: 666, width: 69, height: 53 },
  { id: 'row2_seat_4', x: 2061, y: 666, width: 69, height: 53 },
  // Row 3
  { id: 'row3_seat_1', x: 279, y: 1092, width: 69, height: 53 },
  { id: 'row3_seat_2', x: 421, y: 1092, width: 69, height: 53 },
  { id: 'row3_seat_3', x: 563, y: 1092, width: 69, height: 53 },
  { id: 'row3_seat_4', x: 705, y: 1092, width: 69, height: 53 },
  { id: 'row3_seat_5', x: 1362, y: 1092, width: 69, height: 53 },
  { id: 'row3_seat_6', x: 1536, y: 1092, width: 69, height: 53 },
  { id: 'row3_seat_7', x: 1680, y: 1092, width: 69, height: 53 },
];

export const ROOM_SCENES: Record<SceneId, RoomScene> = {
  classroom: {
    bg: classroomBg,
    seats: CLASSROOM_SEATS,
    characterOffsetY: 0,
    bubbleScale: 1,
  },
  // Tune characterOffsetY / bubbleScale here for the study_space scene.
  study_space: {
    bg: studySpaceBg,
    seats: STUDY_SPACE_SEATS,
    characterOffsetY: -1,
    bubbleScale: 1.4,
  },
};

// Map a Classroom.roomType (string from API) to a scene id. Anything we
// don't recognise falls back to the lecture-hall classroom scene so old
// rooms keep their existing look.
export const sceneIdFromRoomType = (roomType: string | undefined | null): SceneId => {
  return roomType === 'study_space' ? 'study_space' : 'classroom';
};
