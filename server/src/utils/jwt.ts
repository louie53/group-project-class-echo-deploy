import crypto from 'crypto';

import { AppError } from './AppError';

interface JwtPayload {
  sub: string;
  email: string;
  name: string;
  iat: number;
  exp: number;
}

const base64UrlEncode = (value: string): string =>
  Buffer.from(value)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

const base64UrlDecode = (value: string): string => {
  const normalized = value.replace(/-/g, '+').replace(/_/g, '/');
  const padding = (4 - (normalized.length % 4)) % 4;

  return Buffer.from(`${normalized}${'='.repeat(padding)}`, 'base64').toString('utf8');
};

const parseExpiresIn = (rawValue: string): number => {
  const value = rawValue.trim();
  const match = value.match(/^(\d+)([smhd])?$/);

  if (!match) {
    throw new AppError('Invalid JWT_EXPIRES_IN format. Use values like 3600, 1h, or 7d.', 500);
  }

  const amount = Number(match[1]);
  const unit = match[2] ?? 's';

  const multipliers: Record<string, number> = {
    s: 1,
    m: 60,
    h: 60 * 60,
    d: 60 * 60 * 24,
  };

  return amount * multipliers[unit];
};

const getJwtSecret = (): string => {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new AppError('JWT_SECRET is not configured on the server', 500);
  }

  return secret;
};

const getJwtExpiration = (): number => parseExpiresIn(process.env.JWT_EXPIRES_IN ?? '7d');

export const signJwt = (payload: Pick<JwtPayload, 'sub' | 'email' | 'name'>): string => {
  const issuedAt = Math.floor(Date.now() / 1000);
  const expiresAt = issuedAt + getJwtExpiration();

  const header = {
    alg: 'HS256',
    typ: 'JWT',
  };

  const body: JwtPayload = {
    ...payload,
    iat: issuedAt,
    exp: expiresAt,
  };

  const encodedHeader = base64UrlEncode(JSON.stringify(header));
  const encodedBody = base64UrlEncode(JSON.stringify(body));
  const unsignedToken = `${encodedHeader}.${encodedBody}`;
  const signature = crypto
    .createHmac('sha256', getJwtSecret())
    .update(unsignedToken)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  return `${unsignedToken}.${signature}`;
};

export const verifyJwt = (token: string): JwtPayload => {
  const [encodedHeader, encodedBody, signature] = token.split('.');

  if (!encodedHeader || !encodedBody || !signature) {
    throw new AppError('Invalid token format', 401);
  }

  const unsignedToken = `${encodedHeader}.${encodedBody}`;
  const expectedSignature = crypto
    .createHmac('sha256', getJwtSecret())
    .update(unsignedToken)
    .digest('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');

  const providedSignature = Buffer.from(signature);
  const actualSignature = Buffer.from(expectedSignature);

  if (
    providedSignature.length !== actualSignature.length ||
    !crypto.timingSafeEqual(providedSignature, actualSignature)
  ) {
    throw new AppError('Invalid token signature', 401);
  }

  const payload = JSON.parse(base64UrlDecode(encodedBody)) as JwtPayload;

  if (payload.exp <= Math.floor(Date.now() / 1000)) {
    throw new AppError('Token has expired', 401);
  }

  return payload;
};
