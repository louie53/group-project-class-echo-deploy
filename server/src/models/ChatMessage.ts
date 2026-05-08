import mongoose, { Schema, Document } from 'mongoose';
import { ModerationResult } from '../types/moderationCategories';

export interface IChatMessage extends Document {
  classroomId: string;
  userId: string;
  name: string;
  avatar?: string;
  content: string;
  createdAt: Date;

  moderation: ModerationResult;
}

const ChatMessageSchema: Schema = new Schema(
  {
    classroomId: { type: String, required: true, index: true },
    userId: { type: String, required: true },
    name: { type: String, required: true },
    avatar: { type: String },
    content: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },

    moderation: {
      flagged: { type: Boolean, required: true },
      categories: { type: Schema.Types.Mixed, required: true },
      scores: { type: Schema.Types.Mixed, required: true },
      action: { type: String, required: true },
      forced: { type: Boolean, default: false },
    },
  },
  { timestamps: false }
);

ChatMessageSchema.index({ classroomId: 1, createdAt: -1 });

export default mongoose.model<IChatMessage>('ChatMessage', ChatMessageSchema);
