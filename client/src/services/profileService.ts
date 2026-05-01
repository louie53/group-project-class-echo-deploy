import apiClient from './apiClient';

import type { ApiResponse, ProfileDashboard } from '../types';
import { logger } from '../utils/logger';

export const fetchProfileDashboard = async (): Promise<ProfileDashboard> => {
  try {
    const response = await apiClient.get<unknown, ApiResponse<ProfileDashboard>>(
      '/profile/dashboard'
    );
    return response.data;
  } catch (error) {
    logger.error(
      'profileService -> fetchProfileDashboard',
      'Failed to fetch profile dashboard mock data',
      error
    );
    throw error;
  }
};
