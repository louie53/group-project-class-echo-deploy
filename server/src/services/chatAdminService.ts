import ChatMessage from '../models/ChatMessage';

export const getChatModerationSummary = async () => {
  return ChatMessage.aggregate([
    {
      $sort: {
        createdAt: -1,
      },
    },
    {
      $group: {
        _id: '$userId',

        name: {
          $first: '$name',
        },

        avatar: {
          $first: '$avatar',
        },

        totalCount: {
          $sum: 1,
        },

        warnCount: {
          $sum: {
            $cond: [{ $eq: ['$moderation.action', 'warn'] }, 1, 0],
          },
        },

        forcedCount: {
          $sum: {
            $cond: [
              {
                $and: [
                  { $eq: ['$moderation.action', 'warn'] },
                  { $eq: ['$moderation.forced', true] },
                ],
              },
              1,
              0,
            ],
          },
        },

        blockCount: {
          $sum: {
            $cond: [{ $eq: ['$moderation.action', 'block'] }, 1, 0],
          },
        },

        messages: {
          $push: {
            id: '$_id',
            classroomId: '$classroomId',
            content: '$content',
            createdAt: '$createdAt',
            action: '$moderation.action',
            forced: '$moderation.forced',
            flagged: '$moderation.flagged',
          },
        },
      },
    },
    {
      $project: {
        _id: 0,
        userId: '$_id',
        name: 1,
        avatar: {
          $ifNull: ['$avatar', ''],
        },
        totalCount: 1,
        warnCount: 1,
        forcedCount: 1,
        blockCount: 1,
        messages: 1,
      },
    },
    {
      $sort: {
        blockCount: -1,
        warnCount: -1,
        forcedCount: -1,
        totalCount: -1,
      },
    },
  ]);
};