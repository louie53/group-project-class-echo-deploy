import { useState, useRef, useEffect } from 'react';
import { MessageCircle, Send } from 'lucide-react';
import type { ChatMessage } from '../types/chatMessage';

interface RealtimeChatProps {
  messages: ChatMessage[];
  onSendMessage: (content: string) => void;
  currentUserId: string;
}

const formatTimestamp = (ts: string): string => {
  const date = new Date(ts);
  return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
};

const RealtimeChat: React.FC<RealtimeChatProps> = ({
  messages,
  onSendMessage,
  currentUserId,
}) => {
  const [inputValue, setInputValue] = useState('');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = inputValue.trim();
    if (!trimmed) return;
    onSendMessage(trimmed);
    setInputValue('');
  };

  return (
    <div className="flex flex-col h-full bg-white border-l border-gray-200">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100">
        <MessageCircle size={18} className="text-green-500" />
        <h2 className="text-sm font-semibold text-gray-800 m-0">Room Chat</h2>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 flex flex-col gap-2">
        {messages.length === 0 && (
          <div className="flex-1 flex flex-col items-center justify-center gap-1 text-gray-400">
            <MessageCircle size={28} className="opacity-40" />
            <p className="text-xs m-0">No messages yet</p>
            <p className="text-[10px] m-0">Say hi to your classmates!</p>
          </div>
        )}

        {messages.map((msg, index) => {
          const isOwn = msg.userId === currentUserId;

          return (
            <div
              key={`${msg.userId}-${msg.createdAt}-${index}`}
              className={`flex gap-2 ${isOwn ? 'justify-end' : 'justify-start'}`}
            >
              {!isOwn && (
                <img
                  src={msg.avatar}
                  alt={`${msg.name}'s avatar`}
                  className="w-7 h-7 rounded-full object-cover flex-shrink-0 mt-4"
                />
              )}

              <div className={`flex flex-col max-w-[85%] ${isOwn ? 'items-end' : 'items-start'}`}>
                <div className="flex items-center gap-1.5 mb-0.5">
                  <span className="text-[10px] font-medium text-gray-500">
                    {msg.name}
                  </span>
                  <span className="text-[10px] text-gray-300">
                    {formatTimestamp(msg.createdAt)}
                  </span>
                </div>

                <div
                  className={`px-3 py-1.5 rounded-xl text-sm break-words ${isOwn
                      ? 'bg-blue-600 text-white rounded-br-sm'
                      : 'bg-gray-100 text-gray-800 rounded-bl-sm'
                    }`}
                >
                  {msg.content}
                </div>
              </div>

              {isOwn && (
                <img
                  src={msg.avatar}
                  alt={`${msg.name}'s avatar`}
                  className="w-7 h-7 rounded-full object-cover flex-shrink-0 mt-4"
                />
              )}
            </div>
          );
        })}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="flex gap-2 p-3 border-t border-gray-100">
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="Type a message..."
          className="flex-1 px-3 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-gray-50"
        />

        <button
          type="submit"
          disabled={!inputValue.trim()}
          className="flex items-center justify-center w-9 h-9 bg-blue-600 text-white rounded-lg cursor-pointer border-none hover:bg-blue-700 transition-colors disabled:opacity-40 disabled:cursor-not-allowed"
        >
          <Send size={16} />
        </button>
      </form>
    </div>
  );
};

export default RealtimeChat;