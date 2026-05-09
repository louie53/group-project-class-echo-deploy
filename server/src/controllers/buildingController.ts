import { Request, Response, NextFunction } from 'express';
import mongoose from 'mongoose';

import Building from '../models/Building';
import Classroom from '../models/Classroom';
import User from '../models/User';
import { getMockProfile } from '../sockets/mockupPresence';
import { getAllClassroomMembers } from '../sockets/roomState';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';

// Must match client/src/constants/characterSprites.ts DEFAULT_CHARACTER_ID and
// the same constant in userController. Duplicated rather than re-exported to
// keep controller files independent.
const DEFAULT_ROOM_AVATAR_ID = 'character_1';
const OVERVIEW_FALLBACK_TEXT = 'Studying';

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

// @desc    Live presence + thoughts for the Campus idle Overview card. For
//          every building that currently has at least one user sitting in
//          one of its classrooms, returns up to all of those users along
//          with one short line of text (a random thought, the goal, or
//          "Studying" as fallback). Empty buildings are omitted entirely;
//          the client paginates 3-at-a-time.
// @route   GET /api/buildings/overview
export const getBuildingsOverview = async (
  _req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    const classroomMap = getAllClassroomMembers();
    if (classroomMap.size === 0) {
      res.status(200).json({ success: true, data: { buildings: [] } });
      return;
    }

    // Resolve classroomId → buildingId. Bad/stale ids in memory just get
    // dropped (the user is rendered nowhere); this can happen if a
    // classroom was deleted while someone was still seated.
    const classroomIds = Array.from(classroomMap.keys());
    const classrooms = await Classroom.find({ _id: { $in: classroomIds } })
      .select('_id building')
      .lean();
    const classroomToBuilding = new Map<string, string>();
    for (const c of classrooms) {
      classroomToBuilding.set(c._id.toString(), c.building.toString());
    }

    // Group members by buildingId.
    interface RawMember {
      userId: string;
      goal: string;
      thoughts: string[];
      lastThoughtAt: number | null;
    }
    const byBuilding = new Map<string, RawMember[]>();
    for (const [classroomId, members] of classroomMap) {
      const buildingId = classroomToBuilding.get(classroomId);
      if (!buildingId) continue;
      const list = byBuilding.get(buildingId) ?? [];
      for (const m of members) {
        list.push({
          userId: m.userId,
          goal: m.status.goal,
          thoughts: m.status.thoughts,
          lastThoughtAt: m.status.lastThoughtAt,
        });
      }
      byBuilding.set(buildingId, list);
    }

    if (byBuilding.size === 0) {
      res.status(200).json({ success: true, data: { buildings: [] } });
      return;
    }

    // Batch-fetch profiles to resolve roomAvatarUrl (profile.classroomAvatar
    // overrides legacy top-level roomAvatarUrl, mirroring userController).
    const allUserIds = new Set<string>();
    for (const list of byBuilding.values()) for (const m of list) allUserIds.add(m.userId);
    // Mock userIds (`mockup-...`) aren't valid ObjectIds — passing them to
    // mongoose throws CastError on the whole $in query. Filter to real ids
    // only; mocks resolve via the mockProfile fallback below.
    const realUserIds = Array.from(allUserIds).filter((id) => mongoose.isValidObjectId(id));
    const users = await User.find({ _id: { $in: realUserIds } })
      .select('roomAvatarUrl profile')
      .lean();
    const avatarById = new Map<string, string>();
    for (const u of users) {
      const id = (u._id as mongoose.Types.ObjectId).toString();
      const profileAvatar = u.profile?.classroomAvatar;
      avatarById.set(id, profileAvatar || u.roomAvatarUrl || DEFAULT_ROOM_AVATAR_ID);
    }
    // Mock-factory members never reach the User collection; fill their
    // avatars from the in-memory mock profile map instead.
    for (const userId of allUserIds) {
      if (avatarById.has(userId)) continue;
      const mock = getMockProfile(userId);
      if (mock) avatarById.set(userId, mock.roomAvatarUrl);
    }

    // Pick display text per member: random thought if any, else goal, else
    // fallback. The random branch is rolled fresh each request — over
    // 10s polls the user sees thought/goal mix without bias.
    const buildings = Array.from(byBuilding.entries()).map(([buildingId, list]) => {
      // Sort by lastThoughtAt desc; nulls last.
      const sorted = [...list].sort((a, b) => {
        const at = a.lastThoughtAt ?? -Infinity;
        const bt = b.lastThoughtAt ?? -Infinity;
        return bt - at;
      });
      const members = sorted.map((m) => {
        const hasThought = m.thoughts.length > 0;
        const hasGoal = m.goal.length > 0;
        let kind: 'thought' | 'goal' | 'fallback';
        let text: string;
        if (hasThought && (Math.random() < 0.5 || !hasGoal)) {
          kind = 'thought';
          text = m.thoughts[Math.floor(Math.random() * m.thoughts.length)];
        } else if (hasGoal) {
          kind = 'goal';
          text = m.goal;
        } else {
          kind = 'fallback';
          text = OVERVIEW_FALLBACK_TEXT;
        }
        return {
          userId: m.userId,
          roomAvatarUrl: avatarById.get(m.userId) ?? DEFAULT_ROOM_AVATAR_ID,
          display: { kind, text },
          lastThoughtAt: m.lastThoughtAt,
        };
      });
      return { buildingId, members };
    });

    res.status(200).json({ success: true, data: { buildings } });
  } catch (error) {
    logger.error(
      'buildingController -> getBuildingsOverview',
      'Error building campus overview',
      error
    );
    next(new AppError('Failed to build campus overview', 500));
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
        new AppError('Invalid room number format. Expected formats: 101, G01, B28, L1-01', 400)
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

    // Auto-generate name from building number + room number
    const trimmedRoom = roomNumber.trim().toUpperCase();
    const autoName = `${building.buildingNumber}-${trimmedRoom}`;

    const classroom = await Classroom.create({
      building: new mongoose.Types.ObjectId(id as string),
      roomNumber: trimmedRoom,
      name: autoName,
      floor: floor ?? 1,
      roomType: roomType || 'classroom',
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
