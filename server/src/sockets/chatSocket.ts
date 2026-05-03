import type { Socket, Namespace } from 'socket.io';
import { findCurrentClassroom, classroomBroadcastName } from './roomState';
import { logger } from '../utils/logger';
import { ChatMessage } from '../types/chatMessage';
import { saveMessage, getRecentMessages } from '../services/chatService';

// Handles chat-related events for a connected socket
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
        `Failed to load chat history for classroom ${classroomId}: ${error instanceof Error ? error.message : String(error)}`
      );

      socket.emit('chat:error', {
        message: 'Failed to load chat history',
      });
    }
  });

  socket.on('chat:send', async (payload) => {
    const content = typeof payload?.content === 'string' ? payload.content : '';
    const user = socket.data.user;

    // Guard: user must exist (should be set by auth middleware)
    if (!user) {
      socket.emit('chat:error', { message: 'Unauthorized' });
      return;
    }

    // Find current classroom
    const classroomId = findCurrentClassroom(socket);

    if (!classroomId) {
      socket.emit('chat:error', {
        message: 'You must join a classroom before sending messages',
      });
      return;
    }

    // Basic validation
    const trimmed = typeof content === 'string' ? content.trim() : '';

    if (!trimmed) {
      socket.emit('chat:error', {
        message: 'Message cannot be empty',
      });
      return;
    }

    const now = new Date();

    const message: ChatMessage = {
      userId: user._id.toString(),
      avatar: user.avatar,
      name: user.name,
      content: trimmed.slice(0, 500),
      createdAt: now.toISOString(), //for client, we use ISO string; DB will store as Date
    };

    try {
      // Save to DB
      await saveMessage({
        classroomId,
        userId: message.userId,
        name: message.name,
        avatar: message.avatar,
        content: message.content,
        createdAt: now, // DB uses Date
      });

      // Log
      logger.info(
        'chatSocket -> chat:send',
        `User ${message.userId} sent message in classroom ${classroomId}`
      );

      // Broadcast to classroom
      namespace.to(classroomBroadcastName(classroomId)).emit('chat:message', message);
    } catch (error) {
      logger.error(
        'chatSocket -> chat:send',
        `Failed to save message for user ${user._id}: ${error instanceof Error ? error.message : String(error)}`
      );

      socket.emit('chat:error', {
        message: 'Failed to send message',
      });
    }
  });
};
