// Integration tests for /api/focus-history. Drives the live Express app via
// supertest with mongoose pointed at an in-memory MongoDB instance.
// See docs/focus-history.md for the route's invariants this file pins down.
import { Types } from 'mongoose';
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

const validCreateBody = {
  classroomId: 'room-A101',
  mode: 'focus' as const,
  plannedDurationSec: 1500,
  goal: 'Finish the testing setup',
  thoughts: ['Stay off the phone'],
};

describe('POST /api/focus-history', () => {
  describe('Success cases', () => {
    test('creates a record with status=in_progress and returns 201', async () => {
      const { authHeader } = await createTestUserWithToken();

      const response = await request(app)
        .post('/api/focus-history')
        .set(authHeader)
        .send(validCreateBody);

      expect(response.status).toBe(201);
      expect(response.body.success).toBe(true);
      expect(response.body.data).toMatchObject({
        classroomId: 'room-A101',
        mode: 'focus',
        plannedDurationSec: 1500,
        goal: 'Finish the testing setup',
        thoughts: ['Stay off the phone'],
        status: 'in_progress',
      });
      expect(response.body.data._id).toBeDefined();
    });

    test('userId is taken from the auth token, not from the request body', async () => {
      const { user, authHeader } = await createTestUserWithToken();
      const spoofedUserId = new Types.ObjectId().toString();

      const response = await request(app)
        .post('/api/focus-history')
        .set(authHeader)
        .send({ ...validCreateBody, userId: spoofedUserId });

      expect(response.status).toBe(201);
      expect(response.body.data.userId).toBe(String(user._id));
      expect(response.body.data.userId).not.toBe(spoofedUserId);
    });

    test('materializes a NZ-format localDate (YYYY-MM-DD) and timezone', async () => {
      const { authHeader } = await createTestUserWithToken();

      const response = await request(app)
        .post('/api/focus-history')
        .set(authHeader)
        .send(validCreateBody);

      expect(response.status).toBe(201);
      expect(response.body.data.localDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(response.body.data.timezone).toBe('Pacific/Auckland');
      expect(response.body.data.localHour).toBeGreaterThanOrEqual(0);
      expect(response.body.data.localHour).toBeLessThanOrEqual(23);
    });
  });

  describe('Validation errors', () => {
    test('returns 400 when classroomId is missing', async () => {
      const { authHeader } = await createTestUserWithToken();

      const response = await request(app)
        .post('/api/focus-history')
        .set(authHeader)
        .send({ ...validCreateBody, classroomId: undefined });

      expect(response.status).toBe(400);
      expect(response.body.error.message).toMatch(/classroomId/);
    });

    test("returns 400 when mode is not 'focus' or 'break'", async () => {
      const { authHeader } = await createTestUserWithToken();

      const response = await request(app)
        .post('/api/focus-history')
        .set(authHeader)
        .send({ ...validCreateBody, mode: 'meditation' });

      expect(response.status).toBe(400);
      expect(response.body.error.message).toMatch(/mode/);
    });

    test('returns 400 when plannedDurationSec is not a positive number', async () => {
      const { authHeader } = await createTestUserWithToken();

      const response = await request(app)
        .post('/api/focus-history')
        .set(authHeader)
        .send({ ...validCreateBody, plannedDurationSec: 0 });

      expect(response.status).toBe(400);
      expect(response.body.error.message).toMatch(/plannedDurationSec/);
    });
  });

  describe('Auth gating', () => {
    test('returns 401 when no Authorization header is present', async () => {
      const response = await request(app).post('/api/focus-history').send(validCreateBody);

      expect(response.status).toBe(401);
    });
  });
});

describe('PATCH /api/focus-history/:id/close', () => {
  test('closes an in-progress record, fills endedAt and actualDurationSec', async () => {
    const { user, authHeader } = await createTestUserWithToken();
    // Insert directly with a startedAt in the recent past so we get a
    // measurable actualDurationSec without a real-time wait.
    const startedAt = new Date(Date.now() - 5000);
    const record = await FocusHistory.create({
      userId: user._id,
      classroomId: 'room-A101',
      mode: 'focus',
      plannedDurationSec: 1500,
      startedAt,
      localDate: '2026-05-09',
      localHour: 10,
      timezone: 'Pacific/Auckland',
      status: 'in_progress',
    });

    const response = await request(app)
      .patch(`/api/focus-history/${record._id}/close`)
      .set(authHeader)
      .send({ status: 'completed' });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data.status).toBe('completed');
    expect(response.body.data.endedAt).toBeDefined();
    expect(response.body.data.actualDurationSec).toBeGreaterThanOrEqual(4);
  });

  test('is idempotent: closing an already-closed record returns 200 with data=null', async () => {
    const { user, authHeader } = await createTestUserWithToken();
    const record = await FocusHistory.create({
      userId: user._id,
      classroomId: 'room-A101',
      mode: 'focus',
      plannedDurationSec: 1500,
      startedAt: new Date(),
      localDate: '2026-05-09',
      localHour: 10,
      timezone: 'Pacific/Auckland',
      status: 'completed',
      endedAt: new Date(),
      actualDurationSec: 1500,
    });

    const response = await request(app)
      .patch(`/api/focus-history/${record._id}/close`)
      .set(authHeader)
      .send({ status: 'completed' });

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.data).toBeNull();
  });

  test("does not close another user's record; returns 200 with data=null", async () => {
    const owner = await createTestUserWithToken({ email: 'owner@example.com' });
    const intruder = await createTestUserWithToken({ email: 'intruder@example.com' });

    const record = await FocusHistory.create({
      userId: owner.user._id,
      classroomId: 'room-A101',
      mode: 'focus',
      plannedDurationSec: 1500,
      startedAt: new Date(),
      localDate: '2026-05-09',
      localHour: 10,
      timezone: 'Pacific/Auckland',
      status: 'in_progress',
    });

    const response = await request(app)
      .patch(`/api/focus-history/${record._id}/close`)
      .set(intruder.authHeader)
      .send({ status: 'completed' });

    expect(response.status).toBe(200);
    expect(response.body.data).toBeNull();

    // Owner's record must remain untouched.
    const fromDb = await FocusHistory.findById(record._id);
    expect(fromDb?.status).toBe('in_progress');
    expect(fromDb?.endedAt).toBeNull();
  });

  test('returns 400 when the id is not a valid ObjectId', async () => {
    const { authHeader } = await createTestUserWithToken();

    const response = await request(app)
      .patch('/api/focus-history/not-an-objectid/close')
      .set(authHeader)
      .send({ status: 'completed' });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toMatch(/Invalid record id/);
  });

  test('returns 400 when status is not in the client-allowed set', async () => {
    const { user, authHeader } = await createTestUserWithToken();
    const record = await FocusHistory.create({
      userId: user._id,
      classroomId: 'room-A101',
      mode: 'focus',
      plannedDurationSec: 1500,
      startedAt: new Date(),
      localDate: '2026-05-09',
      localHour: 10,
      timezone: 'Pacific/Auckland',
      status: 'in_progress',
    });

    const response = await request(app)
      .patch(`/api/focus-history/${record._id}/close`)
      .set(authHeader)
      // 'in_progress' is not allowed via the client API — only via the
      // socket disconnect path uses 'disconnected' directly.
      .send({ status: 'in_progress' });

    expect(response.status).toBe(400);
    expect(response.body.error.message).toMatch(/status must be one of/);
  });
});
