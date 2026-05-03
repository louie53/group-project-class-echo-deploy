import apiClient from './apiClient';

import { TOKEN_STORAGE_KEY } from '../constants/auth';
import {
  type ApiResponse,
  type AuthPayload,
  type StartEmailAuthResponse,
  type UserProfile,
  type User,
} from '../types';
import { logger } from '../utils/logger';

export const getStoredToken = (): string | null => localStorage.getItem(TOKEN_STORAGE_KEY);

export const setStoredToken = (token: string): void => {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
};

export const clearStoredToken = (): void => {
  localStorage.removeItem(TOKEN_STORAGE_KEY);
};

export const loginWithGoogleCredential = async (credential: string): Promise<AuthPayload> => {
  try {
    const response = await apiClient.post<unknown, ApiResponse<AuthPayload>>('/auth/google', {
      credential,
    });

    return response.data;
  } catch (error) {
    logger.error('authService -> loginWithGoogleCredential', 'Google login failed', error);
    throw error;
  }
};

export const startEmailAuth = async (email: string): Promise<StartEmailAuthResponse> => {
  try {
    const response = await apiClient.post<unknown, ApiResponse<StartEmailAuthResponse>>(
      '/auth/email/start',
      { email }
    );

    return response.data;
  } catch (error) {
    logger.error('authService -> startEmailAuth', 'Failed to start email auth', error);
    throw error;
  }
};

export const verifyEmailAuth = async (email: string, code: string): Promise<AuthPayload> => {
  try {
    const response = await apiClient.post<unknown, ApiResponse<AuthPayload>>('/auth/email/verify', {
      email,
      code,
    });

    return response.data;
  } catch (error) {
    logger.error('authService -> verifyEmailAuth', 'Failed to verify email auth', error);
    throw error;
  }
};

export const fetchCurrentUser = async (): Promise<User> => {
  try {
    const response = await apiClient.get<unknown, ApiResponse<User>>('/auth/me');
    return response.data;
  } catch (error) {
    logger.error('authService -> fetchCurrentUser', 'Failed to fetch current user', error);
    throw error;
  }
};

export type UpdateCurrentUserPayload = {
  avatar?: string;
  profile?: Partial<UserProfile>;
};

export const patchCurrentUser = async (payload: UpdateCurrentUserPayload): Promise<User> => {
  try {
    // Supports partial profile/avatar updates through PATCH semantics.
    const response = await apiClient.patch<unknown, ApiResponse<User>>('/auth/me', payload);
    return response.data;
  } catch (error) {
    logger.error('authService -> patchCurrentUser', 'Failed to update current user profile', error);
    throw error;
  }
};
