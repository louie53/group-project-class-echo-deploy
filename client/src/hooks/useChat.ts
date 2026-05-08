import { useEffect, useState, useCallback } from 'react';
import type { Socket } from 'socket.io-client';
import type { ChatMessage } from '../types/chatMessage';
import { logger } from '../utils/logger';

export const useChat = (socket: Socket | null) => {
  // console.log(socket);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [pendingMessage, setPendingMessage] = useState<null | {
    content: string;
  }>(null);

  const [isSending, setIsSending] = useState(false);

  const [blockedNotice, setBlockedNotice] = useState<string | null>(null);

  useEffect(() => {
    if (!socket) {
      logger.warn('useChat', 'Socket is null');
      return;
    }

    logger.info('useChat', 'Attaching socket listeners');

    const handleMessage = (message: ChatMessage) => {
      setMessages((prev) => [...prev, message]);
      setIsSending(false);
      setBlockedNotice(null);
    };

    const handleWarn = (data: any) => {
      logger.warn('useChat', 'Message requires confirmation');
      setPendingMessage(data.payload);
      setIsSending(false);
      setBlockedNotice(null);
    };

    const handleBlock = () => {
      logger.warn('useChat', 'Message blocked by moderation');

      setIsSending(false);
      setPendingMessage(null);

      setBlockedNotice(
        'Your message was blocked because it may be inappropriate.'
      );
    };

    const handleError = (err: { message: string }) => {
      logger.error('useChat', `Chat error: ${err.message}`);
      setIsSending(false);
    };

    socket.on('chat:message', handleMessage);
    socket.on('chat:warn', handleWarn);
    socket.on('chat:block', handleBlock);
    socket.on('chat:error', handleError);

    return () => {
      socket.off('chat:message', handleMessage);
      socket.off('chat:warn', handleWarn);
      socket.off('chat:block', handleBlock);
      socket.off('chat:error', handleError);
    };
  }, [socket]);

  const sendMessage = useCallback(
    (content: string) => {
      if (!socket) return;
      if (!content.trim()) return;
      if (isSending) return;

      setIsSending(true);
      setBlockedNotice(null);

      socket.emit('chat:preview-send', { content });
    },
    [socket, isSending]
  );

  const forceSend = useCallback(() => {
    if (!socket || !pendingMessage) return;

    setIsSending(true);
    setBlockedNotice(null);

    socket.emit('chat:force-send', pendingMessage);

    setPendingMessage(null);
  }, [socket, pendingMessage]);

  const cancelPending = useCallback(() => {
    setPendingMessage(null);
  }, []);

  const clearBlockedNotice = useCallback(() => {
    setBlockedNotice(null);
  }, []);

  return {
    messages,
    sendMessage,
    pendingMessage,
    forceSend,
    cancelPending,
    isSending,
    blockedNotice,
    clearBlockedNotice,
  };
};