import { AppError } from '../utils/AppError';

interface GoogleTokenInfoResponse {
  aud: string;
  azp?: string;
  email?: string;
  email_verified?: 'true' | 'false';
  exp?: string;
  given_name?: string;
  family_name?: string;
  name?: string;
  picture?: string;
  sub?: string;
}

export interface GoogleProfile {
  email: string;
  googleId: string;
  name: string;
  avatar?: string;
}

const GOOGLE_TOKEN_INFO_URL = 'https://oauth2.googleapis.com/tokeninfo';

const getGoogleClientId = (): string => {
  const clientId = process.env.GOOGLE_CLIENT_ID;

  if (!clientId) {
    throw new AppError('GOOGLE_CLIENT_ID is not configured on the server', 500);
  }

  return clientId;
};

export const verifyGoogleIdToken = async (idToken: string): Promise<GoogleProfile> => {
  const tokenInfoUrl = `${GOOGLE_TOKEN_INFO_URL}?id_token=${encodeURIComponent(idToken)}`;
  const response = await fetch(tokenInfoUrl);

  if (!response.ok) {
    throw new AppError('Google token verification failed', 401);
  }

  const payload = (await response.json()) as GoogleTokenInfoResponse;
  const googleClientId = getGoogleClientId();
  const validAudience = payload.aud === googleClientId || payload.azp === googleClientId;

  if (!validAudience) {
    throw new AppError('Google token audience mismatch', 401);
  }

  if (payload.email_verified !== 'true' || !payload.email || !payload.sub || !payload.name) {
    throw new AppError('Google account data is incomplete or unverified', 401);
  }

  if (payload.exp && Number(payload.exp) <= Math.floor(Date.now() / 1000)) {
    throw new AppError('Google token has expired', 401);
  }

  return {
    email: payload.email,
    googleId: payload.sub,
    name: payload.name,
    avatar: payload.picture,
  };
};
