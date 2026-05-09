import { Types } from 'mongoose';

// Two room types, one per visual scene (see client/constants/roomScenes.ts).
// Adding a new scene requires adding a new value here AND wiring it in
// the scene registry on both client and server.
export type RoomType = 'classroom' | 'study_space';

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
