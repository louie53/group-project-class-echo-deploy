import { useState, useCallback } from 'react';
import FocusTimer from '../components/FocusTimer';
import DynamicDisplay from '../components/DynamicDisplay';
import RealtimeChat from '../components/RealtimeChat';
import type { FocusSession, RoomUser, ChatMessage } from '../types';

// Mock data for MVP — will be replaced by Socket.io real-time data
const MOCK_USERS: RoomUser[] = [
  {
    id: '1',
    nickname: 'Alice',
    avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Alice&backgroundColor=b6e3f4',
    major: 'Computer Science',
    goal: 'Reviewing COMPSCI 235 notes',
    feeling: 'Feeling productive today!',
  },
  {
    id: '2',
    nickname: 'Bob',
    avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Bob&backgroundColor=ffdfbf',
    major: 'Data Science',
    goal: 'Working on assignment 3',
    feeling: 'Need more coffee...',
  },
  {
    id: '3',
    nickname: 'Charlie',
    avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Charlie&backgroundColor=c0aede',
    nationality: 'NZ',
    goal: 'Studying for midterm',
  },
  {
    id: '4',
    nickname: 'Diana',
    avatarUrl: 'https://api.dicebear.com/7.x/avataaars/svg?seed=Diana&backgroundColor=ffd5dc',
    major: 'Software Engineering',
    feeling: 'Love the sunny weather!',
  },
];

const CURRENT_USER_ID = 'self';

const FocusRoomPage = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [roomUsers] = useState<RoomUser[]>(MOCK_USERS);

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const handleSessionUpdate = useCallback((_session: FocusSession) => {
    // TODO: emit session state to server via Socket.io
  }, []);

  const handleSendMessage = useCallback((content: string) => {
    const newMessage: ChatMessage = {
      id: `msg-${Date.now()}`,
      senderId: CURRENT_USER_ID,
      senderName: 'You',
      content,
      timestamp: Date.now(),
    };
    setMessages((prev) => [...prev, newMessage]);
    // TODO: emit message to server via Socket.io
  }, []);

  return (
    <div className="flex h-[calc(100vh-60px)]">
      {/* Left — Focus Timer */}
      <div className="w-[280px] flex-shrink-0">
        <FocusTimer onSessionUpdate={handleSessionUpdate} />
      </div>

      {/* Center — Dynamic Display */}
      <div className="flex-1 min-w-0">
        <DynamicDisplay roomName="Engineering Building — Room 401" users={roomUsers} />
      </div>

      {/* Right — Realtime Chat */}
      <div className="w-[300px] flex-shrink-0">
        <RealtimeChat
          messages={messages}
          onSendMessage={handleSendMessage}
          currentUserId={CURRENT_USER_ID}
        />
      </div>
    </div>
  );
};

export default FocusRoomPage;
