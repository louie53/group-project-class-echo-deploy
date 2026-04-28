import mongoose, { Schema, Document } from 'mongoose';

import { UserType } from '../types';

export interface IUser extends UserType, Document {}

const ProviderSchema = new Schema(
  {
    emailOtp: {
      enabled: { type: Boolean, default: false },
      linkedAt: { type: Date },
    },
    google: {
      googleId: { type: String },
      linkedAt: { type: Date },
    },
  },
  { _id: false }
);

const UserSchema: Schema = new Schema({
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  role: { type: String, default: 'student' },
  avatar: { type: String, trim: true },
  nationality: { type: String, trim: true },
  major: { type: String, trim: true },
  roomAvatarUrl: { type: String, trim: true },
  providers: {
    type: ProviderSchema,
    required: true,
    default: () => ({ emailOtp: { enabled: false } }),
  },
  createdAt: { type: Date, default: Date.now },
  lastLoginAt: { type: Date, default: Date.now },
});

UserSchema.index({ email: 1 }, { unique: true });
UserSchema.index({ 'providers.google.googleId': 1 }, { unique: true, sparse: true });

export default mongoose.model<IUser>('User', UserSchema);
