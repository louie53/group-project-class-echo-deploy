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

        // This is the name/avatar used in chat.
        // It can be Anonymous, so admin page should not rely on it.
        chatDisplayName: {
          $first: '$name',
        },

        chatAvatar: {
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
      $addFields: {
        userObjectId: {
          $toObjectId: '$_id',
        },
      },
    },
    {
      $lookup: {
        from: 'users',
        localField: 'userObjectId',
        foreignField: '_id',
        as: 'user',
      },
    },
    {
      $unwind: {
        path: '$user',
        preserveNullAndEmptyArrays: true,
      },
    },
    {
      $project: {
        _id: 0,
        userId: '$_id',

        // Admin page should show the real user profile name,
        // not the anonymous chat display name.
        name: {
          $ifNull: [
            '$user.profile.displayName',
            {
              $ifNull: ['$user.name', '$chatDisplayName'],
            },
          ],
        },

        avatar: {
          $ifNull: [
            '$user.avatar',
            {
              $ifNull: ['$chatAvatar', ''],
            },
          ],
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
