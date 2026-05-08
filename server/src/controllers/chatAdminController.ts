import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';
import { AppError } from '../utils/AppError';
import { getChatModerationSummary } from '../services/chatAdminService';

// @desc    Get chat moderation summary grouped by user
// @route   GET /api/admin/chat-moderation/summary
export const getChatModerationSummaryHandler = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const summary = await getChatModerationSummary();

    res.status(200).json({
      success: true,
      count: summary.length,
      data: summary,
    });
  } catch (error) {
    logger.error(
      'chatAdminController -> getChatModerationSummaryHandler',
      'Error retrieving chat moderation summary',
      error
    );

    next(new AppError('Failed to retrieve chat moderation summary', 500));
  }
};
