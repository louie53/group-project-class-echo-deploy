import AuthCode from '../models/AuthCode';
import { sendOtpEmail } from './mailService';
import { logger } from '../utils/logger';
import { AppError } from '../utils/AppError';
import { generateOtpCode, hashOtpCode, normalizeEmail } from '../utils/auth';

const getOtpSecret = (): string => {
  const secret = process.env.OTP_SECRET ?? process.env.JWT_SECRET;

  if (!secret) {
    throw new AppError('OTP_SECRET or JWT_SECRET must be configured on the server', 500);
  }

  return secret;
};

export const getOtpConfig = () => ({
  ttlMinutes: Number(process.env.OTP_TTL_MINUTES ?? 10),
  resendCooldownSeconds: Number(process.env.OTP_RESEND_COOLDOWN_SECONDS ?? 60),
  maxAttempts: Number(process.env.OTP_MAX_ATTEMPTS ?? 5),
});

export const issueEmailOtp = async (email: string): Promise<{ expiresAt: Date }> => {
  const normalizedEmail = normalizeEmail(email);
  const { ttlMinutes, resendCooldownSeconds } = getOtpConfig();
  const now = new Date();
  const existingCode = await AuthCode.findOne({ email: normalizedEmail });

  if (
    existingCode &&
    existingCode.lastSentAt.getTime() + resendCooldownSeconds * 1000 > now.getTime()
  ) {
    throw new AppError(
      `Please wait ${resendCooldownSeconds} seconds before requesting another code.`,
      429
    );
  }

  const code = generateOtpCode();
  const expiresAt = new Date(now.getTime() + ttlMinutes * 60 * 1000);
  const codeHash = hashOtpCode(normalizedEmail, code, getOtpSecret());

  const authCode = await AuthCode.findOneAndUpdate(
    { email: normalizedEmail },
    {
      email: normalizedEmail,
      codeHash,
      expiresAt,
      consumedAt: undefined,
      attempts: 0,
      lastSentAt: now,
    },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
  );

  try {
    await sendOtpEmail({
      email: normalizedEmail,
      code,
      expiresAt,
    });
  } catch (error) {
    if (authCode?._id) {
      await AuthCode.deleteOne({ _id: authCode._id });
    }

    throw error;
  }

  logger.info(
    'emailAuthService -> issueEmailOtp',
    `Verification email sent to ${normalizedEmail}`,
    {
      expiresAt: expiresAt.toISOString(),
    }
  );

  return { expiresAt };
};

export const verifyEmailOtpCode = async (email: string, code: string): Promise<void> => {
  const normalizedEmail = normalizeEmail(email);
  const { maxAttempts } = getOtpConfig();
  const authCode = await AuthCode.findOne({ email: normalizedEmail });

  if (!authCode) {
    throw new AppError('No active code found for this email. Request a new code.', 400);
  }

  if (authCode.consumedAt) {
    throw new AppError('This code has already been used. Request a new code.', 400);
  }

  if (authCode.expiresAt.getTime() <= Date.now()) {
    await AuthCode.deleteOne({ _id: authCode._id });
    throw new AppError('This code has expired. Request a new code.', 400);
  }

  const expectedHash = hashOtpCode(normalizedEmail, code.trim(), getOtpSecret());

  if (authCode.codeHash !== expectedHash) {
    authCode.attempts += 1;

    if (authCode.attempts >= maxAttempts) {
      await AuthCode.deleteOne({ _id: authCode._id });
      throw new AppError('Too many failed attempts. Request a new code.', 429);
    }

    await authCode.save();
    throw new AppError('Invalid verification code.', 401);
  }

  authCode.consumedAt = new Date();
  await authCode.save();
  await AuthCode.deleteOne({ _id: authCode._id });
};
