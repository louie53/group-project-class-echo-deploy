import apiClient from './apiClient';

import { logger } from '../utils/logger';
import { getFocusRoomTabId } from '../utils/tabId';

interface ApiEnvelope<T> {
  success: boolean;
  data: T;
}

interface PreflightResult {
  allowed: boolean;
}

/**
 * Ask the server whether this tab is allowed to open a focus-room socket.
 * Returns true if no other tab/device is currently holding a session, or
 * if the existing session is this tab's own (refresh / reconnect). When
 * false, the caller should NOT open a socket and should surface the
 * "single window" message to the user.
 *
 * On network/server failure we return `true` (fail-open): the socket
 * middleware re-checks on connect and will still reject if needed, so
 * the worst case is a slightly less friendly UX (socket error instead of
 * pre-flight error) rather than a stuck loading state.
 */
export const preflightFocusRoomSession = async (): Promise<boolean> => {
  try {
    const tabId = getFocusRoomTabId();
    const response = await apiClient.get<unknown, ApiEnvelope<PreflightResult>>(
      '/focus-room/preflight',
      { params: { tabId } }
    );
    return response.data.allowed;
  } catch (error) {
    logger.warn(
      'focusRoomService -> preflightFocusRoomSession',
      'Preflight failed; falling through to socket-layer enforcement',
      error
    );
    return true;
  }
};
