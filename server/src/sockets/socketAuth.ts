import type { Namespace, Socket } from 'socket.io';

import User from '../models/User';
import { logger } from '../utils/logger';
import { verifyJwt } from '../utils/jwt';
import { getUserSocket, removeSocketFromAllClassrooms, setUserSocket } from './roomState';

export const FOCUS_ROOM_NAMESPACE = '/focus-room';

const classroomBroadcastName = (classroomId: string): string => `classroom:${classroomId}`;

/**
 * Verify the JWT in the handshake auth field and attach the user to socket.data.
 */
export const jwtAuthMiddleware = (socket: Socket, next: (err?: Error) => void): void => {
  void (async () => {
    try {
      const token = (socket.handshake.auth as { token?: string } | undefined)?.token;
      if (!token) {
        return next(new Error('Authentication token is required'));
      }

      const payload = verifyJwt(token);
      const user = await User.findById(payload.sub);
      if (!user) {
        return next(new Error('Authenticated user no longer exists'));
      }

      socket.data.user = user;
      next();
    } catch (error) {
      logger.error('socketAuth -> jwtAuthMiddleware', 'Token verification failed', error);
      next(new Error('Invalid or expired token'));
    }
  })();
};

/**
 * Enforce one socket per user. If the same user connects again, kick the
 * existing socket. Must run AFTER jwtAuthMiddleware.
 */
export const singleConnectionMiddleware = (namespace: Namespace) => {
  return (socket: Socket, next: (err?: Error) => void): void => {
    const userId = (socket.data.user._id as { toString: () => string }).toString();
    const oldSocketId = getUserSocket(userId);

    if (oldSocketId && oldSocketId !== socket.id) {
      const oldSocket = namespace.sockets.get(oldSocketId);
      if (oldSocket) {
        // Eagerly clean up classroom state so the new socket can pick up freed seats
        const removed = removeSocketFromAllClassrooms(oldSocket.id);
        for (const { classroomId, member } of removed) {
          namespace
            .to(classroomBroadcastName(classroomId))
            .emit('room:member-left', { userId: member.userId });
        }
        oldSocket.emit('connection:replaced', { reason: 'signed_in_elsewhere' });
        oldSocket.disconnect(true);
      }
    }

    setUserSocket(userId, socket.id);
    next();
  };
};
