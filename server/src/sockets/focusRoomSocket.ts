import type { Namespace, Socket } from 'socket.io';

import { logger } from '../utils/logger';
import {
  addMember,
  clearUserSocketIfMatches,
  EMPTY_MEMBER_STATUS,
  getMembers,
  getUserSocket,
  isSeatFree,
  type Member,
  type MemberProfile,
  type MemberStatus,
  pickRandomFreeSeat,
  removeMember,
  removeSocketFromAllClassrooms,
  updateMemberSeat,
  updateMemberStatus,
} from './roomState';
import { isValidSeatId } from './seats';

const classroomBroadcastName = (classroomId: string): string => `classroom:${classroomId}`;

// Default classroom character. Must match client/src/constants/characterSprites.ts
// DEFAULT_CHARACTER_ID. Used as a fallback for legacy user docs that were
// created before the roomAvatarUrl field existed.
const DEFAULT_ROOM_AVATAR_ID = 'character_1';

const extractProfile = (user: Socket['data']['user']): MemberProfile => ({
  // `||` (not `??`) so an empty string in DB also falls back to the default.
  name: user.name || 'Anonymous',
  avatar: user.avatar ?? '',
  nationality: user.nationality ?? '',
  major: user.major ?? '',
  roomAvatarUrl: user.roomAvatarUrl || DEFAULT_ROOM_AVATAR_ID,
});

const findCurrentClassroom = (socket: Socket): string | null => {
  for (const room of socket.rooms) {
    if (room.startsWith('classroom:')) {
      return room.slice('classroom:'.length);
    }
  }
  return null;
};

const leaveCurrentClassroom = (namespace: Namespace, socket: Socket): void => {
  const current = findCurrentClassroom(socket);
  if (!current) return;

  const member = removeMember(current, socket.id);
  socket.leave(classroomBroadcastName(current));

  if (member) {
    namespace
      .to(classroomBroadcastName(current))
      .emit('room:member-left', { userId: member.userId });
  }
};

export const registerFocusRoomHandlers = (namespace: Namespace): void => {
  namespace.on('connection', (socket: Socket) => {
    const userId = (socket.data.user._id as { toString: () => string }).toString();
    logger.info('focusRoomSocket -> connection', `User connected: ${userId} (${socket.id})`);

    socket.on('room:join', (payload: { classroomId?: string } | undefined) => {
      const classroomId = payload?.classroomId;
      if (!classroomId || typeof classroomId !== 'string') {
        socket.emit('room:error', { code: 'invalid_classroom', message: 'classroomId required' });
        return;
      }

      // Leave any previous classroom first (single-classroom rule)
      leaveCurrentClassroom(namespace, socket);

      const seatId = pickRandomFreeSeat(classroomId);
      if (!seatId) {
        socket.emit('room:error', { code: 'classroom_full', message: 'No free seats' });
        return;
      }

      const member: Member = {
        userId,
        socketId: socket.id,
        seatId,
        profile: extractProfile(socket.data.user),
        status: { ...EMPTY_MEMBER_STATUS },
      };

      addMember(classroomId, member);
      socket.join(classroomBroadcastName(classroomId));

      // Replay full state to the new joiner
      socket.emit('room:state', {
        classroomId,
        members: getMembers(classroomId),
      });

      // Notify others
      socket.to(classroomBroadcastName(classroomId)).emit('room:member-joined', { member });

      logger.info(
        'focusRoomSocket -> room:join',
        `User ${userId} joined classroom ${classroomId} at seat ${seatId}`
      );
    });

    socket.on('room:status', (payload: { goal?: unknown; thoughts?: unknown } | undefined) => {
      const classroomId = findCurrentClassroom(socket);
      if (!classroomId) {
        socket.emit('room:error', {
          code: 'not_in_room',
          message: 'You are not in a classroom',
        });
        return;
      }

      const goalRaw = typeof payload?.goal === 'string' ? payload.goal : '';
      const thoughtsRaw = Array.isArray(payload?.thoughts) ? payload.thoughts : [];
      const status: MemberStatus = {
        goal: goalRaw.slice(0, 200).trim(),
        thoughts: thoughtsRaw
          .filter((t): t is string => typeof t === 'string')
          .map((t) => t.slice(0, 200).trim())
          .filter((t) => t.length > 0)
          .slice(0, 10),
      };

      const updated = updateMemberStatus(classroomId, socket.id, status);
      if (!updated) {
        socket.emit('room:error', { code: 'unknown_member', message: 'Member state missing' });
        return;
      }

      namespace
        .to(classroomBroadcastName(classroomId))
        .emit('room:member-status', { userId: updated.userId, status: updated.status });
    });

    socket.on('room:seat', (payload: { seatId?: string } | undefined) => {
      const seatId = payload?.seatId;
      const classroomId = findCurrentClassroom(socket);

      if (!classroomId) {
        socket.emit('room:error', { code: 'not_in_room', message: 'You are not in a classroom' });
        return;
      }
      if (!seatId || !isValidSeatId(seatId)) {
        socket.emit('room:error', { code: 'invalid_seat', message: 'Unknown seat id' });
        return;
      }
      if (!isSeatFree(classroomId, seatId)) {
        socket.emit('room:error', { code: 'seat_taken', message: 'Seat already occupied' });
        return;
      }

      const updated = updateMemberSeat(classroomId, socket.id, seatId);
      if (!updated) {
        socket.emit('room:error', { code: 'unknown_member', message: 'Member state missing' });
        return;
      }

      // Broadcast to everyone in the classroom (including sender, so all clients
      // converge on server-authoritative state)
      namespace
        .to(classroomBroadcastName(classroomId))
        .emit('room:member-seated', { userId: updated.userId, seatId });
    });

    socket.on('disconnect', (reason) => {
      logger.info(
        'focusRoomSocket -> disconnect',
        `User ${userId} (${socket.id}) disconnected: ${reason}`
      );

      const removed = removeSocketFromAllClassrooms(socket.id);
      for (const { classroomId, member } of removed) {
        namespace
          .to(classroomBroadcastName(classroomId))
          .emit('room:member-left', { userId: member.userId });
      }

      // Only clear userSockets if it still points to this socket. If a newer
      // socket replaced us, do not wipe the new entry.
      if (getUserSocket(userId) === socket.id) {
        clearUserSocketIfMatches(userId, socket.id);
      }
    });
  });
};
