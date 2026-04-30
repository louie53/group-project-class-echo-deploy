import { useEffect, useState, useCallback } from 'react';
import type { Socket } from 'socket.io-client';
import type { ChatMessage } from '../types/chatMessage';
import { logger } from '../utils/logger';

export const useChat = (socket: Socket | null) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  useEffect(() => {
    if (!socket) {
      logger.warn('useChat', 'Socket is null');
      return;
    }

    logger.info('useChat', 'Attaching socket listeners');

    const handleHistory = (history: ChatMessage[]) => {
      logger.info('useChat', `History received (${history.length} messages)`);
      setMessages(history);
    };

    const handleMessage = (message: ChatMessage) => {
      logger.info('useChat', `New message from ${message.userId}`);
      setMessages((prev) => [...prev, message]);
    };

    const handleError = (err: { message: string }) => {
      logger.error('useChat', `Chat error: ${err.message}`);
    };

    socket.on('chat:history', handleHistory);
    socket.on('chat:message', handleMessage);
    socket.on('chat:error', handleError);

    return () => {
      logger.info('useChat', 'Detaching socket listeners');

      socket.off('chat:history', handleHistory);
      socket.off('chat:message', handleMessage);
      socket.off('chat:error', handleError);
    };
  }, [socket]);

  const sendMessage = useCallback(
    (content: string) => {
      if (!socket) {
        // logger.warn('useChat', 'sendMessage called but socket is null');
        return;
      }

      if (!content.trim()) {
        logger.warn('useChat', 'Empty message ignored');
        return;
      }

      logger.info('useChat', 'Sending message');

      socket.emit('chat:send', { content });
    },
    [socket]
  );

  return {
    messages,
    sendMessage,
  };
};
