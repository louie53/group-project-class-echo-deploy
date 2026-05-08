import { NextFunction, Request, Response } from 'express';

import FocusHistory from '../models/FocusHistory';
import type { ProfileAchievement, ProfileDashboard } from '../types/profile';
import { AppError } from '../utils/AppError';
import { logger } from '../utils/logger';

const DASHBOARD_TIMEZONE = 'Pacific/Auckland';
const DAY_LABELS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTH_LABELS = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'May',
  'Jun',
  'Jul',
  'Aug',
  'Sep',
  'Oct',
  'Nov',
  'Dec',
];
const ACHIEVEMENTS: ProfileAchievement[] = [
  {
    id: 'bookworm',
    title: 'Bookworm',
    subtitle: 'Read 10 books',
    image: '/images/placeholders/achievement-bookworm.png',
  },
  {
    id: 'early-bird',
    title: 'Early Bird',
    subtitle: '10 early sessions',
    image: '/images/placeholders/achievement-early-bird.png',
  },
  {
    id: 'deep-focus',
    title: 'Deep Focus',
    subtitle: '50h in focus',
    image: '/images/placeholders/achievement-deep-focus.png',
  },
  {
    id: 'consistent-learner',
    title: 'Consistent Learner',
    subtitle: '14-day streak',
    image: '/images/placeholders/achievement-consistent-learner.png',
  },
];

const formatLocalDate = (date: Date, timeZone: string): string => {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date);

  const year = parts.find((part) => part.type === 'year')?.value;
  const month = parts.find((part) => part.type === 'month')?.value;
  const day = parts.find((part) => part.type === 'day')?.value;

  if (!year || !month || !day) {
    return date.toISOString().slice(0, 10);
  }

  return `${year}-${month}-${day}`;
};

const shiftDateString = (dateString: string, dayDelta: number): string => {
  const utcDate = new Date(`${dateString}T00:00:00.000Z`);
  utcDate.setUTCDate(utcDate.getUTCDate() + dayDelta);
  return utcDate.toISOString().slice(0, 10);
};

const formatHours = (seconds: number): string => `${Math.floor(seconds / 3600)}h`;

const formatHourMinutes = (seconds: number): string => {
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours === 0) {
    return `${minutes}m`;
  }

  return `${hours}h ${String(minutes).padStart(2, '0')}m`;
};

const formatMonthDay = (dateString: string): string => {
  const [, month, day] = dateString.split('-').map(Number);
  return `${MONTH_LABELS[month - 1]} ${day}`;
};

export const getProfileDashboard = async (
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> => {
  try {
    if (!req.user) {
      return next(new AppError('Authentication required', 401));
    }
    const userId = req.user._id;
    const todayLocalDate = formatLocalDate(new Date(), DASHBOARD_TIMEZONE);
    const recentSevenDates = Array.from({ length: 7 }, (_, index) =>
      shiftDateString(todayLocalDate, index - 6)
    );
    const sevenDaysAgo = recentSevenDates[0];

    const totals = await FocusHistory.aggregate<{ _id: 'focus' | 'break'; total: number }>([
      { $match: { userId, status: { $ne: 'in_progress' } } },
      { $group: { _id: '$mode', total: { $sum: '$actualDurationSec' } } },
    ]);
    const focusSec = totals.find((item) => item._id === 'focus')?.total ?? 0;
    const breakSec = totals.find((item) => item._id === 'break')?.total ?? 0;
    const totalSec = focusSec + breakSec;

    const tasksDoneNum = await FocusHistory.countDocuments({
      userId,
      mode: 'focus',
      status: 'completed',
    });

    const completedFocusDates = await FocusHistory.distinct('localDate', {
      userId,
      mode: 'focus',
      status: 'completed',
    });
    const completedFocusDateSet = new Set(completedFocusDates);
    let streakDays = 0;
    let streakCursor = completedFocusDateSet.has(todayLocalDate)
      ? todayLocalDate
      : shiftDateString(todayLocalDate, -1);

    while (completedFocusDateSet.has(streakCursor)) {
      streakDays += 1;
      streakCursor = shiftDateString(streakCursor, -1);
    }

    const weeklyRows = await FocusHistory.aggregate<{
      _id: { date: string; mode: 'focus' | 'break' };
      seconds: number;
    }>([
      {
        $match: {
          userId,
          status: { $ne: 'in_progress' },
          localDate: { $gte: sevenDaysAgo, $lte: todayLocalDate },
        },
      },
      {
        $group: {
          _id: { date: '$localDate', mode: '$mode' },
          seconds: { $sum: '$actualDurationSec' },
        },
      },
    ]);
    const weeklyLookup = new Map<string, { focus: number; break: number }>();
    for (const row of weeklyRows) {
      const dateStats = weeklyLookup.get(row._id.date) ?? { focus: 0, break: 0 };
      dateStats[row._id.mode] = row.seconds;
      weeklyLookup.set(row._id.date, dateStats);
    }

    const weeklyStudy = recentSevenDates.map((dateString) => {
      const dateStats = weeklyLookup.get(dateString) ?? { focus: 0, break: 0 };
      const dayOfWeek = DAY_LABELS[new Date(`${dateString}T00:00:00.000Z`).getUTCDay()];

      return {
        day: dayOfWeek,
        focus: Number((dateStats.focus / 3600).toFixed(1)),
        break: Number((dateStats.break / 3600).toFixed(1)),
      };
    });

    const recentRows = await FocusHistory.aggregate<{
      _id: string;
      studySec: number;
      breakSec: number;
    }>([
      { $match: { userId, status: { $ne: 'in_progress' } } },
      {
        $group: {
          _id: '$localDate',
          studySec: { $sum: { $cond: [{ $eq: ['$mode', 'focus'] }, '$actualDurationSec', 0] } },
          breakSec: { $sum: { $cond: [{ $eq: ['$mode', 'break'] }, '$actualDurationSec', 0] } },
        },
      },
      { $sort: { _id: -1 } },
      { $limit: 5 },
    ]);

    const focusPercent = totalSec === 0 ? 0 : Math.round((focusSec / totalSec) * 100);
    const dashboard: ProfileDashboard = {
      stats: {
        focusHours: formatHours(focusSec),
        breakHours: formatHours(breakSec),
        studyStreakDays: `${streakDays} days`,
        tasksDone: String(tasksDoneNum),
      },
      weeklyStudy,
      focusVsRest: {
        focusPercent: `${focusPercent}%`,
        focusTime: formatHourMinutes(focusSec),
        restTime: formatHourMinutes(breakSec),
        totalTime: formatHourMinutes(totalSec),
      },
      recentSessions: recentRows.map((row) => ({
        date: formatMonthDay(row._id),
        study: formatHourMinutes(row.studySec),
        breakTime: formatHourMinutes(row.breakSec),
      })),
      achievements: ACHIEVEMENTS,
    };

    res.status(200).json({
      success: true,
      data: dashboard,
    });
  } catch (error) {
    logger.error(
      'profileController -> getProfileDashboard',
      'Failed to retrieve profile dashboard',
      error
    );
    next(error);
  }
};
