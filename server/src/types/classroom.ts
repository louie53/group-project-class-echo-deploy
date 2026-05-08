import { Types } from 'mongoose';

export type RoomType =
  | 'lecture_hall'
  | 'tutorial'
  | 'lab'
  | 'seminar'
  | 'studio'
  | 'study_space'
  | 'other';

export interface ClassroomType {
  building: Types.ObjectId;
  roomNumber: string;
  name: string;
  floor: number;
  roomType: RoomType;
  capacity: number;
  isAvailable: boolean;
  createdAt: Date;
  updatedAt: Date;
}
