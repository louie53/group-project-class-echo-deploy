import { useEffect, useState } from 'react';

const CHANNEL_NAME = 'rushhours-tab-presence';

interface ClaimMessage {
  type: 'claim';
  userId: string;
  tabId: string;
  at: number;
}

const generateTabId = (): string => {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now()}-${Math.random().toString(36).slice(2)}`;
};

/**
 * Detects when the same authenticated account opens another tab in the
 * same browser. Uses BroadcastChannel — every tab announces its claim
 * on mount, and a listener that hears a *different* tab claim for the
 * same userId concludes it has been replaced.
 *
 * "Replaced" is decided by claim timestamp (later wins, with tabId as a
 * tiebreaker for the rare same-millisecond case) so two tabs racing on
 * mount converge deterministically — exactly one ends up kicked.
 *
 * Returns true once this tab has been kicked. Layered on top of the
 * server-side singleConnectionMiddleware: this catches the duplicate at
 * tab-open time, before the user even tries to enter a focus room.
 */
export const useTabPresence = (userId: string | null): boolean => {
  const [isKicked, setIsKicked] = useState(false);

  useEffect(() => {
    if (!userId) return;
    // Older browsers (very old Safari) don't support BroadcastChannel.
    // We silently no-op rather than introducing a fragile localStorage
    // shim — the server-side single-socket guard still backs us up.
    if (typeof BroadcastChannel === 'undefined') return;

    const tabId = generateTabId();
    const channel = new BroadcastChannel(CHANNEL_NAME);
    const myClaim: ClaimMessage = {
      type: 'claim',
      userId,
      tabId,
      at: Date.now(),
    };

    // Announce to every other tab in this browser. BroadcastChannel does
    // not echo to the sender, so the only consumers are sibling tabs.
    channel.postMessage(myClaim);

    const onMessage = (event: MessageEvent<ClaimMessage>) => {
      const msg = event.data;
      if (!msg || msg.type !== 'claim') return;
      if (msg.userId !== userId) return; // different account, ignore
      if (msg.tabId === tabId) return; // own claim (defensive — shouldn't happen)
      // Later wins. Same-ts tiebreak by lexicographic tabId so both
      // tabs reach the same verdict.
      const incomingWins =
        msg.at > myClaim.at || (msg.at === myClaim.at && msg.tabId > tabId);
      if (incomingWins) setIsKicked(true);
    };

    channel.addEventListener('message', onMessage);

    return () => {
      channel.removeEventListener('message', onMessage);
      channel.close();
    };
  }, [userId]);

  return isKicked;
};
