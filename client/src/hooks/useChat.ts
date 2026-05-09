import { useEffect, useState, useCallback, useRef } from 'react';
import type { Socket } from 'socket.io-client';
import type { ChatMessage } from '../types/chatMessage';
import { logger } from '../utils/logger';

interface PendingMessage {
  messageId: string;
  content: string;
}

export const useChat = (socket: Socket | null, classroomId?: string) => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);

  const [pendingMessage, setPendingMessage] = useState<PendingMessage | null>(null);

  const [isSending, setIsSending] = useState(false);

  // Used by UI to determine whether the pending message was blocked
  const [isBlocked, setIsBlocked] = useState(false);

  const [activeClassroomId, setActiveClassroomId] = useState<string | undefined>(classroomId);

  const activeClassroomIdRef = useRef<string | undefined>(classroomId);

  const markClassroomAsActive = useCallback(() => {
    if (activeClassroomIdRef.current === classroomId) return;

    activeClassroomIdRef.current = classroomId;
    setActiveClassroomId(classroomId);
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
      if (activeClassroomIdRef.current !== classroomId) {
        activeClassroomIdRef.current = classroomId;
        setActiveClassroomId(classroomId);
        setMessages([message]);
      } else {
        setMessages((prev) => [...prev, message]);
      }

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

      activeClassroomIdRef.current = classroomId;
      setActiveClassroomId(classroomId);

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

      activeClassroomIdRef.current = classroomId;
      setActiveClassroomId(classroomId);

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
  }, [socket, classroomId]);

  const sendMessage = useCallback(
    (content: string) => {
      if (!socket) return;
      if (!content.trim()) return;
      if (isSending) return;

      markClassroomAsActive();

      setIsSending(true);
      setIsBlocked(false);

      socket.emit('chat:preview-send', { content });
    },
    [socket, isSending, markClassroomAsActive]
  );

  const forceSend = useCallback(() => {
    if (!socket || !pendingMessage) return;

    markClassroomAsActive();

    setIsSending(true);

    socket.emit('chat:force-send', {
      messageId: pendingMessage.messageId,
    });

    setPendingMessage(null);
    setIsBlocked(false);
  }, [socket, pendingMessage, markClassroomAsActive]);

  const cancelPending = useCallback(() => {
    setPendingMessage(null);
    setIsBlocked(false);
  }, []);

  const visibleMessages = activeClassroomId === classroomId ? messages : [];

  const visiblePendingMessage = activeClassroomId === classroomId ? pendingMessage : null;

  return {
    messages: visibleMessages,
    sendMessage,
    pendingMessage: visiblePendingMessage,
    forceSend,
    cancelPending,
    isSending: activeClassroomId === classroomId ? isSending : false,
    isBlocked: activeClassroomId === classroomId ? isBlocked : false,
  };
};
