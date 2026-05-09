// Integration tests for /api/profile/dashboard. The endpoint aggregates
// FocusHistory records into the dashboard payload — these tests pin down
// the aggregation behavior (totals, streaks, weekly window, in-progress
// exclusion) by seeding controlled fixtures and asserting on the response.
import request from 'supertest';

import app from '../../app';
import FocusHistory from '../../models/FocusHistory';
import { clearTestDB, setupTestDB, teardownTestDB } from '../../__tests__/helpers/db';
import { createTestUserWithToken } from '../../__tests__/helpers/auth';

beforeAll(async () => {
  await setupTestDB();
});

afterAll(async () => {
  await teardownTestDB();
});

beforeEach(async () => {
  await clearTestDB();
});

const NZ_TZ = 'Pacific/Auckland';

const todayLocalDate = (): string =>
  new Date().toLocaleDateString('en-CA', { timeZone: NZ_TZ });

const shiftDate = (dateStr: string, dayDelta: number): string => {
  const utc = new Date(`${dateStr}T00:00:00.000Z`);
  utc.setUTCDate(utc.getUTCDate() + dayDelta);
  return utc.toISOString().slice(0, 10);
};

interface SeedOptions {
  userId: unknown;
  mode: 'focus' | 'break';
  status: 'in_progress' | 'completed' | 'stopped' | 'left_room' | 'disconnected';
  actualDurationSec: number;
  localDate: string;
}

const seedRecord = async ({ userId, mode, status, actualDurationSec, localDate }: SeedOptions) => {
  return FocusHistory.create({
    userId,
    classroomId: 'room-A101',
    mode,
    plannedDurationSec: 1500,
    actualDurationSec,
    startedAt: new Date(`${localDate}T01:00:00.000Z`),
    endedAt: status === 'in_progress' ? null : new Date(`${localDate}T02:00:00.000Z`),
    localDate,
    localHour: 13,
    timezone: NZ_TZ,
    status,
  });
};

describe('GET /api/profile/dashboard', () => {
  test('returns zeroed payload when the user has no focus history', async () => {
    const { authHeader } = await createTestUserWithToken();

    const response = await request(app).get('/api/profile/dashboard').set(authHeader);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);

    const { stats, weeklyStudy, focusVsRest, recentSessions, achievements } = response.body.data;
    expect(stats.focusHours).toBe('0h');
    expect(stats.breakHours).toBe('0h');
    expect(stats.studyStreakDays).toBe('0 days');
    expect(stats.tasksDone).toBe('0');
    expect(weeklyStudy).toHaveLength(7);
    expect(focusVsRest.focusPercent).toBe('0%');
    expect(recentSessions).toEqual([]);
    expect(achievements.length).toBeGreaterThan(0);
  });

  test('totals reflect completed focus and break records (in seconds → hours)', async () => {
    const { user, authHeader } = await createTestUserWithToken();
    const today = todayLocalDate();

    // 2 hours of focus + 30 min break, all completed.
    await seedRecord({
      userId: user._id,
      mode: 'focus',
      status: 'completed',
      actualDurationSec: 7200,
      localDate: today,
    });
    await seedRecord({
      userId: user._id,
      mode: 'break',
      status: 'completed',
      actualDurationSec: 1800,
      localDate: today,
    });

    const response = await request(app).get('/api/profile/dashboard').set(authHeader);

    expect(response.status).toBe(200);
    expect(response.body.data.stats.focusHours).toBe('2h');
    expect(response.body.data.stats.breakHours).toBe('0h');
    expect(response.body.data.stats.tasksDone).toBe('1');
    // 7200 / (7200 + 1800) = 80%
    expect(response.body.data.focusVsRest.focusPercent).toBe('80%');
  });

  test('studyStreakDays counts consecutive completed-focus days ending today', async () => {
    const { user, authHeader } = await createTestUserWithToken();
    const today = todayLocalDate();

    for (let dayDelta = 0; dayDelta < 3; dayDelta += 1) {
      await seedRecord({
        userId: user._id,
        mode: 'focus',
        status: 'completed',
        actualDurationSec: 1500,
        localDate: shiftDate(today, -dayDelta),
      });
    }

    const response = await request(app).get('/api/profile/dashboard').set(authHeader);

    expect(response.status).toBe(200);
    expect(response.body.data.stats.studyStreakDays).toBe('3 days');
  });

  test('a missing day breaks the streak; only the most-recent run counts', async () => {
    const { user, authHeader } = await createTestUserWithToken();
    const today = todayLocalDate();

    // Today (day 0) and yesterday (day -1) → contiguous run of 2.
    await seedRecord({
      userId: user._id,
      mode: 'focus',
      status: 'completed',
      actualDurationSec: 1500,
      localDate: today,
    });
    await seedRecord({
      userId: user._id,
      mode: 'focus',
      status: 'completed',
      actualDurationSec: 1500,
      localDate: shiftDate(today, -1),
    });
    // Skip day -2 entirely. Day -3 should NOT extend the streak past the gap.
    await seedRecord({
      userId: user._id,
      mode: 'focus',
      status: 'completed',
      actualDurationSec: 1500,
      localDate: shiftDate(today, -3),
    });

    const response = await request(app).get('/api/profile/dashboard').set(authHeader);

    expect(response.body.data.stats.studyStreakDays).toBe('2 days');
  });

  test('in_progress records are excluded from totals and streaks', async () => {
    const { user, authHeader } = await createTestUserWithToken();
    const today = todayLocalDate();

    // A live session that has not been closed yet — must not pollute stats.
    await seedRecord({
      userId: user._id,
      mode: 'focus',
      status: 'in_progress',
      actualDurationSec: 0,
      localDate: today,
    });

    const response = await request(app).get('/api/profile/dashboard').set(authHeader);

    expect(response.body.data.stats.focusHours).toBe('0h');
    expect(response.body.data.stats.tasksDone).toBe('0');
    expect(response.body.data.stats.studyStreakDays).toBe('0 days');
  });

  test('returns 401 without a valid Authorization header', async () => {
    const response = await request(app).get('/api/profile/dashboard');
    expect(response.status).toBe(401);
  });
});
