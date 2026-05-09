import { useEffect, useState } from 'react';

import { fetchCampusOverview, type OverviewBuilding } from '../services/buildingService';
import { logger } from '../utils/logger';

const POLL_INTERVAL_MS = 10_000;

/**
 * Polls the Campus overview snapshot every 10s while `enabled` is true.
 * On every poll after the initial fetch, advances `batchIndex` so cards
 * paginate through their members 3-at-a-time. Soft-fails on network
 * errors — keeps the previous snapshot visible until the next tick succeeds.
 */
export const useCampusOverview = (enabled: boolean) => {
  const [buildings, setBuildings] = useState<OverviewBuilding[]>([]);
  const [batchIndex, setBatchIndex] = useState(0);

  useEffect(() => {
    if (!enabled) return;

    // batchIndex intentionally not reset across enable/disable cycles —
    // `batchIndex % totalPages` wraps cleanly so any starting value yields
    // a valid page, and resuming where we left off gives the user
    // variety on re-entry rather than always seeing the same first page.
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
    const interval = window.setInterval(() => {
      setBatchIndex((i) => i + 1);
      void fetchOnce();
    }, POLL_INTERVAL_MS);

    return () => {
      cancelled = true;
      window.clearInterval(interval);
    };
  }, [enabled]);

  return { buildings, batchIndex };
};
