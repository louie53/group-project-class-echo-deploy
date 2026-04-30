import mongoose, { Schema, Document } from 'mongoose';

export interface IChatMessage extends Document {
  classroomId: string;
  userId: string;
  name: string;
  avatar?: string;
  content: string;
  createdAt: Date;
}

const ChatMessageSchema: Schema = new Schema(
  {
    classroomId: { type: String, required: true, index: true },
    userId: { type: String, required: true },
    name: { type: String, required: true },
    avatar: { type: String },
    content: { type: String, required: true },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: false } // Disable automatic timestamps since createdAt is managed manually
);

// Index to optimize recent message queries per classroom
ChatMessageSchema.index({ classroomId: 1, createdAt: -1 });

export default mongoose.model<IChatMessage>('ChatMessage', ChatMessageSchema);
