import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';

import Building from '../models/Building';
import Classroom from '../models/Classroom';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';

// @desc    Get a single classroom by id, with its building.
//          Used by RoomRouteBinder on hard refresh / deep-link to rehydrate
//          the room context from the URL alone (no client-side persistence).
// @route   GET /api/classrooms/:id
export const getClassroomById = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;

    if (!mongoose.isValidObjectId(id)) {
      return next(new AppError(`Classroom not found with id of ${id}`, 404));
    }

    const classroom = await Classroom.findOne({ _id: id, isAvailable: true });
    if (!classroom) {
      return next(new AppError(`Classroom not found with id of ${id}`, 404));
    }

    const building = await Building.findOne({ _id: classroom.building, isActive: true });
    if (!building) {
      // Should not happen given referential integrity, but treat as not-found
      // so the client lands on the same recovery path (toast + back to /).
      return next(new AppError(`Classroom not found with id of ${id}`, 404));
    }

    res.status(200).json({
      success: true,
      data: { classroom, building },
    });
  } catch (error) {
    logger.error('classroomController -> getClassroomById', 'Error retrieving classroom', error);
    next(new AppError('Failed to retrieve classroom from the database', 500));
  }
};
