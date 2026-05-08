import { useEffect, useState, useCallback } from 'react';
import type { Socket } from 'socket.io-client';
import type { ChatMessage } from '../types/chatMessage';
import { logger } from '../utils/logger';

export const useChat = (socket: Socket | null) => {
  // console.log(socket);
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [pendingMessage, setPendingMessage] = useState<null | {
    messageId: string;
    content: string;
    moderation: any;
  }>(null);

  const [isSending, setIsSending] = useState(false);

  useEffect(() => {
    if (!socket) {
      logger.warn('useChat', 'Socket is null');
      return;
    }

    logger.info('useChat', 'Attaching socket listeners');

    const handleHistory = (history: ChatMessage[]) => {
      setMessages(history);
    };

    const handleMessage = (message: ChatMessage) => {
      setMessages((prev) => [...prev, message]);
      setIsSending(false);
    };

    const handleWarn = (data: any) => {
      logger.warn('useChat', 'Message requires confirmation');
      setPendingMessage(data.payload);
      setIsSending(false);
    };

    const handleError = (err: { message: string }) => {
      logger.error('useChat', `Chat error: ${err.message}`);
      setIsSending(false);
    };

    socket.on('chat:history', handleHistory);
    socket.on('chat:message', handleMessage);
    socket.on('chat:warn', handleWarn);
    socket.on('chat:error', handleError);

    return () => {
      socket.off('chat:history', handleHistory);
      socket.off('chat:message', handleMessage);
      socket.off('chat:warn', handleWarn);
      socket.off('chat:error', handleError);
    };
  }, [socket]);

  const sendMessage = useCallback(
    (content: string) => {
      if (!socket) return;
      if (!content.trim()) return;
      if (isSending) return;

      setIsSending(true);

      socket.emit('chat:preview-send', { content });
    },
    [socket, isSending]
  );

  const forceSend = useCallback(() => {
    if (!socket || !pendingMessage) return;

    setIsSending(true);

    socket.emit('chat:force-send', pendingMessage);
    setPendingMessage(null);
  }, [socket, pendingMessage]);

  const cancelPending = useCallback(() => {
    setPendingMessage(null);
  }, []);

  return {
    messages,
    sendMessage,
    pendingMessage,
    forceSend,
    cancelPending,
    isSending,
  };
};
