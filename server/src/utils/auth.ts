import crypto from 'crypto';

const DEFAULT_CODE_LENGTH = 6;

export const normalizeEmail = (email: string): string => email.trim().toLowerCase();

export const getDisplayNameFromEmail = (email: string): string => {
  const localPart = normalizeEmail(email).split('@')[0] ?? 'user';
  const sanitized = localPart.replace(/[._-]+/g, ' ').trim();

  if (!sanitized) {
    return 'User';
  }

  return sanitized.replace(/\b\w/g, (char) => char.toUpperCase());
};

export const generateOtpCode = (length = DEFAULT_CODE_LENGTH): string => {
  const digits = '0123456789';
  const randomBytes = crypto.randomBytes(length);

  return Array.from(randomBytes, (byte) => digits[byte % digits.length]).join('');
};

export const hashOtpCode = (email: string, code: string, secret: string): string =>
  crypto
    .createHmac('sha256', secret)
    .update(`${normalizeEmail(email)}:${code}`)
    .digest('hex');

export const isValidEmail = (email: string): boolean =>
  /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizeEmail(email));
