import type { Namespace, Socket } from 'socket.io';

import User from '../models/User';
import { logger } from '../utils/logger';
import { verifyJwt } from '../utils/jwt';
import { getUserSession, setUserSession } from './roomState';

export const FOCUS_ROOM_NAMESPACE = '/focus-room';

/** Error message returned to the client via connect_error when the user is
 *  already in a focus-room session from a different tab/device. */
export const ERR_IN_SESSION_ELSEWHERE = 'in_session_elsewhere';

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
 * Enforce one focus-room session per user, using a tabId carried in the
 * handshake auth to distinguish "same tab refreshing" from "another tab/device
 * trying to join". Runs AFTER jwtAuthMiddleware so socket.data.user is set.
 *
 * Behaviour:
 *   - No existing session for this user: accept, record session.
 *   - Existing session with the SAME tabId: this is a same-tab reconnect
 *     (refresh or transient socket replacement). Force-disconnect the
 *     orphan old socket so its disconnect handler frees the seat, then
 *     accept and replace the recorded session.
 *   - Existing session with a DIFFERENT tabId: reject with
 *     ERR_IN_SESSION_ELSEWHERE. Client surfaces this as a "close the other
 *     window" message.
 */
export const singleConnectionMiddleware = (namespace: Namespace) => {
  return (socket: Socket, next: (err?: Error) => void): void => {
    const userId = (socket.data.user._id as { toString: () => string }).toString();
    const tabId = (socket.handshake.auth as { tabId?: unknown } | undefined)?.tabId;
    if (typeof tabId !== 'string' || tabId.length === 0) {
      return next(new Error('tab_id_required'));
    }

    const existing = getUserSession(userId);
    if (existing && existing.tabId !== tabId) {
      return next(new Error(ERR_IN_SESSION_ELSEWHERE));
    }

    if (existing && existing.tabId === tabId && existing.socketId !== socket.id) {
      // Same-tab takeover: kill the orphan so its disconnect handler runs
      // and broadcasts room:member-left + frees the seat. The new socket
      // will re-emit room:join shortly after and re-take the seat.
      const orphan = namespace.sockets.get(existing.socketId);
      if (orphan) orphan.disconnect(true);
    }

    setUserSession(userId, { socketId: socket.id, tabId });
    next();
  };
};
