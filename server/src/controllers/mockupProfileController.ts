import { NextFunction, Request, Response } from 'express';

import User from '../models/User';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';

interface ProfileUpdateBody {
  name?: string;
  avatar?: string;
  nationality?: string;
  major?: string;
  roomAvatarUrl?: string;
}

const STRING_FIELDS = ['name', 'avatar', 'nationality', 'major', 'roomAvatarUrl'] as const;

const MAX_LENGTHS: Record<(typeof STRING_FIELDS)[number], number> = {
  name: 50,
  avatar: 500,
  nationality: 50,
  major: 100,
  roomAvatarUrl: 500,
};

export const updateMyMockupProfile = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }

    const body = (req.body ?? {}) as ProfileUpdateBody;
    const updates: ProfileUpdateBody = {};

    for (const field of STRING_FIELDS) {
      const value = body[field];
      if (value === undefined) continue;
      if (typeof value !== 'string') {
        return next(new AppError(`Field "${field}" must be a string`, 400));
      }
      if (value.length > MAX_LENGTHS[field]) {
        return next(
          new AppError(`Field "${field}" exceeds maximum length of ${MAX_LENGTHS[field]}`, 400)
        );
      }
      const trimmed = value.trim();
      if (field === 'name' && trimmed.length === 0) {
        return next(new AppError('Display name cannot be empty', 400));
      }
      updates[field] = trimmed;
    }

    const user = await User.findByIdAndUpdate(req.user._id, { $set: updates }, { new: true });

    if (!user) {
      return next(new AppError('User no longer exists', 404));
    }

    logger.info(
      'mockupProfileController -> updateMyMockupProfile',
      `Profile updated for ${user.email}`,
      Object.keys(updates)
    );

    res.status(200).json({
      success: true,
      data: user,
    });
  } catch (error) {
    logger.error(
      'mockupProfileController -> updateMyMockupProfile',
      'Profile update failed',
      error
    );
    next(error);
  }
};
