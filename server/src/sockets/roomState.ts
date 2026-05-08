import { Socket } from 'socket.io';
import { getSeatIds, type SceneId } from './seats';

/** Dynamic per-session state (cleared on reconnect, owned by FocusTimer flow). */
export interface MemberStatus {
  goal: string;
  thoughts: string[];
}

export const EMPTY_MEMBER_STATUS: MemberStatus = { goal: '', thoughts: [] };

// Members hold no profile snapshot — clients fetch the latest profile via
// GET /users/by-ids whenever members change or a user:profile-updated event
// arrives. The DB stays the single source of truth for profile data.
export interface Member {
  userId: string;
  socketId: string;
  seatId: string;
  status: MemberStatus;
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

/** userId → socketId. Used to enforce one socket per user. */
const userSockets = new Map<string, string>();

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
  status: MemberStatus
): Member | null => {
  const state = classroomStates.get(classroomId);
  const member = state?.get(socketId);
  if (!member) return null;
  member.status = status;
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

export const getUserSocket = (userId: string): string | undefined => userSockets.get(userId);

export const setUserSocket = (userId: string, socketId: string): void => {
  userSockets.set(userId, socketId);
};

export const clearUserSocketIfMatches = (userId: string, socketId: string): void => {
  if (userSockets.get(userId) === socketId) {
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
