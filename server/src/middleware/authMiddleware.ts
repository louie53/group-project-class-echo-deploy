import { NextFunction, Request, Response } from 'express';

import User from '../models/User';
import { AppError } from '../utils/AppError';
import { verifyJwt } from '../utils/jwt';

export const protect = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;

    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return next(new AppError('Authorization token is required', 401));
    }

    const token = authHeader.slice(7).trim();
    const payload = verifyJwt(token);
    const user = await User.findById(payload.sub);

    if (!user) {
      return next(new AppError('Authenticated user no longer exists', 401));
    }

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
};
