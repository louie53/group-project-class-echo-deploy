import type { ProfileDashboard } from '../types/profile';

export const getMockProfileDashboard = (_userId?: string): ProfileDashboard => {
  return {
    stats: {
      focusHours: '128h',
      breakHours: '41h',
      studyStreakDays: '16 days',
      tasksDone: '87',
    },
    weeklyStudy: [
      { day: 'Mon', focus: 3.2, break: 0.8 },
      { day: 'Tue', focus: 6.1, break: 1.0 },
      { day: 'Wed', focus: 2.8, break: 0.9 },
      { day: 'Thu', focus: 5.6, break: 0.9 },
      { day: 'Fri', focus: 3.7, break: 0.8 },
      { day: 'Sat', focus: 1.3, break: 0.5 },
      { day: 'Sun', focus: 0.3, break: 0.2 },
    ],
    focusVsRest: {
      focusPercent: '78%',
      focusTime: '18h 10m',
      restTime: '5h 05m',
      totalTime: '23h 15m',
    },
    recentSessions: [
      { date: 'May 12', study: '3h 40m', breakTime: '40m' },
      { date: 'May 11', study: '2h 55m', breakTime: '35m' },
      { date: 'May 10', study: '5h 10m', breakTime: '50m' },
      { date: 'May 09', study: '3h 05m', breakTime: '30m' },
      { date: 'May 08', study: '4h 20m', breakTime: '55m' },
    ],
    achievements: [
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
    ],
  };
};
