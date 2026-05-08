import { useEffect, useState, useCallback } from 'react';
import type { Socket } from 'socket.io-client';
import type { ChatMessage } from '../types/chatMessage';
import { logger } from '../utils/logger';

export const useChat = (socket: Socket | null, classroomId?: string) => {
  // console.log(socket);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [pendingMessage, setPendingMessage] = useState<null | {
    messageId: string;
    content: string;
  }>(null);

  const [isSending, setIsSending] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);

  // Reset chat state when classroom changes
    useEffect(() => {
    setMessages([]);
    setPendingMessage(null);
    setIsBlocked(false);
    setIsSending(false);
  }, [classroomId]);

  useEffect(() => {
    if (!socket) {
      logger.warn('useChat', 'Socket is null');
      return;
    }

    logger.info('useChat', 'Attaching socket listeners');

    const handleMessage = (message: ChatMessage) => {
      setMessages((prev) => [...prev, message]);

      setIsSending(false);

      setPendingMessage(null);
      setIsBlocked(false);
    };

    const handleWarn = (data: {
      payload: {
        messageId: string;
        content: string;
      };
    }) => {
      logger.warn('useChat', 'Message requires confirmation');

      setPendingMessage({
        messageId: data.payload.messageId,
        content: data.payload.content,
      });

      setIsBlocked(false);
      setIsSending(false);
    };

    const handleBlock = (data: {
      payload: {
        messageId?: string;
        content: string;
      };
    }) => {
      logger.warn('useChat', 'Message blocked by moderation');

      setPendingMessage({
        messageId: data.payload.messageId ?? '',
        content: data.payload.content,
      });

      setIsBlocked(true);
      setIsSending(false);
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

      setIsBlocked(false);

      socket.emit('chat:preview-send', { content });
    },
    [socket, isSending]
  );

  const forceSend = useCallback(() => {
    if (!socket || !pendingMessage) return;

    setIsSending(true);

    socket.emit('chat:force-send', {
      messageId: pendingMessage.messageId,
    });

    setPendingMessage(null);
    setIsBlocked(false);
  }, [socket, pendingMessage]);

  const cancelPending = useCallback(() => {
    setPendingMessage(null);
    setIsBlocked(false);
  }, []);

  return {
    messages,
    sendMessage,
    pendingMessage,
    forceSend,
    cancelPending,
    isSending,
    isBlocked,
  };
};