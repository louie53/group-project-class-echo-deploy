import type { Server as HttpServer } from 'http';
import { Server as SocketIOServer } from 'socket.io';

import { logger } from '../utils/logger';
import { registerFocusRoomHandlers } from './focusRoomSocket';
import { FOCUS_ROOM_NAMESPACE, jwtAuthMiddleware, singleConnectionMiddleware } from './socketAuth';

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
  registerFocusRoomHandlers(focusRoomNs);

  // Extension point: chat handlers should mount on the same namespace via
  //   import { registerChatHandlers } from './chatSocket';
  //   registerChatHandlers(focusRoomNs);
  // They will share the JWT auth + single-connection enforcement above.

  logger.info('sockets -> initSocketIO', `Socket.IO initialised on ${FOCUS_ROOM_NAMESPACE}`);

  return io;
};
