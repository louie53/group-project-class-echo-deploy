// Mockup presence factory — synthesises in-memory Members so the campus
// always looks populated, even before any real users arrive. Per the
// project's mockup convention (docs/mockup-convention.md), this entire
// module is demo material and can be deleted in one shot when the real
// product reaches enough live users to stand on its own.
//
// State is kept in-process only; nothing is written to the DB. A
// synthetic userId / socketId pair lives on each mock Member, plus a
// `mockProfiles` map that lets /api/users/by-ids and the overview avatar
// resolution fall back to mock data when a userId is not in the User
// collection.
//
// Boot ordering: factory must run AFTER mongoose connects, because it
// queries Building / Classroom collections to decide where to drop
// mocks. See server/src/index.ts.
import { randomBytes } from 'crypto';

import Building from '../models/Building';
import Classroom from '../models/Classroom';
import { logger } from '../utils/logger';

import { buildRandomMockupPersona, CHARACTER_IDS } from './mockupPersonas';
import { addMockMember, type Member, removeAllMockMembers, setClassroomScene } from './roomState';
import { getSeatIds, sceneFromRoomType } from './seats';

// Mirrors the room-rendering view in userController.ts. Kept structurally
// identical so the tail end of /users/by-ids can drop a mock profile into
// its response without any per-field translation.
export interface MockupProfileView {
  _id: string;
  name: string;
  avatar: string;
  nationality: string;
  major: string;
  roomAvatarUrl: string;
}

// Heavily-populated demo classrooms. Match against `Classroom.name`
// (e.g. building "105" + room "102" → "105-102"). Values define how
// many mocks to drop into each. Anything not listed here gets the
// default light density (see DEFAULT_*_PER_BUILDING below).
const SPECIAL_DENSE_ROOMS: ReadonlyMap<string, number> = new Map([
  ['105-101', 11],
  ['105-102', 11],
]);

// For ordinary buildings: pick this many random classrooms and drop
// 2–3 mocks into each. Tuned so a 10-building campus ends up with
// roughly 20–30 mock members (plus the dense 105 rooms).
const DEFAULT_ROOMS_PER_BUILDING_MIN = 1;
const DEFAULT_ROOMS_PER_BUILDING_MAX = 2;
const DEFAULT_MEMBERS_PER_ROOM_MIN = 2;
const DEFAULT_MEMBERS_PER_ROOM_MAX = 3;

const ENV_FLAG = 'MOCKUP_PRESENCE_ENABLED';

let enabled = process.env[ENV_FLAG] !== 'false';
const mockProfiles = new Map<string, MockupProfileView>();

const synthId = (prefix: string): string => `${prefix}-${randomBytes(4).toString('hex')}`;

const randInt = (min: number, max: number): number =>
  min + Math.floor(Math.random() * (max - min + 1));

const shuffle = <T>(arr: T[]): T[] => {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

interface ClassroomLite {
  _id: string;
  name: string;
  roomType: string;
  buildingId: string;
}

const fetchClassroomGraph = async (): Promise<Map<string, ClassroomLite[]>> => {
  const buildings = await Building.find({ isActive: true }).select('_id').lean();
  const buildingIds = buildings.map((b) => b._id.toString());
  const classrooms = await Classroom.find({
    building: { $in: buildingIds },
    isAvailable: true,
  })
    .select('_id name roomType building')
    .lean();

  const byBuilding = new Map<string, ClassroomLite[]>();
  for (const c of classrooms) {
    const buildingId = c.building.toString();
    const list = byBuilding.get(buildingId) ?? [];
    list.push({
      _id: c._id.toString(),
      name: c.name,
      roomType: c.roomType,
      buildingId,
    });
    byBuilding.set(buildingId, list);
  }
  return byBuilding;
};

const seatMock = (classroom: ClassroomLite, seatId: string, roomAvatarUrl: string): void => {
  const persona = buildRandomMockupPersona({ roomAvatarUrl });
  const userId = synthId('mockup');
  const socketId = synthId('mockup-sock');

  mockProfiles.set(userId, {
    _id: userId,
    name: persona.name,
    avatar: '',
    nationality: persona.nationality,
    major: persona.major,
    roomAvatarUrl: persona.roomAvatarUrl,
  });

  const member: Member = {
    userId,
    socketId,
    seatId,
    isMock: true,
    status: {
      goal: persona.goal,
      thoughts: persona.thoughts,
      lastThoughtAt: persona.lastThoughtAt,
    },
  };
  addMockMember(classroom._id, member);
};

const populateClassroom = (classroom: ClassroomLite, count: number): number => {
  const scene = sceneFromRoomType(classroom.roomType);
  // Cache the scene the same way room:join does, so real users joining
  // afterwards don't need an extra DB roundtrip.
  setClassroomScene(classroom._id, scene);

  const allSeats = getSeatIds(scene);
  const seatPicks = shuffle(allSeats).slice(0, Math.min(count, allSeats.length));

  // Per-room sprite pool: shuffle the full sprite list and assign one
  // per occupant in order. Guarantees no two mocks in the same room
  // share a sprite as long as count ≤ CHARACTER_IDS.length. If a room
  // ever needs more mocks than there are sprites, we re-shuffle and
  // continue — duplicates are spaced out instead of clustered.
  const spritePool: string[] = [];
  const spriteFor = (idx: number): string => {
    while (idx >= spritePool.length) {
      spritePool.push(...shuffle([...CHARACTER_IDS]));
    }
    return spritePool[idx];
  };

  for (let i = 0; i < seatPicks.length; i++) {
    seatMock(classroom, seatPicks[i], spriteFor(i));
  }
  return seatPicks.length;
};

const runFactory = async (): Promise<{ mockCount: number; classrooms: number }> => {
  const byBuilding = await fetchClassroomGraph();
  let mockCount = 0;
  let touchedClassrooms = 0;

  // First pass: special dense rooms, regardless of which building they
  // happen to live in (matched by classroom.name).
  const allClassrooms = Array.from(byBuilding.values()).flat();
  const handledIds = new Set<string>();
  for (const c of allClassrooms) {
    const dense = SPECIAL_DENSE_ROOMS.get(c.name);
    if (dense != null) {
      const seated = populateClassroom(c, dense);
      mockCount += seated;
      touchedClassrooms++;
      handledIds.add(c._id);
    }
  }

  // Second pass: every other building gets a sparse sprinkle.
  for (const [, classrooms] of byBuilding) {
    const eligible = classrooms.filter((c) => !handledIds.has(c._id));
    if (eligible.length === 0) continue;
    const roomsToFill = Math.min(
      eligible.length,
      randInt(DEFAULT_ROOMS_PER_BUILDING_MIN, DEFAULT_ROOMS_PER_BUILDING_MAX)
    );
    const chosen = shuffle(eligible).slice(0, roomsToFill);
    for (const c of chosen) {
      const seated = populateClassroom(
        c,
        randInt(DEFAULT_MEMBERS_PER_ROOM_MIN, DEFAULT_MEMBERS_PER_ROOM_MAX)
      );
      mockCount += seated;
      touchedClassrooms++;
    }
  }

  return { mockCount, classrooms: touchedClassrooms };
};

export const initialize = async (): Promise<void> => {
  if (!enabled) {
    logger.info('mockupPresence -> initialize', `Disabled via ${ENV_FLAG}=false; skipping.`);
    return;
  }
  try {
    const { mockCount, classrooms } = await runFactory();
    logger.info(
      'mockupPresence -> initialize',
      `Seeded ${mockCount} mock members across ${classrooms} classrooms.`
    );
  } catch (error) {
    // A failed seed shouldn't take the server down — the campus just
    // looks empty until a real user joins, which is the pre-factory
    // baseline anyway.
    logger.error('mockupPresence -> initialize', 'Factory run failed', error);
  }
};

export const isEnabled = (): boolean => enabled;

export const getMockCount = (): number => mockProfiles.size;

export const getMockProfile = (userId: string): MockupProfileView | undefined =>
  mockProfiles.get(userId);

const clearAll = (): number => {
  const removed = removeAllMockMembers();
  mockProfiles.clear();
  return removed;
};

/**
 * Toggle the factory on/off at runtime. Off ⇒ strip every mock from
 * classroomStates immediately and clear the profile map. On ⇒ run the
 * factory fresh, generating a brand-new randomised batch.
 */
export const setEnabled = async (
  next: boolean
): Promise<{ enabled: boolean; mockCount: number; classrooms: number }> => {
  if (next === enabled) {
    return { enabled, mockCount: mockProfiles.size, classrooms: 0 };
  }
  enabled = next;
  if (!enabled) {
    const removed = clearAll();
    logger.info('mockupPresence -> setEnabled', `Disabled; removed ${removed} mock members.`);
    return { enabled, mockCount: 0, classrooms: 0 };
  }
  const result = await runFactory();
  logger.info(
    'mockupPresence -> setEnabled',
    `Enabled; seeded ${result.mockCount} mock members across ${result.classrooms} classrooms.`
  );
  return { enabled, ...result };
};

/**
 * Wipe the current mock cohort and roll a brand-new one. Only meaningful
 * while enabled; calling while disabled is a no-op.
 */
export const regenerate = async (): Promise<{
  enabled: boolean;
  mockCount: number;
  classrooms: number;
}> => {
  if (!enabled) {
    return { enabled, mockCount: 0, classrooms: 0 };
  }
  clearAll();
  const result = await runFactory();
  logger.info(
    'mockupPresence -> regenerate',
    `Re-seeded ${result.mockCount} mock members across ${result.classrooms} classrooms.`
  );
  return { enabled, ...result };
};
