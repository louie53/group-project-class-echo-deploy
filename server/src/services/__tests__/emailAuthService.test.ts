import { beforeAll, beforeEach, afterAll, describe, expect, test, vi } from 'vitest';

import AuthCode from '../../models/AuthCode';
import { issueEmailOtp } from '../emailAuthService';
import { clearTestDB, setupTestDB, teardownTestDB } from '../../__tests__/helpers/db';

const { sendOtpEmailMock } = vi.hoisted(() => ({
  sendOtpEmailMock: vi.fn(),
}));

vi.mock('../mailService', () => ({
  sendOtpEmail: sendOtpEmailMock,
}));

describe('emailAuthService', () => {
  beforeAll(async () => {
    process.env.OTP_SECRET = 'otp-test-secret';
    await setupTestDB();
  });

  afterAll(async () => {
    delete process.env.OTP_SECRET;
    await teardownTestDB();
  });

  beforeEach(async () => {
    sendOtpEmailMock.mockReset();
    await clearTestDB();
  });

  test('issues an OTP, stores only the hash, and sends the email', async () => {
    sendOtpEmailMock.mockResolvedValue(undefined);

    const { expiresAt } = await issueEmailOtp('Student@Example.com');
    const authCode = await AuthCode.findOne({ email: 'student@example.com' });

    expect(authCode).not.toBeNull();
    expect(authCode?.codeHash).toMatch(/^[a-f0-9]{64}$/);
    expect(sendOtpEmailMock).toHaveBeenCalledTimes(1);
    expect(sendOtpEmailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        email: 'student@example.com',
        expiresAt,
        code: expect.stringMatching(/^\d{6}$/),
      })
    );
  });

  test('removes the OTP record if email delivery fails', async () => {
    sendOtpEmailMock.mockRejectedValue(new Error('resend outage'));

    await expect(issueEmailOtp('student@example.com')).rejects.toThrow('resend outage');
    await expect(AuthCode.findOne({ email: 'student@example.com' })).resolves.toBeNull();
  });
});
