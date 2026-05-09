import type { ApiResponse, BuildingApi, ClassroomApi } from '../types';
import { logger } from '../utils/logger';
import apiClient from './apiClient';

export interface ClassroomLookupResult {
  classroom: ClassroomApi;
  building: BuildingApi;
}

/**
 * Fetch a single classroom (with its building) by id. Used by
 * RoomRouteBinder on hard refresh / deep-link to rehydrate the active
 * room from the URL alone — no client-side persistence needed.
 *
 * Returns `null` when the server responds 404, so callers can route the
 * user back to / with a "Classroom not found" toast. Other errors
 * propagate.
 */
export const fetchClassroomById = async (
  classroomId: string
): Promise<ClassroomLookupResult | null> => {
  try {
    const response = await apiClient.get<unknown, ApiResponse<ClassroomLookupResult>>(
      `/classrooms/${classroomId}`
    );
    return response.data;
  } catch (error) {
    // apiClient throws an AxiosError-shaped object on non-2xx responses;
    // map 404 to null so the caller can branch on "not found" vs
    // "transient/network failure".
    const status = (error as { response?: { status?: number } })?.response?.status;
    if (status === 404) return null;
    logger.error('buildingService -> fetchClassroomById', 'Failed to fetch classroom', error);
    throw error;
  }
};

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

export interface OverviewMember {
  userId: string;
  /** Character sprite id (e.g. "character_1"); resolve via findCharacterSprite. */
  roomAvatarUrl: string;
  /** Empty string ⇒ hidden by privacy or unset; UI suppresses the line. */
  name: string;
  /** ISO 3166-1 alpha-2 country code; '' = hidden/unset. */
  nationality: string;
  major: string;
  classroomName: string;
  display: { kind: 'thought' | 'goal' | 'fallback'; text: string };
  lastThoughtAt: number | null;
}

export interface OverviewBuilding {
  buildingId: string;
  members: OverviewMember[];
}

export const fetchCampusOverview = async (): Promise<OverviewBuilding[]> => {
  try {
    const response = await apiClient.get<unknown, ApiResponse<{ buildings: OverviewBuilding[] }>>(
      '/buildings/overview'
    );
    return response.data.buildings;
  } catch (error) {
    logger.error('buildingService -> fetchCampusOverview', 'Failed to fetch overview', error);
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
