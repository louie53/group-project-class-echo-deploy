import apiClient from './apiClient';

import { type ApiResponse, type AuthPayload } from '../types';
import { logger } from '../utils/logger';

export interface MockUser {
  email: string;
  name: string;
  role: string;
  avatar?: string;
}

export const fetchMockUsers = async (): Promise<MockUser[]> => {
  try {
    const response = await apiClient.get<unknown, ApiResponse<MockUser[]>>('/dev/auth/users');
    return response.data;
  } catch (error) {
    logger.error('devAuthService -> fetchMockUsers', 'Failed to fetch mock users', error);
    throw error;
  }
};

export const loginAsMockUser = async (email: string): Promise<AuthPayload> => {
  try {
    const response = await apiClient.post<unknown, ApiResponse<AuthPayload>>('/dev/auth/login', {
      email,
    });
    return response.data;
  } catch (error) {
    logger.error('devAuthService -> loginAsMockUser', 'Mock login failed', error);
    throw error;
  }
};
