export interface FocusSession {
  goalText: string;
  feelingText: string;
  durationMinutes: number;
  elapsedSeconds: number;
  isRunning: boolean;
}

export interface RoomUser {
  id: string;
  nickname: string;
  avatarUrl: string;
  nationality?: string;
  major?: string;
  goal?: string;
  feeling?: string;
}

export interface ChatMessage {
  id: string;
  senderId: string;
  senderName: string;
  content: string;
  timestamp: number;
}
