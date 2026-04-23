import { Request, Response, NextFunction } from 'express';

import Building from '../models/Building';
import Classroom from '../models/Classroom';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';

// @desc    Get all active buildings
// @route   GET /api/buildings
export const getBuildings = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const buildings = await Building.find({ isActive: true }).sort({ name: 1 });
    res.status(200).json({ success: true, count: buildings.length, data: buildings });
  } catch (error) {
    logger.error('buildingController -> getBuildings', 'Error retrieving buildings', error);
    next(new AppError('Failed to retrieve buildings from the database', 500));
  }
};

// @desc    Get all available classrooms for a building
// @route   GET /api/buildings/:id/classrooms
export const getClassroomsByBuilding = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;

    // Verify the building exists and is active
    const building = await Building.findOne({ _id: id, isActive: true });
    if (!building) {
      return next(new AppError(`Building not found with id of ${id}`, 404));
    }

    const classrooms = await Classroom.find({ building: id, isAvailable: true }).sort({
      floor: 1,
      roomNumber: 1,
    });

    res.status(200).json({ success: true, count: classrooms.length, data: classrooms });
  } catch (error) {
    logger.error(
      'buildingController -> getClassroomsByBuilding',
      'Error retrieving classrooms',
      error
    );
    next(new AppError('Failed to retrieve classrooms from the database', 500));
  }
};
