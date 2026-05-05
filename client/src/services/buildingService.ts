import type { ApiResponse, BuildingApi, ClassroomApi } from '../types';
import { logger } from '../utils/logger';
import apiClient from './apiClient';

export const fetchBuildings = async (): Promise<BuildingApi[]> => {
  try {
    const response = await apiClient.get<unknown, ApiResponse<BuildingApi[]>>('/buildings');
    return response.data;
  } catch (error) {
    logger.error('buildingService -> fetchBuildings', 'Failed to fetch buildings', error);
    throw error;
  }
};

export const fetchClassrooms = async (buildingId: string): Promise<ClassroomApi[]> => {
  try {
    const response = await apiClient.get<unknown, ApiResponse<ClassroomApi[]>>(
      `/buildings/${buildingId}/classrooms`
    );
    return response.data;
  } catch (error) {
    logger.error('buildingService -> fetchClassrooms', 'Failed to fetch classrooms', error);
    throw error;
  }
};
export const searchClassroomsGlobal = async (query: string): Promise<ClassroomApi[]> => {
  try {
    const response = await apiClient.get<unknown, ApiResponse<ClassroomApi[]>>(
      `/buildings/search/classrooms?q=${encodeURIComponent(query)}`
    );
    return response.data;
  } catch (error) {
    logger.error(
      'buildingService -> searchClassroomsGlobal',
      'Failed to search classrooms globally',
      error
    );
    throw error;
  }
};

export const createClassroom = async (
  buildingId: string,
  roomNumber: string
): Promise<ClassroomApi> => {
  try {
    const response = await apiClient.post<unknown, ApiResponse<ClassroomApi>>(
      `/buildings/${buildingId}/classrooms`,
      { roomNumber }
    );
    return response.data;
  } catch (error) {
    logger.error('buildingService -> createClassroom', 'Failed to create classroom', error);
    throw error;
  }
};
