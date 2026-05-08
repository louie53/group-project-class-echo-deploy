// Scene registry: each Classroom's roomType maps to one visual scene
// (background + seat layout). Both the bg image and the seat coordinates
// belong here so adding a new scene is one source of truth.
//
// Seat layouts will diverge per scene; for now study_space reuses the
// classroom's SEATS_RAW because real coordinates haven't been provided.
// The seat list will move into this registry alongside the bg once those
// coords land.
import classroomBg from '../assets/focus-room/focus_room_bg.png';
import studySpaceBg from '../assets/focus-room/study_space_bg.png';

export type SceneId = 'classroom' | 'study_space';

export interface RoomScene {
  bg: string;
}

export const ROOM_SCENES: Record<SceneId, RoomScene> = {
  classroom: { bg: classroomBg },
  study_space: { bg: studySpaceBg },
};

// Map a Classroom.roomType (string from API) to a scene id. Anything we
// don't recognise falls back to the lecture-hall classroom scene so old
// rooms keep their existing look.
export const sceneIdFromRoomType = (roomType: string | undefined | null): SceneId => {
  return roomType === 'study_space' ? 'study_space' : 'classroom';
};
