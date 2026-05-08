import type { Socket, Namespace } from 'socket.io';
import { findCurrentClassroom, classroomBroadcastName } from './roomState';
import { logger } from '../utils/logger';
import { ChatMessage } from '../types/chatMessage';
import { saveMessage, getRecentMessages } from '../services/chatService';
import { moderateMessage } from '../services/moderationService';

export const registerChatHandlers = (socket: Socket, namespace: Namespace): void => {
  socket.on('chat:load', async () => {
    const classroomId = findCurrentClassroom(socket);

    if (!classroomId) {
      socket.emit('chat:error', {
        message: 'You must join a classroom first',
      });
      return;
    }

    try {
      const messages = await getRecentMessages(classroomId);
      socket.emit('chat:history', messages.reverse());
    } catch (error) {
      logger.error(
        'chatSocket -> chat:load',
        `Failed to load chat history for classroom ${classroomId}: ${
          error instanceof Error ? error.message : String(error)
        }`
      );

      socket.emit('chat:error', {
        message: 'Failed to load chat history',
      });
    }
  });

  socket.on('chat:send', async (payload) => {
    const content = typeof payload?.content === 'string' ? payload.content : '';
    const user = socket.data.user;

    if (!user) {
      socket.emit('chat:error', { message: 'Unauthorized' });
      return;
    }

    const classroomId = findCurrentClassroom(socket);

    if (!classroomId) {
      socket.emit('chat:error', {
        message: 'You must join a classroom before sending messages',
      });
      return;
    }

    const trimmed = typeof content === 'string' ? content.trim() : '';

    if (!trimmed) {
      socket.emit('chat:error', {
        message: 'Message cannot be empty',
      });
      return;
    }

    const safeContent = trimmed.slice(0, 500);

    try {
      // 1. moderation
      const moderation = await moderateMessage(safeContent);

      const now = new Date();

      const message: ChatMessage = {
        userId: user._id.toString(),
        avatar: user.avatar,
        name: user.name,
        content: safeContent,
        createdAt: now.toISOString(),
        moderation,
      };

      // 2. Always DB save
      await saveMessage({
        classroomId,
        userId: message.userId,
        name: message.name,
        avatar: message.avatar,
        content: message.content,
        createdAt: now,
        moderation: message.moderation,
      });

      // 3. flagged == flase, broadcast. flagged == true, block + log
      if (moderation.flagged) {
        logger.warn(
          'chatSocket -> moderation:block',
          `Blocked message from user ${user._id} in classroom ${classroomId}`
        );

        socket.emit('chat:error', {
          message: 'Message blocked by moderation',
        });

        return;
      }

      logger.info(
        'chatSocket -> chat:send',
        `User ${message.userId} sent message in classroom ${classroomId}`
      );

      // 4. broadcast
      namespace.to(classroomBroadcastName(classroomId)).emit('chat:message', message);
    } catch (error) {
      logger.error(
        'chatSocket -> chat:send',
        `Failed to process message for user ${user._id}: ${
          error instanceof Error ? error.message : String(error)
        }`
      );

      socket.emit('chat:error', {
        message: 'Failed to send message',
      });
    }
  });
};
