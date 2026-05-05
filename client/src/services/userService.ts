import apiClient from './apiClient';

import { type User, type ApiResponse } from '../types';
import type { RoomUserProfile } from '../types/focusRoomSocket';
import { logger } from '../utils/logger';

// Observe how clean this file is now because the interceptor handles the errors
// and type assertions are no longer needed thanks to explicit Axios generics!

export const fetchUsers = async (): Promise<User[]> => {
  try {
    const response = await apiClient.get<unknown, ApiResponse<User[]>>('/users');
    return response.data;
  } catch (error) {
    logger.error('userService -> fetchUsers', 'Failed to fetch users', error);
    throw error;
  }
};

export const createUser = async (userData: {
  name: string;
  email: string;
  role?: string;
}): Promise<User> => {
  try {
    const response = await apiClient.post<unknown, ApiResponse<User>>('/users', userData);
    return response.data;
  } catch (error) {
    logger.error('userService -> createUser', 'Failed to create user', error);
    throw error;
  }
};

export const deleteUser = async (id: string): Promise<void> => {
  try {
    await apiClient.delete(`/users/${id}`);
  } catch (error) {
    logger.error('userService -> deleteUser', 'Failed to delete user', error);
    throw error;
  }
};

// Batch-fetch the room-rendering view for a set of user ids. Returns whatever
// the server resolves; ids that don't match a user are simply absent. Empty
// input short-circuits without a network call.
export const fetchUsersByIds = async (ids: string[]): Promise<RoomUserProfile[]> => {
  if (ids.length === 0) return [];
  try {
    const response = await apiClient.get<unknown, ApiResponse<RoomUserProfile[]>>('/users/by-ids', {
      params: { ids: ids.join(',') },
    });
    return response.data;
  } catch (error) {
    logger.error('userService -> fetchUsersByIds', 'Failed to fetch users by ids', error);
    throw error;
  }
};
