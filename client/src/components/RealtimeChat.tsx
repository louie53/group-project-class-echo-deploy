import { useState, useRef, useEffect, useCallback, useLayoutEffect } from 'react';
import { MessageCircle, Send } from './icons/PixelIcons';
import type { ChatMessage } from '../types/chatMessage';
import { resolveProfileAvatar } from '../constants/profileAvatars';

interface PendingMessage {
  messageId?: string;
  content: string;
}

interface RealtimeChatProps {
  classroomId?: string;
  messages: ChatMessage[];
  onSendMessage: (content: string) => void;
  currentUserId: string;
  pendingMessage: PendingMessage | null;
  onForceSend: () => void;
  onCancelPending: () => void;
  isSending: boolean;
  isBlocked: boolean;
}

const formatTimestamp = (ts: string): string => {
  const date = new Date(ts);

  // 24-hour HH:MM in brackets to match the cartoon-game card aesthetic.
  const hh = String(date.getHours()).padStart(2, '0');
  const mm = String(date.getMinutes()).padStart(2, '0');

  return `[${hh}:${mm}]`;
};

const RealtimeChat: React.FC<RealtimeChatProps> = ({
  classroomId,
  messages,
  onSendMessage,
  currentUserId,
  pendingMessage,
  onForceSend,
  onCancelPending,
  isSending,
  isBlocked,
}) => {
  const [inputValue, setInputValue] = useState('');
  const [submittedMessage, setSubmittedMessage] = useState<string | null>(null);
  const [visibleMessages, setVisibleMessages] = useState<ChatMessage[]>(messages);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const staleMessagesRef = useRef<ChatMessage[] | null>(null);

  useLayoutEffect(() => {
    if (!classroomId) return;

    staleMessagesRef.current = messages;

    // This reset must happen before paint to prevent old classroom messages
    // from briefly flashing when switching classrooms.
    setVisibleMessages([]);
    setInputValue('');
    setSubmittedMessage(null);

    // We intentionally only depend on classroomId.
    // `messages` is captured here as the stale message list for the previous room.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [classroomId]);

  useEffect(() => {
    if (staleMessagesRef.current === messages) return;

    staleMessagesRef.current = null;

    const frameId = requestAnimationFrame(() => {
      setVisibleMessages(messages);
    });

    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [messages]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [visibleMessages]);

  // Clear input only after the submitted message is actually accepted
  // and added to the chat messages.
  useEffect(() => {
    if (!submittedMessage) return;
    if (pendingMessage) return;
    if (isSending) return;

    const wasAccepted = visibleMessages.some((message) => {
      return message.userId === currentUserId && message.content === submittedMessage;
    });

    if (!wasAccepted) return;

    const frameId = requestAnimationFrame(() => {
      setInputValue('');
      setSubmittedMessage(null);
      inputRef.current?.focus();
    });

    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [visibleMessages, submittedMessage, pendingMessage, isSending, currentUserId]);

  const handleEditPendingMessage = useCallback(() => {
    if (!pendingMessage) return;

    setInputValue(pendingMessage.content);
    setSubmittedMessage(null);
    onCancelPending();

    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
  }, [pendingMessage, onCancelPending]);

  // When the moderation UI is open, pressing Enter triggers Edit.
  useEffect(() => {
    if (!pendingMessage) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key !== 'Enter') return;

      e.preventDefault();
      handleEditPendingMessage();
    };

    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [pendingMessage, handleEditPendingMessage]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    // prevent sending while moderation warning/block UI is open
    if (pendingMessage) return;

    const trimmed = inputValue.trim();

    // prevent sending while already sending
    if (!trimmed || isSending) return;

    setSubmittedMessage(trimmed);
    onSendMessage(trimmed);

    requestAnimationFrame(() => {
      inputRef.current?.focus();
    });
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
        {visibleMessages.length === 0 && (
          <div className="flex-1 flex flex-col items-center justify-center gap-2 text-[var(--ink-light)]">
            <MessageCircle size={28} className="opacity-40" />

            <p className="font-['Press_Start_2P'] text-[10px] m-0">No messages yet</p>

            <p className="text-[10px] m-0">Say hi to your classmates!</p>
          </div>
        )}

        {visibleMessages.map((msg, index) => {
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
                src={resolveProfileAvatar(msg.avatar)}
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

      {/* Sending status */}
      {isSending && !pendingMessage && (
        <div
          className="mx-3 mb-2 px-3 py-2 rounded-md border-2"
          style={{
            background: 'var(--bg-panel)',
            borderColor: 'var(--border)',
            boxShadow: '2px 2px 0 var(--shadow)',
            fontSize: '11px',
            color: 'var(--ink-light)',
          }}
        >
          Sending...
        </div>
      )}

      {/* Warning moderation UI */}
      {pendingMessage && !isBlocked && (
        <div
          className="mx-3 mb-2 p-3 rounded-md border-2"
          style={{
            background: '#fff3c4',
            borderColor: '#9a5a12',
            boxShadow: '2px 2px 0 var(--shadow)',
          }}
        >
          <div className="flex gap-2 items-start">
            <div style={{ fontSize: '16px' }}>⚠️</div>

            <div className="flex-1">
              <div
                style={{
                  fontFamily: "'Press Start 2P', monospace",
                  fontSize: '8px',
                  color: 'var(--ink)',
                  marginBottom: '6px',
                }}
              >
                Inappropriate message?
              </div>

              <div
                style={{
                  fontSize: '11px',
                  color: 'var(--ink-light)',
                  marginBottom: '8px',
                }}
              >
                This message may be inappropriate. Press Enter to edit it, or click Send anyway to
                send it.
              </div>

              <div
                style={{
                  background: 'var(--bg-panel)',
                  border: '2px solid #c08a30',
                  padding: '6px',
                  fontSize: '11px',
                  color: 'var(--ink)',
                  marginBottom: '8px',
                  wordBreak: 'break-word',
                }}
              >
                “{pendingMessage.content}”
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleEditPendingMessage}
                  style={{
                    padding: '6px 10px',
                    fontSize: '11px',
                    border: '2px solid var(--border)',
                    background: 'var(--bg-panel)',
                    boxShadow: '2px 2px 0 var(--shadow)',
                    cursor: 'pointer',
                  }}
                >
                  Edit
                </button>

                <button
                  type="button"
                  onClick={onForceSend}
                  disabled={isSending}
                  style={{
                    padding: '6px 10px',
                    fontSize: '11px',
                    border: '2px solid var(--shadow)',
                    background: 'var(--red-btn)',
                    color: 'white',
                    boxShadow: '2px 2px 0 var(--shadow)',
                    opacity: isSending ? 0.4 : 1,
                    cursor: isSending ? 'not-allowed' : 'pointer',
                  }}
                >
                  Send anyway
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Blocked moderation UI */}
      {pendingMessage && isBlocked && (
        <div
          className="mx-3 mb-2 p-3 rounded-md border-2"
          style={{
            background: '#ffd7d7',
            borderColor: '#b42318',
            boxShadow: '2px 2px 0 var(--shadow)',
          }}
        >
          <div className="flex gap-2 items-start">
            <div style={{ fontSize: '16px' }}>⛔</div>

            <div className="flex-1">
              <div
                style={{
                  fontFamily: "'Press Start 2P', monospace",
                  fontSize: '8px',
                  color: 'var(--ink)',
                  marginBottom: '6px',
                }}
              >
                Message blocked
              </div>

              <div
                style={{
                  fontSize: '11px',
                  color: 'var(--ink-light)',
                  marginBottom: '8px',
                }}
              >
                This message was blocked because it may be inappropriate. Press Enter to edit.
              </div>

              <div
                style={{
                  background: 'var(--bg-panel)',
                  border: '2px solid #d92d20',
                  padding: '6px',
                  fontSize: '11px',
                  color: 'var(--ink)',
                  marginBottom: '8px',
                  wordBreak: 'break-word',
                }}
              >
                “{pendingMessage.content}”
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleEditPendingMessage}
                  style={{
                    padding: '6px 10px',
                    fontSize: '11px',
                    border: '2px solid var(--border)',
                    background: 'var(--bg-panel)',
                    boxShadow: '2px 2px 0 var(--shadow)',
                    cursor: 'pointer',
                  }}
                >
                  Edit
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Input */}
      <form
        onSubmit={handleSubmit}
        className="flex gap-2 p-3 border-t-2 border-[var(--border)] bg-[var(--bg-panel)]"
      >
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          onChange={(e) => setInputValue(e.target.value)}
          disabled={isSending || !!pendingMessage}
          placeholder="Type a message..."
          className="flex-1 px-3 py-2 rounded-md border-2 border-[var(--border)] text-sm text-[var(--ink)] outline-none focus:ring-2 focus:ring-[var(--gold-mid)] transition-shadow bg-[var(--bg)] disabled:opacity-60 disabled:cursor-not-allowed"
        />

        <button
          type="submit"
          disabled={!inputValue.trim() || isSending || !!pendingMessage}
          className="flex items-center justify-center w-9 h-9 bg-[var(--gold-mid)] text-white rounded-md cursor-pointer border-2 border-[var(--shadow)] shadow-[2px_2px_0_0_var(--shadow)] hover:bg-[var(--gold-lo)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0_0_var(--shadow)] transition-[transform,box-shadow,background-color] duration-75 disabled:opacity-40 disabled:cursor-not-allowed disabled:shadow-none disabled:translate-x-0 disabled:translate-y-0"
        >
          <Send size={16} />
        </button>
      </form>
    </div>
  );
};

export default RealtimeChat;
