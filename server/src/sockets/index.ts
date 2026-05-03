import type { Server as HttpServer } from 'http';
import { Server as SocketIOServer, type Socket } from 'socket.io';

import { logger } from '../utils/logger';
import { registerFocusRoomHandlers } from './focusRoomSocket';
import { FOCUS_ROOM_NAMESPACE, jwtAuthMiddleware, singleConnectionMiddleware } from './socketAuth';
import { registerChatHandlers } from './chatSocket';

export const initSocketIO = (httpServer: HttpServer): SocketIOServer => {
  const io = new SocketIOServer(httpServer, {
    cors: {
      // Reuse same permissive CORS as Express for local dev. Tighten in prod.
      origin: true,
      credentials: true,
    },
  });

  const focusRoomNs = io.of(FOCUS_ROOM_NAMESPACE);
  focusRoomNs.use(jwtAuthMiddleware);
  focusRoomNs.use(singleConnectionMiddleware(focusRoomNs));

  // Move connection handling here so this namespace has a single connection entry point.
  focusRoomNs.on('connection', (socket: Socket) => {
    const userId = (socket.data.user._id as { toString: () => string }).toString();
    logger.info('focusRoomSocket -> connection', `User connected: ${userId} (${socket.id})`);

    registerFocusRoomHandlers(socket, focusRoomNs); // pass socket + namespace
    registerChatHandlers(socket, focusRoomNs); // pass socket + namespace
  });

  logger.info('sockets -> initSocketIO', `Socket.IO initialised on ${FOCUS_ROOM_NAMESPACE}`);

  return io;
};
