import { NextFunction, Request, Response } from 'express';
import { Types } from 'mongoose';

import FocusHistory, { type FocusHistoryStatus } from '../models/FocusHistory';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';

// Hard-coded for v1 — the team is in NZ and we haven't built per-user
// timezone reporting yet (see docs/focus-history.md "时区物化"). Once
// users start uploading their own tz at login, swap to
// `req.user.timezone || DEFAULT_TZ`.
const DEFAULT_TZ = 'Pacific/Auckland';

// status values that the client is allowed to assert on close. The
// server-side socket disconnect handler uses 'disconnected' directly
// (bypassing this controller), and 'in_progress' is a creation-only
// state — the client must never close a record back into it.
const CLIENT_CLOSE_STATUSES: FocusHistoryStatus[] = ['completed', 'stopped', 'left_room'];

const computeLocalDate = (instant: Date, tz: string): string => {
  // 'en-CA' locale formats dates as YYYY-MM-DD by default — exactly the
  // format we want, without any string surgery.
  return instant.toLocaleDateString('en-CA', { timeZone: tz });
};

const computeLocalHour = (instant: Date, tz: string): number => {
  // Intl with hour12:false returns "0".."23"; parseInt strips any
  // whitespace/leading zeros that some locales might add.
  const hourStr = instant.toLocaleString('en-US', {
    timeZone: tz,
    hour: 'numeric',
    hour12: false,
  });
  return parseInt(hourStr, 10);
};

interface CreateBody {
  classroomId?: unknown;
  mode?: unknown;
  goal?: unknown;
  thoughts?: unknown;
  plannedDurationSec?: unknown;
}

export const createFocusHistory = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }

    const body = req.body as CreateBody;
    const { classroomId, mode, goal, thoughts, plannedDurationSec } = body;

    if (typeof classroomId !== 'string' || !classroomId) {
      return next(new AppError('classroomId is required', 400));
    }
    if (mode !== 'focus' && mode !== 'break') {
      return next(new AppError("mode must be 'focus' or 'break'", 400));
    }
    if (typeof plannedDurationSec !== 'number' || plannedDurationSec < 1) {
      return next(new AppError('plannedDurationSec must be a positive integer', 400));
    }

    const safeGoal = typeof goal === 'string' ? goal.slice(0, 500) : '';
    const safeThoughts = Array.isArray(thoughts)
      ? thoughts.filter((t): t is string => typeof t === 'string').map((t) => t.slice(0, 500))
      : [];

    const tz = DEFAULT_TZ;
    const startedAt = new Date();
    const localDate = computeLocalDate(startedAt, tz);
    const localHour = computeLocalHour(startedAt, tz);

    const record = await FocusHistory.create({
      // userId comes from auth middleware — never trust the body. See doc.
      userId: req.user._id,
      classroomId,
      mode,
      goal: safeGoal,
      thoughts: safeThoughts,
      plannedDurationSec: Math.floor(plannedDurationSec),
      startedAt,
      localDate,
      localHour,
      timezone: tz,
      // status defaults to 'in_progress' via schema; explicit here to
      // make the create payload self-descriptive.
      status: 'in_progress',
    });

    res.status(201).json({ success: true, data: record });
  } catch (error) {
    logger.error('focusHistoryController -> create', 'Failed to create record', error);
    next(error);
  }
};

interface CloseBody {
  status?: unknown;
}

export const closeFocusHistory = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }

    const id = String(req.params.id ?? '');
    if (!Types.ObjectId.isValid(id)) {
      return next(new AppError('Invalid record id', 400));
    }

    const requestedStatus = (req.body as CloseBody).status;
    if (
      typeof requestedStatus !== 'string' ||
      !CLIENT_CLOSE_STATUSES.includes(requestedStatus as FocusHistoryStatus)
    ) {
      return next(
        new AppError(
          `status must be one of: ${CLIENT_CLOSE_STATUSES.join(', ')}`,
          400
        )
      );
    }
    const status = requestedStatus as FocusHistoryStatus;

    const now = new Date();

    // Atomic conditional update: only close records that are still
    // in-progress and owned by the requester. Keeps the close path
    // idempotent — both the client API and the socket-disconnect handler
    // can fire and only the first one wins. See doc.
    const updated = await FocusHistory.findOneAndUpdate(
      {
        _id: id,
        userId: req.user._id,
        status: 'in_progress',
      },
      [
        {
          $set: {
            endedAt: now,
            actualDurationSec: {
              $floor: {
                $divide: [{ $subtract: [now, '$startedAt'] }, 1000],
              },
            },
            status,
          },
        },
      ],
      // Mongoose 9 requires explicit opt-in for aggregation-pipeline updates.
      { new: true, updatePipeline: true }
    );

    if (!updated) {
      // Either: not found, not owned, or already closed. We treat all three
      // as "no-op success" — the caller's intent (record is closed) is
      // satisfied, and surfacing the difference would just give clients
      // false-error noise from the expected race between client & socket.
      res.status(200).json({ success: true, data: null });
      return;
    }

    res.status(200).json({ success: true, data: updated });
  } catch (error) {
    logger.error('focusHistoryController -> close', 'Failed to close record', error);
    next(error);
  }
};
