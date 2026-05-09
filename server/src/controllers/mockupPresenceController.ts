// Toggle / regenerate endpoints for the mockup presence factory. Per the
// mockup convention these are demo aids; intentionally unauthenticated so
// a presenter can flip them mid-demo with curl, and clearly prefixed so
// they stand out as removable.
import { NextFunction, Request, Response } from 'express';

import { getMockCount, isEnabled, regenerate, setEnabled } from '../sockets/mockupPresence';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';

// @desc    Snapshot of mockup factory state.
// @route   GET /api/mockup/presence
export const getMockupPresenceStatus = (_req: Request, res: Response): void => {
  res.status(200).json({
    success: true,
    data: { enabled: isEnabled(), mockCount: getMockCount() },
  });
};

// @desc    Flip the factory on or off. On ⇒ regenerate a fresh batch.
//          Off ⇒ remove every mock member from in-memory state.
// @route   POST /api/mockup/presence/toggle
export const toggleMockupPresence = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await setEnabled(!isEnabled());
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    logger.error('mockupPresenceController -> toggle', 'Toggle failed', error);
    next(new AppError('Failed to toggle mockup presence', 500));
  }
};

// @desc    Wipe and re-seed the mock cohort without changing enabled state.
//          No-op when disabled.
// @route   POST /api/mockup/presence/regenerate
export const regenerateMockupPresence = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const result = await regenerate();
    res.status(200).json({ success: true, data: result });
  } catch (error) {
    logger.error('mockupPresenceController -> regenerate', 'Regenerate failed', error);
    next(new AppError('Failed to regenerate mockup presence', 500));
  }
};
