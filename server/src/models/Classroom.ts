import mongoose, { Schema, Document, Types } from 'mongoose';

import { ClassroomType } from '../types';

export interface IClassroom extends ClassroomType, Document {}

const ClassroomSchema: Schema = new Schema(
  {
    building: {
      type: Schema.Types.ObjectId,
      ref: 'Building',
      required: true,
      index: true,
    },
    roomNumber: { type: String, required: true, trim: true },
    name:       { type: String, required: true, trim: true },
    floor:      { type: Number, required: true },
    roomType:   {
      type: String,
      enum: ['lecture_hall', 'tutorial', 'lab', 'seminar', 'studio', 'other'],
      default: 'other',
    },
    capacity:    { type: Number, required: true, min: 1 },
    isAvailable: { type: Boolean, default: true },
  },
  { timestamps: true }
);

// Compound index: room numbers must be unique within the same building
ClassroomSchema.index({ building: 1, roomNumber: 1 }, { unique: true });

export default mongoose.model<IClassroom>('Classroom', ClassroomSchema);
