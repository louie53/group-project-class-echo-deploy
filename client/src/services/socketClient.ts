import { io, type Socket } from 'socket.io-client';

import { getFocusRoomTabId } from '../utils/tabId';

const FOCUS_ROOM_NAMESPACE = '/focus-room';

const resolveSocketUrl = (): string | undefined => {
  // In dev, socket.io connects directly to the backend (Vite proxy doesn't
  // upgrade websocket by default for nested namespaces). Allow override.
  const explicit = import.meta.env.VITE_SOCKET_URL as string | undefined;
  if (explicit) return explicit;

  // Default: same host as the API base URL when present, else localhost:5001
  const apiUrl = import.meta.env.VITE_API_URL as string | undefined;
  if (apiUrl) {
    try {
      return new URL(apiUrl).origin;
    } catch {
      /* fall through */
    }
  }
  return 'http://localhost:5001';
};

export const createFocusRoomSocket = (token: string): Socket => {
  const baseUrl = resolveSocketUrl();
  return io(`${baseUrl}${FOCUS_ROOM_NAMESPACE}`, {
    auth: { token, tabId: getFocusRoomTabId() },
    autoConnect: true,
    transports: ['websocket', 'polling'],
  });
};
