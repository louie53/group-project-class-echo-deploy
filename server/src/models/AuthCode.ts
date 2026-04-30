import mongoose, { Document, Schema } from 'mongoose';

export interface IAuthCode extends Document {
  email: string;
  codeHash: string;
  expiresAt: Date;
  consumedAt?: Date;
  attempts: number;
  lastSentAt: Date;
  createdAt: Date;
}

const AuthCodeSchema = new Schema<IAuthCode>({
  email: { type: String, required: true, unique: true, lowercase: true, trim: true },
  codeHash: { type: String, required: true },
  expiresAt: { type: Date, required: true },
  consumedAt: { type: Date },
  attempts: { type: Number, default: 0 },
  lastSentAt: { type: Date, required: true },
  createdAt: { type: Date, default: Date.now },
});

AuthCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export default mongoose.model<IAuthCode>('AuthCode', AuthCodeSchema);
