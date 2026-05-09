import { useEffect, useState } from 'react';

import { fetchCampusOverview, type OverviewBuilding } from '../services/buildingService';
import { logger } from '../utils/logger';

// Bubbles cycle through their queue independently per building, so the
// snapshot only needs to refresh occasionally to fold in newly-arrived
// real users. A minute is plenty for that without wasting bandwidth.
const POLL_INTERVAL_MS = 60_000;

/**
 * Polls the Campus overview snapshot while `enabled` is true. Soft-fails
 * on network errors — keeps the previous snapshot visible so the per-
 * building cycle hooks can keep playing without disruption.
 */
export const useCampusOverview = (enabled: boolean) => {
  const [buildings, setBuildings] = useState<OverviewBuilding[]>([]);

  useEffect(() => {
    if (!enabled) return;

    let cancelled = false;

    const fetchOnce = async () => {
      try {
        const data = await fetchCampusOverview();
        if (!cancelled) setBuildings(data);
      } catch (error) {
        logger.error('useCampusOverview', 'Polling tick failed', error);
      }
    };

    void fetchOnce();
    const interval = window.setInterval(fetchOnce, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [enabled]);

  return { buildings };
};
