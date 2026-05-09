import { useCallback, useEffect, useRef, useState } from 'react';

import { MAP_OVERLAYS } from '../constants/mapOverlays';
import { fetchBuildings, fetchClassrooms } from '../services/buildingService';
import type { Building, ClassroomApi } from '../types';

/**
 * Manages all campus map data:
 * - building list (fetched from API, merged with map overlays)
 * - per-building classroom list (lazy-loaded and cached)
 * - active building / hover state
 * - search query and filtered results
 */
export const useCampusData = () => {
  const [buildings, setBuildings] = useState<Building[]>([]);
  const [classroomsCache, setClassroomsCache] = useState<Record<string, ClassroomApi[]>>({});
  const [classroomsLoading, setClassroomsLoading] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [query, setQuery] = useState('');
  const hideTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  // ── Fetch all buildings once on mount ──
  useEffect(() => {
    fetchBuildings()
      .then((data) => {
        const merged: Building[] = data
          .filter((b) => MAP_OVERLAYS[b.code])
          .map((b) => ({ ...b, ...MAP_OVERLAYS[b.code] }));
        setBuildings(merged);
      })
      .catch((err) => console.error('Failed to load buildings:', err));
  }, []);

  const activeBuilding = buildings.find((b) => b._id === activeId) ?? null;
  const activeClassrooms = activeId ? (classroomsCache[activeId] ?? []) : [];

  // ── Lazy-load classrooms for a building (cached by _id) ──
  // Sorted by roomNumber in natural order (numeric chunks compared as
  // numbers, letter chunks alphabetically) — handles mixed values like
  // '101', '999', '1001', 'B28', 'L1-01' the way a human would expect.
  // The backend's `.sort({ floor, roomNumber })` is plain string sort
  // and gives non-intuitive ordering (e.g. '1001' before '999'); we
  // override it client-side here.
  const loadClassrooms = useCallback(
    async (building: Building) => {
      if (classroomsCache[building._id]) return;
      setClassroomsLoading(true);
      try {
        const data = await fetchClassrooms(building._id);
        const sorted = [...data].sort((a, b) =>
          a.roomNumber.localeCompare(b.roomNumber, undefined, {
            numeric: true,
            sensitivity: 'base',
          })
        );
        setClassroomsCache((prev) => ({ ...prev, [building._id]: sorted }));
      } catch (err) {
        console.error('Failed to load classrooms:', err);
      } finally {
        setClassroomsLoading(false);
      }
    },
    [classroomsCache]
  );

  // ── Hover helpers ──
  const show = useCallback(
    (bldg: Building) => {
      if (hideTimer.current) clearTimeout(hideTimer.current);
      setActiveId((prev) => {
        if (prev !== bldg._id) setQuery('');
        return bldg._id;
      });
      loadClassrooms(bldg);
    },
    [loadClassrooms]
  );

  const scheduleHide = useCallback(() => {
    hideTimer.current = setTimeout(() => {
      setActiveId(null);
      setQuery('');
    }, 150);
  }, []);

  const cancelHide = useCallback(() => {
    if (hideTimer.current) clearTimeout(hideTimer.current);
  }, []);

  // ── Search filter (normalised + compact to handle spaces & case) ──
  const normalize = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim();
  const compact = (s: string) => s.toLowerCase().replace(/\s+/g, '');

  const filtered = activeClassrooms.filter((room) => {
    const haystack = `${room.roomNumber} ${room.name}`;
    const q = normalize(query);
    const qc = compact(query);
    return normalize(haystack).includes(q) || compact(haystack).includes(qc);
  });

  return {
    buildings,
    activeBuilding,
    activeClassrooms,
    classroomsLoading,
    query,
    setQuery,
    filtered,
    show,
    scheduleHide,
    cancelHide,
  };
};
