import { ModerationResult } from './moderationCategories';

export interface ChatMessage {
  userId: string;
  avatar: string;
  name: string;
  content: string;
  createdAt: string;

  moderation: ModerationResult;
}
