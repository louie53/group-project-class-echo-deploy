import type { Namespace, Socket } from 'socket.io';

import Classroom from '../models/Classroom';
import FocusHistory from '../models/FocusHistory';
import { logger } from '../utils/logger';
import {
  addMember,
  clearUserSocketIfMatches,
  EMPTY_MEMBER_STATUS,
  getClassroomScene,
  getMembers,
  getUserSocket,
  isSeatFree,
  type Member,
  type MemberStatus,
  pickRandomFreeSeat,
  removeMember,
  removeSocketFromAllClassrooms,
  setClassroomScene,
  updateMemberSeat,
  updateMemberStatus,
  findCurrentClassroom,
  classroomBroadcastName,
} from './roomState';
import { isValidSeatId, sceneFromRoomType } from './seats';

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
    async (payload: { classroomId?: string; preferredSeatId?: string } | undefined) => {
      const classroomId = payload?.classroomId;
      if (!classroomId || typeof classroomId !== 'string') {
        socket.emit('room:error', { code: 'invalid_classroom', message: 'classroomId required' });
        return;
      }

      // Determine the scene from the classroom's roomType. Cache it on
      // first lookup since roomType is immutable at runtime; subsequent
      // room:seat events read the cache instead of hitting the DB.
      let scene = getClassroomScene(classroomId);
      if (!scene) {
        try {
          const doc = await Classroom.findById(classroomId).lean();
          if (!doc) {
            socket.emit('room:error', {
              code: 'invalid_classroom',
              message: 'Classroom not found',
            });
            return;
          }
          scene = sceneFromRoomType(doc.roomType);
          setClassroomScene(classroomId, scene);
        } catch (error) {
          logger.error(
            'focusRoomSocket -> room:join',
            `Failed to load classroom ${classroomId}`,
            error
          );
          socket.emit('room:error', {
            code: 'invalid_classroom',
            message: 'Could not load classroom',
          });
          return;
        }
      }

      // Leave any previous classroom first (single-classroom rule)
      leaveCurrentClassroom(namespace, socket);

      // Seat-stickiness: if the client passed a preferredSeatId (the seat they
      // last sat in this session) and it is still free, give it back. Falls
      // back silently to a random free seat otherwise. Seat IDs are
      // scene-specific, so cross-scene preferred IDs are silently ignored.
      const preferred = payload?.preferredSeatId;
      const preferredOk =
        typeof preferred === 'string' &&
        isValidSeatId(scene, preferred) &&
        isSeatFree(classroomId, preferred);
      const seatId: string | null = preferredOk
        ? preferred
        : pickRandomFreeSeat(classroomId, scene);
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
        `User ${userId} joined classroom ${classroomId} (scene=${scene}) at seat ${seatId}`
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
    // Scene was cached when the user joined this classroom; if it's
    // missing here something is badly out of order (e.g. socket.rooms
    // says we're in a room we never joined through room:join).
    const scene = getClassroomScene(classroomId);
    if (!scene) {
      socket.emit('room:error', { code: 'not_in_room', message: 'Classroom scene unknown' });
      return;
    }
    if (!seatId || !isValidSeatId(scene, seatId)) {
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

    // Close any in-progress focus_history records for this user. The
    // happy paths (Reset / Leave / Mode switch / Timer-zero / FocusTimer
    // unmount) already close their own record via the HTTP API; this
    // catches the failure paths (tab close, network drop, OS sleep,
    // crash) where that API call never reached us. socket.io's heartbeat
    // (~25s ping + 20s timeout) means brief WiFi blips don't get here —
    // by the time disconnect fires, the user is genuinely gone for tens
    // of seconds and counting them as "still focusing" would be wrong.
    //
    // Atomic conditional update via the partial filter `endedAt: null`
    // keeps this idempotent with the client-side close — whichever
    // arrives first wins, the other becomes a no-op.
    void closeInProgressForUser(userId);
  });
};

const closeInProgressForUser = async (userId: string): Promise<void> => {
  try {
    const now = new Date();
    const result = await FocusHistory.updateMany(
      // Filter on status (the canonical "is this record open" marker)
      // rather than endedAt to keep parallel with the rest of the codebase.
      { userId, status: 'in_progress' },
      [
        {
          $set: {
            endedAt: now,
            actualDurationSec: {
              $floor: {
                $divide: [{ $subtract: [now, '$startedAt'] }, 1000],
              },
            },
            // disconnect = the server lost contact with the client; we
            // cannot tell whether the user closed the tab, lost network,
            // or crashed. The dedicated 'disconnected' state lets the
            // consumer side measure how often this happens.
            status: 'disconnected',
          },
        },
      ],
      // Mongoose 9 requires explicit opt-in to pass an aggregation pipeline
      // as the update arg (was implicit by array-shape detection in v8).
      { updatePipeline: true }
    );
    if (result.modifiedCount > 0) {
      logger.info(
        'focusRoomSocket -> disconnect',
        `Closed ${result.modifiedCount} in-progress focus_history record(s) for user ${userId}`
      );
    }
  } catch (error) {
    logger.error(
      'focusRoomSocket -> disconnect',
      `Failed to close in-progress focus_history for user ${userId}`,
      error
    );
  }
};
