import type { Socket, Namespace } from 'socket.io';
import { findCurrentClassroom, classroomBroadcastName } from './roomState';
import { logger } from '../utils/logger';
import { ChatMessage } from '../types/chatMessage';
import { saveMessage, getRecentMessages, updateMessage } from '../services/chatService';
import { moderateMessage } from '../services/moderationService';

export const registerChatHandlers = (socket: Socket, namespace: Namespace): void => {

  // preview-send (1st moderation step)
  socket.on('chat:preview-send', async (payload) => {
    const content = typeof payload?.content === 'string' ? payload.content : '';
    const user = socket.data.user;

    // Guard: ensure user exists
    if (!user) {
      socket.emit('chat:error', { message: 'Unauthorized' });
      return;
    }

    const classroomId = findCurrentClassroom(socket);

    // Guard: must join room first
    if (!classroomId) {
      socket.emit('chat:error', {
        message: 'You must join a classroom before sending messages',
      });
      return;
    }

    const trimmed = content.trim();

    // Guard: prevent empty message
    if (!trimmed) {
      socket.emit('chat:error', {
        message: 'Message cannot be empty',
      });
      return;
    }

    const safeContent = trimmed.slice(0, 500);

    try {
      // run AI moderation
      const moderation = await moderateMessage(safeContent);

      // default value
      moderation.forced = false;

      const now = new Date();

      const saved = await saveMessage({
        classroomId: classroomId!,
        userId: user._id.toString(),
        name: user.name,
        avatar: user.avatar,
        content: safeContent,
        createdAt: now,
        moderation,
      });

      const message: ChatMessage = {
        userId: user._id.toString(),
        avatar: user.avatar,
        name: user.name,
        content: safeContent,
        createdAt: now.toISOString(),
        moderation,
      };

      // 🚫 BLOCK
      if (moderation.action === 'block') {
        logger.warn(
          'chatSocket -> moderation:block',
          `Blocked message from user ${user._id} in classroom ${classroomId}`
        );

        socket.emit('chat:block', {
          payload: {
            messageId: saved._id.toString(),
            content: safeContent,
          },
        });

        return;
      }

      // ⚠️ WARN (soft moderation)
      if (moderation.action === 'warn') {
        socket.emit('chat:warn', {
          payload: {
            messageId: saved._id.toString(),
            content: safeContent,
          },
        });

        return;
      }

      // ✅ ALLOW - broadcast immediately
      logger.info(
        'chatSocket -> chat:send',
        `User ${message.userId} sent message in classroom ${classroomId}`
      );

      namespace.to(classroomBroadcastName(classroomId)).emit('chat:message', message);
    } catch (error) {
      logger.error(
        'chatSocket -> chat:preview-send',
        `Failed to process message for user ${user._id}: ${
          error instanceof Error ? error.message : String(error)
        }`
      );

      socket.emit('chat:error', {
        message: 'Failed to send message',
      });
    }
  });

  // force-send (user overrides warning)
socket.on('chat:force-send', async (payload) => {
  const { messageId } = payload;

  const user = socket.data.user;
  const classroomId = findCurrentClassroom(socket);

  if (!user || !classroomId) return;

  try {
const savedMessage = await updateMessage(messageId, {
  'moderation.forced': true,
});

    if (!savedMessage) {
      socket.emit('chat:error', {
        message: 'Message not found',
      });
      return;
    }

    const message: ChatMessage = {
      userId: savedMessage.userId.toString(),
      avatar: savedMessage.avatar || '',
      name: savedMessage.name, 
      content: savedMessage.content,
      createdAt: savedMessage.createdAt.toISOString(),
      moderation: {
        ...savedMessage.moderation,
        forced: true,
      },
    };

    namespace
      .to(classroomBroadcastName(classroomId))
      .emit('chat:message', message);

    logger.warn(
      'chatSocket -> force-send',
      `User ${user._id} ignored warning and sent message ${messageId}`
    );
  } catch (error) {
    logger.error(
      'chatSocket -> force-send',
      `Failed to force send message: ${
        error instanceof Error ? error.message : String(error)
      }`
    );

    socket.emit('chat:error', {
      message: 'Failed to force send message',
    });
  }
});
};
