import ChatMessageModel from '../models/ChatMessage';
import { ModerationResult } from '../types/moderationCategories';

// Data shape for saving a message
interface SaveMessageInput {
  classroomId: string;
  userId: string;
  name: string;
  avatar?: string;
  content: string;
  createdAt: Date;
  moderation: ModerationResult;
}

// Save a chat message to MongoDB
export const saveMessage = async (data: SaveMessageInput) => {
  return ChatMessageModel.create(data);
};

// Get recent messages for a classroom (latest N)
export const getRecentMessages = async (classroomId: string, limit = 50) => {
  return ChatMessageModel.find({ classroomId })
    .sort({ createdAt: -1 }) // latest first
    .limit(limit)
    .lean(); // return plain objects (faster)
};

export const updateMessage = async (
  id: string,
  update: Record<string, unknown>
) => {
  return ChatMessageModel.findByIdAndUpdate(id, update, {
    new: true,
    runValidators: true,
  });
};
