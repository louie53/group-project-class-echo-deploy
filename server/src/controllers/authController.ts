import { NextFunction, Request, Response } from 'express';

import User, { IUser } from '../models/User';
import {
  issueEmailOtp,
  verifyEmailOtpCode,
} from '../services/emailAuthService';
import { verifyGoogleIdToken } from '../services/googleAuthService';
import { AppError } from '../utils/AppError';
import { getDisplayNameFromEmail, isValidEmail, normalizeEmail } from '../utils/auth';
import { signJwt } from '../utils/jwt';
import { logger } from '../utils/logger';

const buildAuthResponse = (user: IUser) => {
  const token = signJwt({
    sub: user._id.toString(),
    email: user.email,
    name: user.name,
  });

  return {
    user,
    token,
  };
};

const linkEmailOtpProvider = (user: IUser): void => {
  user.providers = user.providers ?? { emailOtp: { enabled: false } };
  user.providers.emailOtp = {
    enabled: true,
    linkedAt: user.providers.emailOtp?.linkedAt ?? new Date(),
  };
};

const linkGoogleProvider = (user: IUser, googleId: string): void => {
  user.providers = user.providers ?? { emailOtp: { enabled: false } };
  const existingGoogleProvider = user.providers.google;

  if (existingGoogleProvider && existingGoogleProvider.googleId !== googleId) {
    throw new AppError('This email is already linked to a different Google account.', 409);
  }

  user.providers.google = {
    googleId,
    linkedAt: existingGoogleProvider?.linkedAt ?? new Date(),
  };
};

const ensureSingleUserForGoogleIdentity = async (
  email: string,
  googleId: string
): Promise<IUser | null> => {
  const normalizedEmail = normalizeEmail(email);
  const userByEmail = await User.findOne({ email: normalizedEmail });
  const userByGoogle = await User.findOne({ 'providers.google.googleId': googleId });

  if (userByEmail && userByGoogle && userByEmail._id.toString() !== userByGoogle._id.toString()) {
    throw new AppError(
      'Google account conflict detected. This Google account is already linked to another user.',
      409
    );
  }

  return userByEmail ?? userByGoogle;
};

const buildUserFromEmail = (email: string): Partial<IUser> => ({
  email: normalizeEmail(email),
  name: getDisplayNameFromEmail(email),
  role: 'student',
  providers: {
    emailOtp: {
      enabled: true,
      linkedAt: new Date(),
    },
  },
  lastLoginAt: new Date(),
});

const ensureProvidersShape = (user: IUser): void => {
  user.providers = user.providers ?? {
    emailOtp: { enabled: false },
  };

  user.providers.emailOtp = user.providers.emailOtp ?? {
    enabled: false,
  };
};

export const startEmailAuth = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email } = req.body as { email?: string };

    if (!email || !isValidEmail(email)) {
      return next(new AppError('A valid email address is required.', 400));
    }

    const { expiresAt } = await issueEmailOtp(email);

    res.status(200).json({
      success: true,
      data: {
        email: normalizeEmail(email),
        expiresAt: expiresAt.toISOString(),
      },
    });
  } catch (error) {
    logger.error('authController -> startEmailAuth', 'Failed to start email auth', error);
    next(error);
  }
};

export const verifyEmailAuth = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { email, code } = req.body as { email?: string; code?: string };

    if (!email || !isValidEmail(email)) {
      return next(new AppError('A valid email address is required.', 400));
    }

    if (!code || !/^\d{6}$/.test(code.trim())) {
      return next(new AppError('A valid 6-digit verification code is required.', 400));
    }

    const normalizedEmail = normalizeEmail(email);
    await verifyEmailOtpCode(normalizedEmail, code);

    let user = await User.findOne({ email: normalizedEmail });

    if (!user) {
      user = await User.create(buildUserFromEmail(normalizedEmail));
    } else {
      ensureProvidersShape(user);
      linkEmailOtpProvider(user);
      user.lastLoginAt = new Date();
      await user.save();
    }

    res.status(200).json({
      success: true,
      data: buildAuthResponse(user),
    });
  } catch (error) {
    logger.error('authController -> verifyEmailAuth', 'Failed to verify email auth', error);
    next(error);
  }
};

export const authenticateWithGoogle = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { credential } = req.body as { credential?: string };

    if (!credential) {
      return next(new AppError('Google credential is required', 400));
    }

    const googleProfile = await verifyGoogleIdToken(credential);
    let user = await ensureSingleUserForGoogleIdentity(googleProfile.email, googleProfile.googleId);

    if (!user) {
      user = await User.create({
        name: googleProfile.name,
        email: normalizeEmail(googleProfile.email),
        avatar: googleProfile.avatar,
        role: 'student',
        providers: {
          emailOtp: {
            enabled: false,
          },
          google: {
            googleId: googleProfile.googleId,
            linkedAt: new Date(),
          },
        },
        lastLoginAt: new Date(),
      });
    } else {
      ensureProvidersShape(user);
      linkGoogleProvider(user, googleProfile.googleId);
      user.email = normalizeEmail(googleProfile.email);
      user.name = user.name || googleProfile.name;
      user.avatar = googleProfile.avatar ?? user.avatar;
      user.lastLoginAt = new Date();
      await user.save();
    }

    res.status(200).json({
      success: true,
      data: buildAuthResponse(user),
    });
  } catch (error) {
    logger.error('authController -> authenticateWithGoogle', 'Google login failed', error);
    next(error);
  }
};

export const getCurrentUser = async (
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
      data: req.user,
    });
  } catch (error) {
    logger.error('authController -> getCurrentUser', 'Failed to retrieve current user', error);
    next(error);
  }
};
