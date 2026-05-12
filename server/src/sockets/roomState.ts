import { Socket } from 'socket.io';
import { getSeatIds, type SceneId } from './seats';

/** Dynamic per-session state (cleared on reconnect, owned by FocusTimer flow). */
export interface MemberStatus {
  goal: string;
  thoughts: string[];
  /** Server-side timestamp of the most recent thought addition. Used by the
   * Campus overview endpoint to sort members by recency. Null until the
   * member adds their first thought. */
  lastThoughtAt: number | null;
}

export const EMPTY_MEMBER_STATUS: MemberStatus = {
  goal: '',
  thoughts: [],
  lastThoughtAt: null,
};

// Members hold no profile snapshot — clients fetch the latest profile via
// GET /users/by-ids whenever members change or a user:profile-updated event
// arrives. The DB stays the single source of truth for profile data.
export interface Member {
  userId: string;
  socketId: string;
  seatId: string;
  status: MemberStatus;
  /** Set on Members synthesised by the mockupPresence factory. Defensive
   * marker so future cleanup logic can distinguish synthetic occupants
   * (no real socket, never disconnect on their own) from real users. */
  isMock?: boolean;
}

/** classroomId → (socketId → Member). Single-process in-memory state. */
const classroomStates = new Map<string, Map<string, Member>>();

/**
 * classroomId → SceneId. Populated on first room:join (from a DB lookup
 * of Classroom.roomType). Reused on subsequent room:seat events so seat
 * validation knows which scene's seat ID set to check against.
 * Roomtype is immutable at runtime, so this never needs invalidation.
 */
const classroomScenes = new Map<string, SceneId>();

/** Identity of an active focus-room session for one user. tabId is generated
 *  client-side per browser tab and lets us distinguish "refresh same tab"
 *  (same tabId — take over) from "open in another tab/device" (different
 *  tabId — reject the new attempt). */
export interface UserSession {
  socketId: string;
  tabId: string;
}

/** userId → UserSession. One active focus-room session per user. */
const userSockets = new Map<string, UserSession>();

const getOrCreate = (classroomId: string): Map<string, Member> => {
  let state = classroomStates.get(classroomId);
  if (!state) {
    state = new Map();
    classroomStates.set(classroomId, state);
  }
  return state;
};

export const pickRandomFreeSeat = (classroomId: string, scene: SceneId): string | null => {
  const state = getOrCreate(classroomId);
  const occupied = new Set(Array.from(state.values()).map((m) => m.seatId));
  const free = getSeatIds(scene).filter((id) => !occupied.has(id));
  if (free.length === 0) return null;
  return free[Math.floor(Math.random() * free.length)];
};

export const setClassroomScene = (classroomId: string, scene: SceneId): void => {
  classroomScenes.set(classroomId, scene);
};

export const getClassroomScene = (classroomId: string): SceneId | undefined => {
  return classroomScenes.get(classroomId);
};

export const isSeatFree = (classroomId: string, seatId: string): boolean => {
  const state = classroomStates.get(classroomId);
  if (!state) return true;
  return !Array.from(state.values()).some((m) => m.seatId === seatId);
};

export const addMember = (classroomId: string, member: Member): void => {
  getOrCreate(classroomId).set(member.socketId, member);
};

/**
 * Mockup-factory entry point. Functionally identical to addMember but named
 * to make synthesis sites obvious in the call graph; the caller must mark
 * the Member with `isMock: true`.
 */
export const addMockMember = (classroomId: string, member: Member): void => {
  getOrCreate(classroomId).set(member.socketId, member);
};

/** Drop every Member with `isMock: true` from every classroom. Returns the
 *  number of mock members removed. Used by the toggle-off / regenerate
 *  flows. */
export const removeAllMockMembers = (): number => {
  let removed = 0;
  for (const [classroomId, state] of classroomStates) {
    for (const [socketId, member] of state) {
      if (member.isMock) {
        state.delete(socketId);
        removed++;
      }
    }
    if (state.size === 0) classroomStates.delete(classroomId);
  }
  return removed;
};

export const updateMemberSeat = (
  classroomId: string,
  socketId: string,
  seatId: string
): Member | null => {
  const state = classroomStates.get(classroomId);
  const member = state?.get(socketId);
  if (!member) return null;
  member.seatId = seatId;
  return member;
};

export const updateMemberStatus = (
  classroomId: string,
  socketId: string,
  next: { goal: string; thoughts: string[] }
): Member | null => {
  const state = classroomStates.get(classroomId);
  const member = state?.get(socketId);
  if (!member) return null;
  // Bump lastThoughtAt only when a new thought is added (length grows).
  // Re-saving the same goal or shrinking the list shouldn't refresh recency.
  const prev = member.status;
  const lastThoughtAt =
    next.thoughts.length > prev.thoughts.length ? Date.now() : prev.lastThoughtAt;
  member.status = { goal: next.goal, thoughts: next.thoughts, lastThoughtAt };
  return member;
};

export const removeMember = (classroomId: string, socketId: string): Member | null => {
  const state = classroomStates.get(classroomId);
  if (!state) return null;
  const member = state.get(socketId) ?? null;
  if (member) state.delete(socketId);
  if (state.size === 0) classroomStates.delete(classroomId);
  return member;
};

export const getMembers = (classroomId: string): Member[] => {
  const state = classroomStates.get(classroomId);
  if (!state) return [];
  return Array.from(state.values());
};

/**
 * Snapshot every classroom that currently has at least one member, keyed by
 * classroomId. Used by the Campus overview endpoint to aggregate live
 * presence across the whole campus in one pass.
 */
export const getAllClassroomMembers = (): Map<string, Member[]> => {
  const out = new Map<string, Member[]>();
  for (const [classroomId, state] of classroomStates) {
    if (state.size === 0) continue;
    out.set(classroomId, Array.from(state.values()));
  }
  return out;
};

/** Find every classroom this socket has joined and remove it; return entries. */
export const removeSocketFromAllClassrooms = (
  socketId: string
): Array<{ classroomId: string; member: Member }> => {
  const removed: Array<{ classroomId: string; member: Member }> = [];
  for (const [classroomId, state] of classroomStates) {
    const member = state.get(socketId);
    if (member) {
      state.delete(socketId);
      removed.push({ classroomId, member });
      if (state.size === 0) classroomStates.delete(classroomId);
    }
  }
  return removed;
};

export const getUserSession = (userId: string): UserSession | undefined => userSockets.get(userId);

export const setUserSession = (userId: string, session: UserSession): void => {
  userSockets.set(userId, session);
};

export const clearUserSessionIfMatches = (userId: string, socketId: string): void => {
  const existing = userSockets.get(userId);
  if (existing && existing.socketId === socketId) {
    userSockets.delete(userId);
  }
};

// Moved from focusRoomSocket.ts to centralize room-related logic for reuse (e.g. chatSocket)
export const findCurrentClassroom = (socket: Socket): string | null => {
  for (const room of socket.rooms) {
    if (room.startsWith('classroom:')) {
      return room.slice('classroom:'.length);
    }
  }
  return null;
};

// Moved from focusRoomSocket.ts to keep room naming logic in a shared place
export const classroomBroadcastName = (classroomId: string): string => `classroom:${classroomId}`;
