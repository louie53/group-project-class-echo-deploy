/**
 * Seed script — run once to populate Buildings and Classrooms.
 * Usage: npm run seed  (from /server)
 *
 * Safe to re-run: clears existing data first, then re-inserts.
 */

import dotenv from 'dotenv';
import mongoose from 'mongoose';

dotenv.config();

import Building from './models/Building';
import Classroom from './models/Classroom';
import type { RoomType } from './types/classroom';

// ─────────────────────────────────────────────────────────────
// Reference data (mirrors CampusMap.tsx BUILDINGS array)
// code must match the key used in the frontend MAP_OVERLAYS map
// ─────────────────────────────────────────────────────────────

interface RoomSeed {
  roomNumber: string;
  name: string;
  floor: number;
  roomType: RoomType;
  capacity: number;
}

interface BuildingSeed {
  code: string;
  buildingNumber: string;
  name: string;
  rooms: RoomSeed[];
}

const SEED_DATA: BuildingSeed[] = [
  {
    code: 'CLOCK_TOWER',
    buildingNumber: '105',
    name: '105 Clock Tower',
    rooms: [
      { roomNumber: '101', name: '105-101', floor: 1, roomType: 'study_space', capacity: 200 },
      { roomNumber: '102', name: '105-102', floor: 1, roomType: 'classroom', capacity: 30 },
      { roomNumber: '201', name: '105-201', floor: 2, roomType: 'classroom', capacity: 40 },
      { roomNumber: '202', name: '105-202', floor: 2, roomType: 'classroom', capacity: 100 },
      { roomNumber: '301', name: '105-301', floor: 3, roomType: 'classroom', capacity: 20 },
    ],
  },
  {
    code: 'GENERAL_LIBRARY',
    buildingNumber: '109',
    name: '109 General Library',
    rooms: [
      { roomNumber: 'B28', name: '109-B28', floor: -1, roomType: 'study_space', capacity: 150 },
      { roomNumber: '101', name: '109-101', floor: 1, roomType: 'classroom', capacity: 50 },
      { roomNumber: '102', name: '109-102', floor: 1, roomType: 'classroom', capacity: 50 },
      { roomNumber: '201', name: '109-201', floor: 2, roomType: 'classroom', capacity: 80 },
      { roomNumber: '301', name: '109-301', floor: 3, roomType: 'classroom', capacity: 80 },
    ],
  },
  {
    code: 'SCIENCE',
    buildingNumber: '302',
    name: '302 Science Centre',
    rooms: [
      { roomNumber: '301', name: '302-301', floor: 3, roomType: 'study_space', capacity: 40 },
      { roomNumber: '302', name: '302-302', floor: 3, roomType: 'classroom', capacity: 40 },
      { roomNumber: '303', name: '302-303', floor: 3, roomType: 'classroom', capacity: 40 },
      { roomNumber: '401', name: '302-401', floor: 4, roomType: 'classroom', capacity: 20 },
      { roomNumber: '402', name: '302-402', floor: 4, roomType: 'classroom', capacity: 50 },
      { roomNumber: '403', name: '302-403', floor: 4, roomType: 'classroom', capacity: 30 },
    ],
  },
  {
    code: 'LIBRARY',
    buildingNumber: '315',
    name: '315 Kate Edger Library',
    rooms: [
      { roomNumber: 'L1-01', name: '315-L1-01', floor: 1, roomType: 'study_space', capacity: 150 },
      { roomNumber: 'L2-01', name: '315-L2-01', floor: 2, roomType: 'classroom', capacity: 20 },
      { roomNumber: 'L2-02', name: '315-L2-02', floor: 2, roomType: 'classroom', capacity: 20 },
      { roomNumber: 'L3-01', name: '315-L3-01', floor: 3, roomType: 'classroom', capacity: 10 },
      { roomNumber: 'L4-01', name: '315-L4-01', floor: 4, roomType: 'classroom', capacity: 30 },
    ],
  },
  {
    code: 'REC_CENTRE',
    buildingNumber: '314',
    name: '314 Recreation Centre',
    rooms: [
      { roomNumber: 'G01', name: '314-G01', floor: 0, roomType: 'study_space', capacity: 300 },
      { roomNumber: 'G02', name: '314-G02', floor: 0, roomType: 'classroom', capacity: 40 },
      { roomNumber: '101', name: '314-101', floor: 1, roomType: 'classroom', capacity: 4 },
      { roomNumber: '102', name: '314-102', floor: 1, roomType: 'classroom', capacity: 15 },
    ],
  },
  {
    code: 'ARTS_SOUTH',
    buildingNumber: '207',
    name: '207 Arts South',
    rooms: [
      { roomNumber: '101', name: '207-101', floor: 1, roomType: 'study_space', capacity: 30 },
      { roomNumber: '102', name: '207-102', floor: 1, roomType: 'classroom', capacity: 25 },
      { roomNumber: '201', name: '207-201', floor: 2, roomType: 'classroom', capacity: 20 },
      { roomNumber: '202', name: '207-202', floor: 2, roomType: 'classroom', capacity: 35 },
    ],
  },
  {
    code: 'ENGINEERING',
    buildingNumber: '460',
    name: '460 Engineering',
    rooms: [
      { roomNumber: '201', name: '460-201', floor: 2, roomType: 'study_space', capacity: 30 },
      { roomNumber: '202', name: '460-202', floor: 2, roomType: 'classroom', capacity: 30 },
      { roomNumber: '301', name: '460-301', floor: 3, roomType: 'classroom', capacity: 40 },
      { roomNumber: '302', name: '460-302', floor: 3, roomType: 'classroom', capacity: 25 },
      { roomNumber: '303', name: '460-303', floor: 3, roomType: 'classroom', capacity: 25 },
    ],
  },
  {
    code: 'BUSINESS',
    buildingNumber: '260',
    name: '260 OGGB Business School',
    rooms: [
      { roomNumber: 'G01', name: '260-G01', floor: 0, roomType: 'study_space', capacity: 60 },
      { roomNumber: 'G02', name: '260-G02', floor: 0, roomType: 'classroom', capacity: 80 },
      { roomNumber: '101', name: '260-101', floor: 1, roomType: 'classroom', capacity: 40 },
      { roomNumber: '201', name: '260-201', floor: 2, roomType: 'classroom', capacity: 20 },
      { roomNumber: '202', name: '260-202', floor: 2, roomType: 'classroom', capacity: 50 },
    ],
  },
];

// ─────────────────────────────────────────────────────────────
// Main
// ─────────────────────────────────────────────────────────────

async function seed() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('❌  MONGODB_URI not set in .env');
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.info('✅  Connected to MongoDB');

  // Clear existing data
  await Classroom.deleteMany({});
  await Building.deleteMany({});
  console.info('🗑️   Cleared existing Buildings and Classrooms');

  // Insert buildings then classrooms
  for (const entry of SEED_DATA) {
    const building = await Building.create({
      code: entry.code,
      buildingNumber: entry.buildingNumber,
      name: entry.name,
    });

    const classrooms = entry.rooms.map((r) => ({
      building: building._id,
      roomNumber: r.roomNumber,
      name: r.name,
      floor: r.floor,
      roomType: r.roomType,
      capacity: r.capacity,
      isAvailable: true,
    }));

    await Classroom.insertMany(classrooms);
    console.info(`  🏛️  ${building.name} — ${classrooms.length} rooms inserted`);
  }

  console.info('\n🌱  Seed complete!');
  await mongoose.disconnect();
  process.exit(0);
}

seed().catch((err) => {
  console.error('❌  Seed failed:', err);
  process.exit(1);
});
