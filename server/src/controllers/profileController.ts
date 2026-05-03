import { NextFunction, Request, Response } from 'express';

import { getMockProfileDashboard } from '../mocks/profileDashboard';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';

export const getProfileDashboard = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }

    res.status(200).json({
      success: true,
      data: getMockProfileDashboard(req.user._id.toString()),
    });
  } catch (error) {
    logger.error(
      'profileController -> getProfileDashboard',
      'Failed to retrieve profile dashboard',
      error
    );
    next(error);
  }
};
