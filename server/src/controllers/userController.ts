import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';

import User from '../models/User';
import { getMockProfile } from '../sockets/mockupPresence';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';

// @desc    Get all users
// @route   GET /api/users
export const getUsers = async (req: Request, res: Response, next: NextFunction) => {
  try {
    const users = await User.find().sort({ createdAt: -1 });
    // Normalize success response structure
    res.status(200).json({ success: true, count: users.length, data: users });
  } catch (error) {
    logger.error('userController -> getUsers', 'Error retrieving users', error);
    next(new AppError('Failed to retrieve users from the database', 500));
  }
};

// @desc    Create a new user
// @route   POST /api/users
export const createUser = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { name, email, role } = req.body;

    if (!name || !email) {
      return next(new AppError('Name and email are required fields', 400));
    }

    const ObjectExists = await User.findOne({ email });
    if (ObjectExists) {
      return next(new AppError(`User with email ${email} already exists`, 409));
    }

    const newUser = await User.create({ name, email, role });
    res.status(201).json({ success: true, data: newUser });
  } catch (error) {
    logger.error('userController -> createUser', 'Error creating user', error);
    next(new AppError('Failed to create user', 500));
  }
};

// Default classroom character used when neither profile.classroomAvatar nor
// the legacy roomAvatarUrl is set. Must match
// client/src/constants/characterSprites.ts DEFAULT_CHARACTER_ID.
const DEFAULT_ROOM_AVATAR_ID = 'character_1';

// Public room-rendering view of a user. Mirrors the fields the focus room
// previously cached on Member.profile, computed from the latest DB record so
// callers always see fresh data.
interface RoomUserView {
  _id: string;
  name: string;
  avatar: string;
  nationality: string;
  major: string;
  roomAvatarUrl: string;
}

// @desc    Get a batch of users by ids, projected to the fields needed for
//          rendering inside a focus room.
// @route   GET /api/users/by-ids?ids=a,b,c
export const getUsersByIds = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const raw = typeof req.query.ids === 'string' ? req.query.ids : '';
    const ids = raw
      .split(',')
      .map((s) => s.trim())
      .filter((s) => s.length > 0);

    if (ids.length === 0) {
      res.status(200).json({ success: true, data: [] });
      return;
    }

    // Cap batch size to keep the endpoint cheap; a single classroom is bounded
    // by the seat layout, so this is more than enough.
    const MAX_IDS = 100;
    if (ids.length > MAX_IDS) {
      return next(new AppError(`Too many ids; max ${MAX_IDS}`, 400));
    }

    // Mock userIds (`mockup-...`) aren't valid ObjectIds — passing them to
    // mongoose throws CastError on the whole $in query. Filter to real ids
    // only; mocks resolve via the mockProfile fallback below.
    const realIds = ids.filter((id) => mongoose.isValidObjectId(id));
    const users = await User.find({ _id: { $in: realIds } }).select(
      'name avatar nationality major roomAvatarUrl profile'
    );

    // Project to the room-rendering shape. Mirrors the precedence the old
    // Member.profile snapshot used (profile.* preferred over legacy top-level
    // fields). `||` so empty strings fall through.
    //
    // Privacy filter: when a *Visible flag is explicitly false, the field is
    // returned as an empty string regardless of the underlying value. The
    // strict `=== false` check preserves the default-visible behavior for
    // legacy users whose privacy sub-document predates the field.
    const data: RoomUserView[] = users.map((u) => {
      const profile = u.profile;
      const privacy = profile?.privacy;
      return {
        _id: u._id.toString(),
        name:
          privacy?.nicknameVisible === false ? '' : profile?.displayName || u.name || 'Anonymous',
        avatar: u.avatar ?? '',
        nationality:
          privacy?.nationalityVisible === false ? '' : profile?.countryCode || u.nationality || '',
        major: privacy?.majorVisible === false ? '' : profile?.major || u.major || '',
        roomAvatarUrl: profile?.classroomAvatar || u.roomAvatarUrl || DEFAULT_ROOM_AVATAR_ID,
      };
    });

    // Fall back to in-memory mock profiles for any id not in the User
    // collection. Mock occupants live entirely in process state (no DB
    // record), so without this branch real clients rendering them would
    // see "Anonymous" with no nationality/major.
    const foundIds = new Set(data.map((d) => d._id));
    for (const id of ids) {
      if (foundIds.has(id)) continue;
      const mock = getMockProfile(id);
      if (mock) data.push(mock);
    }

    res.status(200).json({ success: true, data });
  } catch (error) {
    logger.error('userController -> getUsersByIds', 'Error retrieving users by ids', error);
    next(new AppError('Failed to retrieve users', 500));
  }
};

// @desc    Delete a user
// @route   DELETE /api/users/:id
export const deleteUser = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const user = await User.findByIdAndDelete(id);

    if (!user) {
      return next(new AppError(`User not found with id of ${id}`, 404));
    }

    res.status(200).json({ success: true, message: 'User deleted successfully' });
  } catch (error) {
    logger.error('userController -> deleteUser', 'Error deleting user', error);
    next(new AppError(`Invalid user ID or deletion failed`, 400));
  }
};
