// Demo-only fake NPCs for a hardcoded set of rooms. Per the project's
// `mockup` convention (see docs/mockup-convention.md), this whole file is a
// temporary demo aid — delete the import in FocusRoomHost.tsx and this file
// to remove all NPCs cleanly.
//
// Activates only when the user enters a room whose `classroom.name` is in
// MOCKUP_NPC_ROOM_NAMES. The seat pool is taken from the active scene
// (classroom or study_space) so the same NPC list works in both layouts.
import type { SeatedCharacter } from '../components/DynamicDisplay';
import { CHARACTER_SPRITES } from './characterSprites';
import { ROOM_SCENES, type SceneId } from './roomScenes';

/** Match keys against `classroom.name` (e.g. building "105" + room "102"). */
export const MOCKUP_NPC_ROOM_NAMES: string[] = ['105-102', '105-101'];

interface NpcPersona {
  nickname: string;
  nationality: string;
  major: string;
  thoughts: string[];
}

// Generic English first names with varied flags / majors so the demo bubbles
// look populated. Nothing here is tied to the visual design of any specific
// character_N.png — keep it that way so artists can swap sprites without
// breaking persona-image alignment.
const NPC_PERSONAS: NpcPersona[] = [
  {
    nickname: 'Alex',
    nationality: '🇺🇸',
    major: 'Computer Science',
    thoughts: ['Reviewing lecture notes...', 'Algorithm assignment due Friday'],
  },
  {
    nickname: 'Mia',
    nationality: '🇬🇧',
    major: 'Mathematics',
    thoughts: ['Linear algebra practice', 'Eigenvalues are tricky'],
  },
  {
    nickname: 'Hiro',
    nationality: '🇯🇵',
    major: 'Mechanical Eng.',
    thoughts: ['Drafting the report', 'Need more coffee'],
  },
  {
    nickname: 'Lena',
    nationality: '🇩🇪',
    major: 'Physics',
    thoughts: ['Quantum mechanics readings', 'Tutorial prep for tomorrow'],
  },
  {
    nickname: 'Noah',
    nationality: '🇨🇦',
    major: 'Economics',
    thoughts: ['Game theory chapter', 'Macro essay outline'],
  },
  {
    nickname: 'Yara',
    nationality: '🇧🇷',
    major: 'Architecture',
    thoughts: ['Studio model sketches', 'Stuck on the layout'],
  },
  {
    nickname: 'Zoe',
    nationality: '🇦🇺',
    major: 'Biology',
    thoughts: ['Lab report polish', 'Cell division diagrams'],
  },
  {
    nickname: 'Omar',
    nationality: '🇪🇬',
    major: 'Statistics',
    thoughts: ['Regression homework', 'Why is R so picky'],
  },
  {
    nickname: 'Pierre',
    nationality: '🇫🇷',
    major: 'Philosophy',
    thoughts: ['Existentialism essay', 'Camus or Sartre?'],
  },
  {
    nickname: 'Priya',
    nationality: '🇮🇳',
    major: 'Chemistry',
    thoughts: ['Reaction mechanisms', 'Stoichiometry drills'],
  },
  {
    nickname: 'Jin',
    nationality: '🇰🇷',
    major: 'Music',
    thoughts: ['Composition revisions', 'Sight reading practice'],
  },
];

/**
 * Build NPC_PERSONAS.length NPCs at random empty seats in the given scene.
 * Caller should memoise (e.g. keyed on classroomId) so picks stay stable
 * through one session and only re-shuffle on a page refresh / room
 * re-entry.
 *
 * Excludes seats listed in `occupiedSeatIds` so a mock never lands on top
 * of a real member. NOTE: this is only a snapshot at compute time — real
 * members joining later are handled by the caller via a final dedupe pass
 * (real wins on conflict).
 */
export const buildMockupClassroomNpcs = (
  sceneId: SceneId,
  occupiedSeatIds: Set<string>
): SeatedCharacter[] => {
  const allSeats = ROOM_SCENES[sceneId].seats;
  const free = allSeats.filter((s) => !occupiedSeatIds.has(s.id));

  // Fisher–Yates shuffle of the free-seat list, then take the first N.
  const picks = [...free];
  for (let i = picks.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [picks[i], picks[j]] = [picks[j], picks[i]];
  }

  return picks.slice(0, NPC_PERSONAS.length).map((seat, i) => ({
    seatId: seat.id,
    sprite: CHARACTER_SPRITES[i],
    info: NPC_PERSONAS[i],
  }));
};
