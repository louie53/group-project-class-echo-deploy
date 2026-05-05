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
  type MemberStatus,
  pickRandomFreeSeat,
  removeMember,
  removeSocketFromAllClassrooms,
  updateMemberSeat,
  updateMemberStatus,
  findCurrentClassroom,
  classroomBroadcastName,
} from './roomState';
import { isValidSeatId } from './seats';

// const classroomBroadcastName = (classroomId: string): string => `classroom:${classroomId}`;

// Profile snapshots used to live on Member here (extractProfile copied display
// fields from socket.data.user at join time). That made profile edits invisible
// to the room until the user reconnected. The room now stores no profile data;
// clients fetch it on demand from GET /users/by-ids and refresh on the
// user:profile-updated socket event broadcast by the profile update controller.

// const findCurrentClassroom = (socket: Socket): string | null => {
//   for (const room of socket.rooms) {
//     if (room.startsWith('classroom:')) {
//       return room.slice('classroom:'.length);
//     }
//   }
//   return null;
// };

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

// Receives the connected socket from index.ts.
// Connection handling lives in index.ts so this namespace has a single entry point.
export const registerFocusRoomHandlers = (socket: Socket, namespace: Namespace): void => {
  const userId = (socket.data.user._id as { toString: () => string }).toString();
  socket.on(
    'room:join',
    (payload: { classroomId?: string; preferredSeatId?: string } | undefined) => {
      const classroomId = payload?.classroomId;
      if (!classroomId || typeof classroomId !== 'string') {
        socket.emit('room:error', { code: 'invalid_classroom', message: 'classroomId required' });
        return;
      }

      // Leave any previous classroom first (single-classroom rule)
      leaveCurrentClassroom(namespace, socket);

      // Seat-stickiness: if the client passed a preferredSeatId (the seat they
      // last sat in this session) and it is still free, give it back. Falls
      // back silently to a random free seat otherwise.
      const preferred = payload?.preferredSeatId;
      const preferredOk =
        typeof preferred === 'string' &&
        isValidSeatId(preferred) &&
        isSeatFree(classroomId, preferred);
      const seatId: string | null = preferredOk ? preferred : pickRandomFreeSeat(classroomId);
      if (!seatId) {
        socket.emit('room:error', { code: 'classroom_full', message: 'No free seats' });
        return;
      }

      const member: Member = {
        userId,
        socketId: socket.id,
        seatId,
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
    }
  );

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
};
