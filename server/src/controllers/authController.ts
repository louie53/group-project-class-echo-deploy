import { NextFunction, Request, Response } from 'express';

import type { Server as SocketIOServer } from 'socket.io';

import { randomClassroomAvatar, randomProfileAvatar } from '../constants/avatars';
import User, { IUser } from '../models/User';
import { issueEmailOtp, verifyEmailOtpCode } from '../services/emailAuthService';
import { verifyGoogleIdToken } from '../services/googleAuthService';
import { classroomBroadcastName, findCurrentClassroom, getUserSession } from '../sockets/roomState';
import { FOCUS_ROOM_NAMESPACE } from '../sockets/socketAuth';
import { AppError } from '../utils/AppError';
import { getDisplayNameFromEmail, isValidEmail, normalizeEmail } from '../utils/auth';
import { signJwt } from '../utils/jwt';
import { logger } from '../utils/logger';

type ProfilePrivacyInput = {
  nicknameVisible?: boolean;
  nationalityVisible?: boolean;
  majorVisible?: boolean;
};

type UserProfileInput = {
  displayName?: string;
  major?: string;
  studyYear?: string;
  countryCode?: string;
  classroomAvatar?: string;
  privacy?: ProfilePrivacyInput;
};

type UpdateCurrentUserPayload = {
  avatar?: string;
  profile?: UserProfileInput;
};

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

const buildUserFromEmail = (email: string): Partial<IUser> => {
  const displayName = getDisplayNameFromEmail(email);

  return {
    email: normalizeEmail(email),
    name: displayName,
    role: 'student',
    // Top-level `avatar` (header / chat) and `roomAvatarUrl` (in-room
    // sprite) are the immutable origin layer per the schema convention —
    // randomised once at signup so brand-new users don't all land on the
    // same default. Profile sub-doc stays empty so the user-edited
    // override layer kicks in only when they actually customise.
    avatar: randomProfileAvatar(),
    roomAvatarUrl: randomClassroomAvatar(),
    profile: {
      displayName,
      privacy: {
        nicknameVisible: true,
        nationalityVisible: true,
        majorVisible: true,
      },
    },
    providers: {
      emailOtp: {
        enabled: true,
        linkedAt: new Date(),
      },
    },
    lastLoginAt: new Date(),
  };
};

const ensureProvidersShape = (user: IUser): void => {
  user.providers = user.providers ?? {
    emailOtp: { enabled: false },
  };

  user.providers.emailOtp = user.providers.emailOtp ?? {
    enabled: false,
  };
};

// See docs/user-schema-convention.md. Top-level user fields are the immutable
// origin layer (written by signup); profile.* is the mutable user-edit layer
// (written by the Comsol page). Downstream consumers like the focus room
// socket read from profile.* first, so make sure it exists for every user
// who has ever logged in — including legacy docs created before the profile
// sub-document existed.
const ensureProfileShape = (user: IUser): void => {
  if (user.profile) {
    return;
  }

  user.profile = {
    displayName: user.name,
    major: user.major,
    countryCode: undefined,
    classroomAvatar: user.roomAvatarUrl,
    privacy: {
      nicknameVisible: true,
      nationalityVisible: true,
      majorVisible: true,
    },
  };
};

const normalizeOptionalString = (value: unknown): string | undefined => {
  if (typeof value !== 'string') {
    return undefined;
  }

  const normalized = value.trim();
  return normalized.length > 0 ? normalized : undefined;
};

const normalizeCountryCode = (value: unknown): string | undefined => {
  // Country is persisted as ISO2 so the client can reliably render flags.
  const normalized = normalizeOptionalString(value);

  if (!normalized) {
    return undefined;
  }

  if (!/^[a-z]{2}$/i.test(normalized)) {
    throw new AppError('countryCode must be an ISO2 country code.', 400);
  }

  return normalized.toUpperCase();
};

const hasOwn = (value: object, key: string): boolean =>
  Object.prototype.hasOwnProperty.call(value, key);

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
        message: "We've sent a verification code if the email is valid.",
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
      ensureProfileShape(user);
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

    if (
      error instanceof AppError &&
      [
        'No active code found for this email. Request a new code.',
        'This code has expired. Request a new code.',
        'Invalid verification code.',
      ].includes(error.message)
    ) {
      return next(new AppError('Invalid or expired code.', error.statusCode));
    }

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
        // Brand-new Google signups get randomised avatars too so the room
        // doesn't fill up with identical "no-avatar" Google placeholders.
        // The Google profile picture is intentionally NOT used here — it
        // often points to a generic letter glyph and pins everyone to
        // the same look. Re-login on existing users is unaffected (see
        // the else branch).
        avatar: randomProfileAvatar(),
        roomAvatarUrl: randomClassroomAvatar(),
        role: 'student',
        profile: {
          displayName: googleProfile.name,
          privacy: {
            nicknameVisible: true,
            nationalityVisible: true,
            majorVisible: true,
          },
        },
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
      ensureProfileShape(user);
      linkGoogleProvider(user, googleProfile.googleId);
      user.email = normalizeEmail(googleProfile.email);
      user.name = user.name || googleProfile.name;
      // Lazy-init only: top-level `avatar` is the immutable origin layer per
      // docs/user-schema-convention.md — once a user has edited their avatar
      // via /profile (which writes to req.user.avatar in updateCurrentUser),
      // a subsequent Google re-login must NOT overwrite it back to the
      // Google profile picture. Only fill in if missing.
      user.avatar = user.avatar || googleProfile.avatar;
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

export const updateCurrentUser = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }

    // Profile updates are partial; only explicitly provided fields are mutated.
    const { avatar, profile } = req.body as UpdateCurrentUserPayload;
    const nextAvatar = normalizeOptionalString(avatar);

    if (avatar !== undefined && !nextAvatar) {
      return next(new AppError('avatar must be a non-empty string.', 400));
    }

    if (nextAvatar) {
      req.user.avatar = nextAvatar;
    }

    if (profile !== undefined) {
      if (!profile || typeof profile !== 'object') {
        return next(new AppError('profile must be an object.', 400));
      }

      if (req.user.profile === undefined) {
        // Create the nested document lazily so existing users stay backward compatible.
        req.user.profile = {};
      }

      if (hasOwn(profile, 'displayName')) {
        req.user.profile.displayName = normalizeOptionalString(profile.displayName);
      }

      if (hasOwn(profile, 'major')) {
        req.user.profile.major = normalizeOptionalString(profile.major);
      }

      if (hasOwn(profile, 'studyYear')) {
        req.user.profile.studyYear = normalizeOptionalString(profile.studyYear);
      }

      if (hasOwn(profile, 'classroomAvatar')) {
        req.user.profile.classroomAvatar = normalizeOptionalString(profile.classroomAvatar);
      }

      if (hasOwn(profile, 'countryCode')) {
        req.user.profile.countryCode = normalizeCountryCode(profile.countryCode);
      }

      if (profile.privacy !== undefined) {
        if (!profile.privacy || typeof profile.privacy !== 'object') {
          return next(new AppError('profile.privacy must be an object.', 400));
        }

        // Keep previous toggle values when only one privacy switch is patched.
        req.user.profile.privacy = {
          nicknameVisible:
            profile.privacy.nicknameVisible ?? req.user.profile.privacy?.nicknameVisible ?? true,
          nationalityVisible:
            profile.privacy.nationalityVisible ??
            req.user.profile.privacy?.nationalityVisible ??
            true,
          majorVisible:
            profile.privacy.majorVisible ?? req.user.profile.privacy?.majorVisible ?? true,
        };
      }
    }

    req.user.lastLoginAt = req.user.lastLoginAt ?? new Date();
    await req.user.save();

    res.status(200).json({
      success: true,
      data: req.user,
    });

    // Notify the user's classroom (if they are currently in one) that their
    // profile changed. The event payload deliberately carries only userId —
    // listeners refetch from GET /users/by-ids so the DB stays the single
    // source of truth and there is no chance of the broadcast and the REST
    // endpoint disagreeing.
    const userId = req.user._id.toString();
    const io = req.app.get('io') as SocketIOServer | undefined;
    const session = getUserSession(userId);
    if (io && session) {
      const focusNs = io.of(FOCUS_ROOM_NAMESPACE);
      const userSocket = focusNs.sockets.get(session.socketId);
      if (userSocket) {
        const classroomId = findCurrentClassroom(userSocket);
        if (classroomId) {
          focusNs.to(classroomBroadcastName(classroomId)).emit('user:profile-updated', { userId });
        }
      }
    }
  } catch (error) {
    logger.error('authController -> updateCurrentUser', 'Failed to update current user', error);
    next(error);
  }
};
