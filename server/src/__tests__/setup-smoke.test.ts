// Smoke test verifying the vitest + supertest + mongodb-memory-server toolchain
// is wired up correctly. Safe to delete once real route/model tests exist.
import { MongoMemoryServer } from 'mongodb-memory-server';
import mongoose from 'mongoose';
import request from 'supertest';

import app from '../app';

describe('test environment smoke check', () => {
  test('vitest globals are available', () => {
    expect(1 + 1).toBe(2);
  });

  test('supertest can drive the Express app without a port', async () => {
    const response = await request(app).get('/api/test');

    expect(response.status).toBe(200);
    expect(response.body).toHaveProperty('message');
    expect(response.body.message).toMatch(/Hello from MERN backend/);
  });

  describe('mongo-memory-server + mongoose connection', () => {
    let mongoServer: MongoMemoryServer;

    beforeAll(async () => {
      mongoServer = await MongoMemoryServer.create();
      await mongoose.connect(mongoServer.getUri());
    });

    afterAll(async () => {
      await mongoose.disconnect();
      await mongoServer.stop();
    });

    test('mongoose connects to the in-memory server', () => {
      // 1 === connected, per mongoose ConnectionStates
      expect(mongoose.connection.readyState).toBe(1);
    });
  });
});
