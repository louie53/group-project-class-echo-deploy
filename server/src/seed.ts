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

// ─────────────────────────────────────────────────────────────
// Reference data (mirrors CampusMap.tsx BUILDINGS array)
// code must match the key used in the frontend MAP_OVERLAYS map
// ─────────────────────────────────────────────────────────────

interface RoomSeed {
  roomNumber: string;
  name: string;
  floor: number;
  roomType: 'lecture_hall' | 'tutorial' | 'lab' | 'seminar' | 'studio' | 'other';
  capacity: number;
}

interface BuildingSeed {
  code: string;
  name: string;
  rooms: RoomSeed[];
}

const SEED_DATA: BuildingSeed[] = [
  {
    code: 'CLOCK_TOWER',
    name: 'Clock Tower (Old Arts)',
    rooms: [
      { roomNumber: '101', name: 'Lecture Hall A',   floor: 1, roomType: 'lecture_hall', capacity: 200 },
      { roomNumber: '102', name: 'Tutorial Room B',  floor: 1, roomType: 'tutorial',     capacity: 30  },
      { roomNumber: '201', name: 'Seminar Room',     floor: 2, roomType: 'seminar',       capacity: 40  },
      { roomNumber: '202', name: 'Exhibition Hall',  floor: 2, roomType: 'other',         capacity: 100 },
      { roomNumber: '301', name: 'Conference Suite', floor: 3, roomType: 'seminar',       capacity: 20  },
    ],
  },
  {
    code: 'ARTS_NORTH',
    name: 'Arts North Building',
    rooms: [
      { roomNumber: '101', name: 'Humanities Hall',  floor: 1, roomType: 'lecture_hall', capacity: 120 },
      { roomNumber: '102', name: 'Languages Lab',    floor: 1, roomType: 'lab',          capacity: 40  },
      { roomNumber: '201', name: 'Philosophy Room',  floor: 2, roomType: 'seminar',       capacity: 25  },
      { roomNumber: '202', name: 'History Archive',  floor: 2, roomType: 'other',         capacity: 15  },
    ],
  },
  {
    code: 'SCIENCE',
    name: 'Science Building',
    rooms: [
      { roomNumber: '301', name: 'Physics Lab',        floor: 3, roomType: 'lab', capacity: 40 },
      { roomNumber: '302', name: 'Chemistry Lab',      floor: 3, roomType: 'lab', capacity: 40 },
      { roomNumber: '303', name: 'Biology Lab',        floor: 3, roomType: 'lab', capacity: 40 },
      { roomNumber: '401', name: 'Research Hub',       floor: 4, roomType: 'other',       capacity: 20 },
      { roomNumber: '402', name: 'Computer Lab',       floor: 4, roomType: 'lab',          capacity: 50 },
      { roomNumber: '403', name: 'Data Science Suite', floor: 4, roomType: 'lab',          capacity: 30 },
    ],
  },
  {
    code: 'LIBRARY',
    name: 'Kate Edger Library',
    rooms: [
      { roomNumber: 'L1-01', name: 'Silent Study',       floor: 1, roomType: 'other', capacity: 150 },
      { roomNumber: 'L2-01', name: 'Group Study A',      floor: 2, roomType: 'other', capacity: 20  },
      { roomNumber: 'L2-02', name: 'Group Study B',      floor: 2, roomType: 'other', capacity: 20  },
      { roomNumber: 'L3-01', name: 'Special Collections',floor: 3, roomType: 'other', capacity: 10  },
      { roomNumber: 'L4-01', name: 'Postgrad Suite',     floor: 4, roomType: 'other', capacity: 30  },
    ],
  },
  {
    code: 'REC_CENTRE',
    name: 'Recreation Centre',
    rooms: [
      { roomNumber: 'G01', name: 'Main Hall',      floor: 0, roomType: 'other', capacity: 300 },
      { roomNumber: 'G02', name: 'Fitness Studio', floor: 0, roomType: 'studio', capacity: 40 },
      { roomNumber: '101', name: 'Squash Courts',  floor: 1, roomType: 'other',  capacity: 4  },
      { roomNumber: '102', name: 'Meeting Room A', floor: 1, roomType: 'seminar', capacity: 15 },
    ],
  },
  {
    code: 'ARTS_SOUTH',
    name: 'Arts South',
    rooms: [
      { roomNumber: '101', name: 'Drawing Studio',     floor: 1, roomType: 'studio', capacity: 30 },
      { roomNumber: '102', name: 'Painting Room',      floor: 1, roomType: 'studio', capacity: 25 },
      { roomNumber: '201', name: 'Sculpture Workshop', floor: 2, roomType: 'studio', capacity: 20 },
      { roomNumber: '202', name: 'Digital Media Lab',  floor: 2, roomType: 'lab',    capacity: 35 },
    ],
  },
  {
    code: 'ENGINEERING',
    name: 'Engineering Block',
    rooms: [
      { roomNumber: '201', name: 'Workshop A',      floor: 2, roomType: 'lab',   capacity: 30 },
      { roomNumber: '202', name: 'Workshop B',      floor: 2, roomType: 'lab',   capacity: 30 },
      { roomNumber: '301', name: 'CAD Lab',         floor: 3, roomType: 'lab',   capacity: 40 },
      { roomNumber: '302', name: 'Robotics Lab',    floor: 3, roomType: 'lab',   capacity: 25 },
      { roomNumber: '303', name: 'Electronics Room',floor: 3, roomType: 'lab',   capacity: 25 },
    ],
  },
  {
    code: 'BUSINESS',
    name: 'Business School',
    rooms: [
      { roomNumber: 'G01', name: 'Trading Room',    floor: 0, roomType: 'lab',          capacity: 60  },
      { roomNumber: 'G02', name: 'Case Study Hall', floor: 0, roomType: 'lecture_hall', capacity: 80  },
      { roomNumber: '101', name: 'Finance Lab',     floor: 1, roomType: 'lab',          capacity: 40  },
      { roomNumber: '201', name: 'Boardroom Suite', floor: 2, roomType: 'seminar',       capacity: 20  },
      { roomNumber: '202', name: 'Innovation Hub',  floor: 2, roomType: 'other',         capacity: 50  },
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
  console.log('✅  Connected to MongoDB');

  // Clear existing data
  await Classroom.deleteMany({});
  await Building.deleteMany({});
  console.log('🗑️   Cleared existing Buildings and Classrooms');

  // Insert buildings then classrooms
  for (const entry of SEED_DATA) {
    const building = await Building.create({ code: entry.code, name: entry.name });

    const classrooms = entry.rooms.map((r) => ({
      building:    building._id,
      roomNumber:  r.roomNumber,
      name:        r.name,
      floor:       r.floor,
      roomType:    r.roomType,
      capacity:    r.capacity,
      isAvailable: true,
    }));

    await Classroom.insertMany(classrooms);
    console.log(`  🏛️  ${building.name} — ${classrooms.length} rooms inserted`);
  }

  console.log('\n🌱  Seed complete!');
  await mongoose.disconnect();
  process.exit(0);
}

seed().catch((err) => {
  console.error('❌  Seed failed:', err);
  process.exit(1);
});
