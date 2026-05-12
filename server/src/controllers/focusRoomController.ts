import { NextFunction, Request, Response } from 'express';

import { getUserSession } from '../sockets/roomState';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';

/**
 * Pre-flight check before the client opens a focus-room socket. Tells the
 * client whether the requesting tab is allowed to enter, so the UI can show
 * a "close the other window first" message without going through a socket
 * handshake / error round-trip.
 *
 * The socket middleware (singleConnectionMiddleware) re-validates on connect
 * as defense-in-depth — this endpoint is purely for UX.
 *
 * GET /api/focus-room/preflight?tabId=<uuid>
 *   200 { success: true, data: { allowed: true } }   — no active session, OR same tabId (refresh)
 *   200 { success: true, data: { allowed: false } }  — different tab/device already in a session
 */
export const preflightFocusRoom = (req: Request, res: Response, next: NextFunction): void => {
  try {
    if (!req.user) {
      return next(new AppError('Unauthorized', 401));
    }
    const tabId = req.query.tabId;
    if (typeof tabId !== 'string' || tabId.length === 0) {
      return next(new AppError('tabId query parameter is required', 400));
    }
    const userId = req.user._id.toString();
    const session = getUserSession(userId);
    const allowed = !session || session.tabId === tabId;
    res.status(200).json({ success: true, data: { allowed } });
  } catch (error) {
    logger.error('focusRoomController -> preflight', 'Failed', error);
    next(error);
  }
};
