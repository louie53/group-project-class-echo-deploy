// Per-tab identity for focus-room session enforcement. Stored in
// sessionStorage so it survives page reloads (same tab → same id) but
// resets on tab close (new tab → new id), matching exactly the semantics
// of "one focus-room session per tab". The server uses this to tell
// apart a refresh of the active tab from another tab/device trying to
// take over.

const STORAGE_KEY = 'rh.focusRoom.tabId';

export const getFocusRoomTabId = (): string => {
  let id = sessionStorage.getItem(STORAGE_KEY);
  if (!id) {
    id = crypto.randomUUID();
    sessionStorage.setItem(STORAGE_KEY, id);
  }
  return id;
};
