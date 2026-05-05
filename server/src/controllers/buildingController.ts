import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';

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

// @desc    Search all classrooms globally across the campus
// @route   GET /api/buildings/search/classrooms?q=...
export const searchGlobalClassrooms = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { q } = req.query;

    if (!q || typeof q !== 'string') {
      res.status(400).json({ success: false, message: 'Please provide a search query' });
      return;
    }

    // Escape regex characters to prevent ReDoS
    const escapedQuery = q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const searchRegex = new RegExp(escapedQuery, 'i');

    const classrooms = await Classroom.find({
      isAvailable: true,
      $or: [{ roomNumber: searchRegex }, { name: searchRegex }],
    })
      .populate('building', 'name code x y w h color')
      .limit(20) // Limit results for performance
      .sort({ roomNumber: 1 });

    res.status(200).json({ success: true, count: classrooms.length, data: classrooms });
  } catch (error) {
    logger.error(
      'buildingController -> searchGlobalClassrooms',
      'Error searching classrooms',
      error
    );
    next(new AppError('Failed to search classrooms from the database', 500));
  }
};

// @desc    Create a new classroom in a building
// @route   POST /api/buildings/:id/classrooms
export const createClassroom = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const { id } = req.params;
    const { roomNumber, floor, roomType, capacity } = req.body;

    if (!roomNumber || typeof roomNumber !== 'string' || !roomNumber.trim()) {
      return next(new AppError('Room number is required', 400));
    }

    // Validate room number format: optional 0-2 letter prefix + at least 1 digit
    const ROOM_NUMBER_REGEX = /^[A-Z]{0,2}\d{1,4}(-\d{1,4})?$/i;
    if (!ROOM_NUMBER_REGEX.test(roomNumber.trim())) {
      return next(
        new AppError(
          'Invalid room number format. Expected formats: 101, G01, B28, L1-01',
          400
        )
      );
    }

    // Verify building exists and is active
    const building = await Building.findOne({ _id: id, isActive: true });
    if (!building) {
      return next(new AppError(`Building not found with id of ${id}`, 404));
    }

    // Prevent duplicate rooms
    const existing = await Classroom.findOne({
      building: id,
      roomNumber: roomNumber.trim().toUpperCase(),
    });
    if (existing) {
      return next(
        new AppError(`Room ${roomNumber} already exists in building ${building.name}`, 409)
      );
    }

    // Auto-generate name from building prefix + room number
    const buildingPrefix = building.name.split(' ')[0];
    const trimmedRoom = roomNumber.trim().toUpperCase();
    const autoName = `${buildingPrefix}-${trimmedRoom}`;

    const classroom = await Classroom.create({
      building: new mongoose.Types.ObjectId(id as string),
      roomNumber: trimmedRoom,
      name: autoName,
      floor: floor ?? 1,
      roomType: roomType || 'other',
      capacity: capacity ?? 30,
      isAvailable: true,
    });

    // Populate building so the frontend can use it directly
    const populated = await Classroom.findById(classroom._id).populate('building', 'name code');

    logger.info(
      'buildingController -> createClassroom',
      `Created classroom ${autoName} in ${building.name}`
    );

    res.status(201).json({ success: true, data: populated });
  } catch (error) {
    logger.error('buildingController -> createClassroom', 'Error creating classroom', error);
    next(new AppError('Failed to create classroom', 500));
  }
};
