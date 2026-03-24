import apiClient from './apiClient';

import { type User } from '../types';

// Observe how clean this file is now because the interceptor handles the errors
// and the baseURL is already configured.

export const fetchUsers = async (): Promise<User[]> => {
  // We type cast the response because interceptor bypasses AxiosResponse
  const response = await apiClient.get<{ data: User[] }>('/users');
  return (response as unknown as { data: User[] }).data; // Our backend returns { success: true, count: X, data: [...] }
};

export const createUser = async (userData: {
  name: string;
  email: string;
  role?: string;
}): Promise<User> => {
  const response = await apiClient.post<{ data: User }>('/users', userData);
  return (response as unknown as { data: User }).data;
};

export const deleteUser = async (id: string): Promise<void> => {
  await apiClient.delete(`/users/${id}`);
};
