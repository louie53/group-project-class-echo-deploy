import { useState, useRef, useEffect } from 'react';
import { MessageCircle, Send } from './icons/PixelIcons';
import type { ChatMessage } from '../types/chatMessage';

interface RealtimeChatProps {
  messages: ChatMessage[];
  onSendMessage: (content: string) => void;
  currentUserId: string;
}

const formatTimestamp = (ts: string): string => {
  const date = new Date(ts);
  // 24-hour HH:MM in brackets to match the cartoon-game card aesthetic.
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');
  return `[${hh}:${mm}]`;
};

const RealtimeChat: React.FC<RealtimeChatProps> = ({ messages, onSendMessage, currentUserId }) => {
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
    <div
      className="flex flex-col h-full bg-[var(--bg)]"
      // Mirror FocusTimer's `.sdv-sidebar` cross-grid texture so left and
      // right panels share the same parchment surface treatment.
      style={{
        backgroundImage: `
          repeating-linear-gradient(
            90deg,
            transparent,
            transparent 23px,
            rgba(180, 120, 40, 0.06) 23px,
            rgba(180, 120, 40, 0.06) 24px
          ),
          repeating-linear-gradient(
            180deg,
            transparent,
            transparent 55px,
            rgba(180, 120, 40, 0.04) 55px,
            rgba(180, 120, 40, 0.04) 56px
          )
        `,
      }}
    >
      {/* Messages */}
      <div className="flex-1 overflow-y-auto pt-3.5 px-3 pb-3 flex flex-col gap-2">
        {messages.length === 0 && (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 text-[var(--ink-light)]">
            <MessageCircle size={28} className="opacity-40" />
            <p className="font-['Press_Start_2P'] text-[10px] m-0">No messages yet</p>
            <p className="text-[10px] m-0">Say hi to your classmates!</p>
          </div>
        )}

        {messages.map((msg, index) => {
          const isOwn = msg.userId === currentUserId;

          // Card-style row: avatar on the left, name + timestamp on the
          // first text line, message body wrapping below. Own messages
          // get a slight gold tint to distinguish them without breaking
          // the left-aligned vertical flow.
          return (
            <div
              key={`${msg.userId}-${msg.createdAt}-${index}`}
              className={`flex gap-2 p-2 rounded-md border-2 shadow-[2px_2px_0_0_var(--shadow)] ${
                isOwn
                  ? 'bg-[var(--gold-mid)]/15 border-[var(--gold-mid)]'
                  : 'bg-[var(--bg-panel)] border-[var(--border)]'
              }`}
            >
              <img
                src={msg.avatar}
                alt={`${msg.name}'s avatar`}
                className="w-10 h-10 rounded-none object-cover flex-shrink-0 bg-[var(--bg)] border-2 border-[var(--border)] [image-rendering:pixelated]"
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-baseline gap-2 mb-0.5">
                  <span className="text-sm font-bold text-[var(--ink)] truncate">
                    {msg.name}
                    {isOwn && ' (You)'}
                  </span>
                  <span className="text-[11px] text-[var(--ink-light)] ml-auto shrink-0">
                    {formatTimestamp(msg.createdAt)}
                  </span>
                </div>
                <div className="text-sm text-[var(--ink)] break-words leading-snug">
                  {msg.content}
                </div>
              </div>
            </div>
          );
        })}

        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="flex gap-2 p-3 border-t-2 border-[var(--border)] bg-[var(--bg-panel)]"
      >
        <input
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          placeholder="Type a message..."
          className="flex-1 px-3 py-2 rounded-md border-2 border-[var(--border)] text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--gold-mid)] transition-shadow bg-[var(--bg)]"
        />

        <button
          type="submit"
          disabled={!inputValue.trim()}
          className="flex items-center justify-center w-9 h-9 bg-[var(--gold-mid)] text-white rounded-md cursor-pointer border-2 border-[var(--shadow)] shadow-[2px_2px_0_0_var(--shadow)] hover:bg-[var(--gold-lo)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0_0_var(--shadow)] transition-[transform,box-shadow,background-color] duration-75 disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none disabled:translate-x-0 disabled:translate-y-0"
        >
          <Send size={16} />
        </button>
      </form>
    </div>
  );
};

export default RealtimeChat;
