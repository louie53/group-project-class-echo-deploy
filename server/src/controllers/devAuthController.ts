import { NextFunction, Request, Response } from 'express';

import User, { IUser } from '../models/User';
import { AppError } from '../utils/AppError';
import { normalizeEmail } from '../utils/auth';
import { signJwt } from '../utils/jwt';
import { logger } from '../utils/logger';

interface MockUserSeed {
  email: string;
  name: string;
  role: string;
  avatar?: string;
}

export const MOCK_USERS: MockUserSeed[] = [
  {
    email: 'mock-alice@dev.test',
    name: 'Alice (Mock)',
    role: 'student',
    avatar: 'https://api.dicebear.com/7.x/thumbs/svg?seed=alice',
  },
  {
    email: 'mock-bob@dev.test',
    name: 'Bob (Mock)',
    role: 'student',
    avatar: 'https://api.dicebear.com/7.x/thumbs/svg?seed=bob',
  },
  {
    email: 'mock-carol@dev.test',
    name: 'Carol (Mock)',
    role: 'student',
    avatar: 'https://api.dicebear.com/7.x/thumbs/svg?seed=carol',
  },
];

const buildAuthResponse = (user: IUser) => {
  const token = signJwt({
    sub: user._id.toString(),
    email: user.email,
    name: user.name,
  });

  return { user, token };
};

export const listMockUsers = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const emails = MOCK_USERS.map((m) => m.email);
    const dbUsers = await User.find({ email: { $in: emails } });
    const dbByEmail = new Map(dbUsers.map((u) => [u.email, u]));

    // For each seed entry, prefer the live DB record (so profile edits show up
    // immediately) and fall back to the seed for users not yet provisioned.
    const merged = MOCK_USERS.map((seed) => {
      const dbUser = dbByEmail.get(seed.email);
      if (!dbUser) return seed;
      return {
        email: dbUser.email,
        name: dbUser.name,
        role: dbUser.role,
        avatar: dbUser.avatar ?? seed.avatar,
      };
    });

    res.status(200).json({ success: true, data: merged });
  } catch (error) {
    next(error);
  }
};

export const mockLogin = async (req: Request, res: Response, next: NextFunction): Promise<void> => {
  try {
    const { email } = req.body as { email?: string };

    if (!email) {
      return next(new AppError('email is required', 400));
    }

    const seed = MOCK_USERS.find((m) => m.email === normalizeEmail(email));

    if (!seed) {
      return next(new AppError('Unknown mock user', 400));
    }

    const normalizedEmail = normalizeEmail(seed.email);
    let user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      user = await User.create({
        name: seed.name,
        email: normalizedEmail,
        role: seed.role,
        avatar: seed.avatar,
        providers: {
          emailOtp: { enabled: true, linkedAt: new Date() },
        },
        lastLoginAt: new Date(),
      });
    } else {
      user.lastLoginAt = new Date();
      await user.save();
    }

    logger.info('devAuthController -> mockLogin', `Mock login as ${normalizedEmail}`);

    res.status(200).json({
      success: true,
      data: buildAuthResponse(user),
    });
  } catch (error) {
    logger.error('devAuthController -> mockLogin', 'Mock login failed', error);
    next(error);
  }
};
