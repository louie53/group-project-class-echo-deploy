import mongoose, { Schema, Document } from 'mongoose';

import { BuildingType } from '../types';

export interface IBuilding extends BuildingType, Document {}

const BuildingSchema: Schema = new Schema(
  {
    code: { type: String, required: true, unique: true, uppercase: true, trim: true },
    buildingNumber: { type: String, required: true, unique: true, trim: true },
    name: { type: String, required: true, trim: true },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model<IBuilding>('Building', BuildingSchema);
