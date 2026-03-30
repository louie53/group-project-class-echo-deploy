import { Request, Response, NextFunction } from 'express';
import User from '../models/User';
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
