import type { Socket, Namespace } from 'socket.io';
import { findCurrentClassroom, classroomBroadcastName } from './roomState';
import { logger } from '../utils/logger';
import { ChatMessage } from '../types/chatMessage';
import { saveMessage, updateMessage } from '../services/chatService';
import { moderateMessage } from '../services/moderationService';
import User from '../models/User';

const DEFAULT_CHAT_NAME = 'Anonymous';
// Reserved ID resolved by the client's profileAvatars module to the
// 0.png anonymous-looking sprite. Stored as an ID rather than a URL so
// the DB stays decoupled from frontend asset paths — see
// client/src/constants/profileAvatars.ts.
const DEFAULT_CHAT_AVATAR = 'avatar_0';

interface ChatSocketUser {
  _id: {
    toString: () => string;
  };
  name?: string;
  avatar?: string;
  profile?: {
    displayName?: string;
    privacy?: {
      nicknameVisible?: boolean;
    };
  };
}

interface ChatDisplayUser {
  name?: string;
  avatar?: string;
  profile?: {
    displayName?: string;
    privacy?: {
      nicknameVisible?: boolean;
    };
  };
}

interface PreviewSendPayload {
  content?: string;
}

interface ForceSendPayload {
  messageId?: string;
}

const isPreviewSendPayload = (payload: unknown): payload is PreviewSendPayload => {
  return typeof payload === 'object' && payload !== null && 'content' in payload;
};

const isForceSendPayload = (payload: unknown): payload is ForceSendPayload => {
  return typeof payload === 'object' && payload !== null && 'messageId' in payload;
};

const getChatDisplayUser = (user: ChatDisplayUser) => {
  const nicknameVisible = user.profile?.privacy?.nicknameVisible;

  if (nicknameVisible === false) {
    return {
      name: DEFAULT_CHAT_NAME,
      avatar: DEFAULT_CHAT_AVATAR,
    };
  }

  return {
    name: user.profile?.displayName || user.name || DEFAULT_CHAT_NAME,
    avatar: user.avatar || DEFAULT_CHAT_AVATAR,
  };
};

export const registerChatHandlers = (socket: Socket, namespace: Namespace): void => {
  // preview-send (1st moderation step)
  socket.on('chat:preview-send', async (payload: unknown) => {
    const content =
      isPreviewSendPayload(payload) && typeof payload.content === 'string' ? payload.content : '';

    const user = socket.data.user as ChatSocketUser | undefined;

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
      const freshUser = await User.findById(user._id);
      const chatUser = getChatDisplayUser((freshUser || user) as ChatDisplayUser);

      // run AI moderation
      const moderation = await moderateMessage(safeContent);

      // default value
      moderation.forced = false;

      const now = new Date();

      const saved = await saveMessage({
        classroomId,
        userId: user._id.toString(),
        name: chatUser.name,
        avatar: chatUser.avatar,
        content: safeContent,
        createdAt: now,
        moderation,
      });

      const message: ChatMessage = {
        userId: user._id.toString(),
        avatar: chatUser.avatar,
        name: chatUser.name,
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
  socket.on('chat:force-send', async (payload: unknown) => {
    const messageId =
      isForceSendPayload(payload) && typeof payload.messageId === 'string' ? payload.messageId : '';

    const user = socket.data.user as ChatSocketUser | undefined;
    const classroomId = findCurrentClassroom(socket);

    if (!user || !classroomId) return;

    if (!messageId) {
      socket.emit('chat:error', {
        message: 'Message ID is required',
      });
      return;
    }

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
        avatar: savedMessage.avatar || DEFAULT_CHAT_AVATAR,
        name: savedMessage.name,
        content: savedMessage.content,
        createdAt: savedMessage.createdAt.toISOString(),
        moderation: {
          ...savedMessage.moderation,
          forced: true,
        },
      };

      namespace.to(classroomBroadcastName(classroomId)).emit('chat:message', message);

      logger.warn(
        'chatSocket -> force-send',
        `User ${user._id} ignored warning and sent message ${messageId}`
      );
    } catch (error) {
      logger.error(
        'chatSocket -> force-send',
        `Failed to force send message: ${error instanceof Error ? error.message : String(error)}`
      );

      socket.emit('chat:error', {
        message: 'Failed to force send message',
      });
    }
  });
};
