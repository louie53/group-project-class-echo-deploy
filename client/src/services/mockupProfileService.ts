import apiClient from './apiClient';

import { type ApiResponse, type User } from '../types';
import { type MockupProfileUpdatePayload } from '../types/mockupProfile';
import { logger } from '../utils/logger';

export const updateMyMockupProfile = async (payload: MockupProfileUpdatePayload): Promise<User> => {
  try {
    const response = await apiClient.patch<unknown, ApiResponse<User>>('/mockup/profile', payload);
    return response.data;
  } catch (error) {
    logger.error('mockupProfileService -> updateMyMockupProfile', 'Profile update failed', error);
    throw error;
  }
};
