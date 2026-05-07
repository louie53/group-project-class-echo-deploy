import apiClient from './apiClient';

import { logger } from '../utils/logger';

// ⚠️ Both calls below are intentionally fire-and-forget at the call site.
// Failure modes (network drop, server 5xx) are NOT user-visible and we do
// not retry. Why: every FocusTimer happy path also triggers a server-side
// close on socket disconnect (see server/sockets/focusRoomSocket.ts), and
// records that escape both paths get TTL-deleted after 24h. Surfacing
// transient API errors here would just give users a confusing toast for
// a session that the backend has already taken care of.
//
// See docs/focus-history.md for the full close-trigger matrix.

/** Statuses that the client is allowed to assert on close. The
 *  'in_progress' creation state and the 'disconnected' server-bookkeeping
 *  state are both excluded by design. */
export type ClientCloseStatus = 'completed' | 'stopped' | 'left_room';

interface CreateParams {
  classroomId: string;
  mode: 'focus' | 'break';
  goal: string;
  thoughts: string[];
  /** User's commitment at Start time, in seconds. Captures any pre-start edit. */
  plannedDurationSec: number;
}

interface FocusHistoryRecord {
  _id: string;
  // We don't surface the rest to FocusTimer — only the id round-trips.
}

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

export const createFocusHistory = async (
  params: CreateParams
): Promise<FocusHistoryRecord> => {
  try {
    const response = await apiClient.post<unknown, ApiEnvelope<FocusHistoryRecord>>(
      '/focus-history',
      params
    );
    return response.data;
  } catch (error) {
    logger.warn(
      'focusHistoryClient -> createFocusHistory',
      'Failed to create focus history record',
      error
    );
    throw error;
  }
};

export const closeFocusHistory = async (
  id: string,
  status: ClientCloseStatus
): Promise<void> => {
  try {
    await apiClient.patch(`/focus-history/${id}/close`, { status });
  } catch (error) {
    // Swallow: the socket disconnect handler on the server will close it
    // independently, and the TTL is the final backstop.
    logger.warn(
      'focusHistoryClient -> closeFocusHistory',
      `Failed to close focus history record ${id}`,
      error
    );
  }
};
