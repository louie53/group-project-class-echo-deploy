import type { User } from './user';

export interface AuthPayload {
  user: User;
  token: string;
}

export interface StartEmailAuthResponse {
  email: string;
  expiresAt: string;
  message: string;
}
