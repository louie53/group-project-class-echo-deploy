import { Loader2, MapPin, PlusCircle } from 'lucide-react';
import { useEffect, useState, useRef, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';

import { MAP_OVERLAYS } from '../constants/mapOverlays';
import { useCurrentRoom } from '../hooks/useCurrentRoom';
import {
  searchClassroomsGlobal,
  fetchBuildings,
  createClassroom,
} from '../services/buildingService';
import { Search, X } from './icons/PixelIcons';
import type { Building, BuildingApi, ClassroomApi } from '../types';

interface GlobalSearchBarProps {
  onSelectResult: (classroom: ClassroomApi) => void;
}

/**
 * Valid room-number pattern:
 *   - Optional 0-2 letter prefix  (e.g. G, B, L)
 *   - At least 1 digit
 *   - Optional "-" + more digits  (e.g. L1-01)
 * Examples that pass:  101, G01, B28, L1-01, 999
 * Examples that fail:  skajdflksad, abc, xyz123 (>2 letter prefix)
 */
const ROOM_NUMBER_REGEX = /^[A-Z]{0,2}\d{1,4}(-\d{1,4})?$/i;

/**
 * Checks whether the search query looks like a valid room identifier for one
 * of the known buildings.  A valid query has the form "{prefix}-{roomPart}"
 * where {prefix} matches a building's `buildingNumber` and {roomPart}
 * passes the room-number format check.
 *
 * Returns the matched building + the room-number portion, or null when the
 * format is not recognised.
 */
const parseQueryAsNewRoom = (
  query: string,
  buildings: BuildingApi[]
): { building: BuildingApi; roomPart: string } | null => {
  const dashIdx = query.indexOf('-');
  if (dashIdx <= 0) return null;

  const prefix = query.slice(0, dashIdx).toUpperCase();
  const roomPart = query.slice(dashIdx + 1).trim();
  if (!roomPart) return null;

  // Reject non-sensical room numbers like "skajdflksad"
  if (!ROOM_NUMBER_REGEX.test(roomPart)) return null;

  const matched = buildings.find((b) => b.buildingNumber.toUpperCase() === prefix);
  return matched ? { building: matched, roomPart } : null;
};

export default function GlobalSearchBar({ onSelectResult }: GlobalSearchBarProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ClassroomApi[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [buildings, setBuildings] = useState<BuildingApi[]>([]);
  const [isCreating, setIsCreating] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const { enterRoom } = useCurrentRoom();

  // Fetch buildings once on mount for prefix validation
  useEffect(() => {
    fetchBuildings()
      .then(setBuildings)
      .catch(() => {
        /* silently ignore – validation will just never match */
      });
  }, []);

  // Focus input when expanded
  useEffect(() => {
    if (isExpanded && inputRef.current) {
      inputRef.current.focus();
    }
  }, [isExpanded]);

  // Handle click outside to collapse
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        containerRef.current &&
        !containerRef.current.contains(event.target as Node) &&
        query.trim() === ''
      ) {
        setIsExpanded(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [query]);

  // Debounced search
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setIsLoading(false);
      return;
    }

    setIsLoading(true);
    const delayDebounceFn = setTimeout(async () => {
      try {
        const data = await searchClassroomsGlobal(trimmed);
        setResults(data);
      } catch {
        // Errors handled by service logger
        setResults([]);
      } finally {
        setIsLoading(false);
      }
    }, 400); // 400ms debounce

    return () => clearTimeout(delayDebounceFn);
  }, [query]);

  const handleSelect = (classroom: ClassroomApi) => {
    onSelectResult(classroom);
    setQuery('');
    setIsExpanded(false);
  };

  const handleClear = () => {
    setQuery('');
    if (inputRef.current) inputRef.current.focus();
  };

  const handleCreate = useCallback(
    async (building: BuildingApi, roomPart: string) => {
      setIsCreating(true);
      try {
        const newClassroom = await createClassroom(building._id, roomPart);
        // Attach building info (the API already populates it, but ensure it's set)
        const enriched: ClassroomApi = { ...newClassroom, building };

        // Direct-entry: take the user straight into the new room. The
        // alternative (zoom-to-building + open the BuildingBubble for room
        // selection) lives in CampusMap.handleSelectSearchResult and is
        // still used for picking an existing room from search results — to
        // revert this create flow back to that UX, replace the
        // enterRoom/navigate pair below with `onSelectResult(enriched);`
        const overlay = MAP_OVERLAYS[building.code];
        const fullBuilding: Building = overlay
          ? { ...building, ...overlay }
          : { ...building, x: 0, y: 0, w: 0, h: 0, color: '#888', icon: '🏫' };
        enterRoom(enriched._id, enriched, fullBuilding);
        navigate(`/focus-room/${enriched._id}`);

        setQuery('');
        setIsExpanded(false);
      } catch {
        // Service has already logged the error; surface it to the user
        // here since the silent failure was misleading.
        toast.error('Failed to create classroom');
      } finally {
        setIsCreating(false);
      }
    },
    [enterRoom, navigate]
  );

  // Derive whether the current query matches a valid building pattern
  const parsedNewRoom =
    !isLoading && results.length === 0 && query.trim()
      ? parseQueryAsNewRoom(query.trim(), buildings)
      : null;

  return (
    <div
      ref={containerRef}
      className={`global-search-bar absolute top-20 left-6 z-50 flex flex-col items-start scale-[0.6] origin-top-left transition-[width] duration-300 ease-in-out ${
        isExpanded ? 'w-[440px]' : 'w-[220px]'
      }`}
    >
      <div
        className={`relative flex items-center overflow-hidden transition-all duration-300 h-20 w-full bg-[var(--bg-panel)] border-2 border-[var(--shadow)] rounded-md text-[var(--ink)] shadow-[3px_3px_0_0_var(--shadow)] ${
          isExpanded
            ? ''
            : 'cursor-pointer hover:bg-[var(--bg)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-[2px_2px_0_0_var(--shadow)]'
        }`}
        onClick={() => !isExpanded && setIsExpanded(true)}
      >
        <div className="flex items-center justify-center w-20 h-20 flex-shrink-0 text-[var(--ink)]">
          <Search size={36} />
        </div>

        {/* Collapsed-state label so the affordance is obvious before the
            user clicks. Hidden under the expanded input via opacity, so the
            two states share the same horizontal slot and transition smoothly.
            Stacked on two lines so the collapsed button can stay compact. */}
        <div className="relative flex-1 h-full">
          <div
            className={`absolute inset-0 flex flex-col items-start justify-center pr-3 gap-1 font-['Press_Start_2P'] text-[13px] text-[var(--ink-light)] leading-tight transition-opacity duration-300 pointer-events-none ${
              isExpanded ? 'opacity-0' : 'opacity-100'
            }`}
          >
            <span>Search</span>
            <span>Classroom</span>
          </div>

          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search Classroom"
            className={`absolute inset-0 w-full h-full bg-transparent outline-none text-[var(--ink)] text-lg font-medium transition-opacity duration-300 whitespace-nowrap pr-2 placeholder:font-['Press_Start_2P'] placeholder:text-[13px] placeholder:text-[var(--ink-light)] ${
              isExpanded ? 'opacity-100' : 'opacity-0 pointer-events-none'
            }`}
            disabled={!isExpanded}
          />
        </div>

        {isExpanded && query && (
          <button
            onClick={handleClear}
            className="flex items-center justify-center w-14 h-full text-[var(--ink-light)] hover:text-[var(--ink)] transition-colors flex-shrink-0"
            title="Clear search"
          >
            <X size={20} />
          </button>
        )}
      </div>

      {/* Results Dropdown */}
      {isExpanded && (query.trim().length > 0 || isLoading) && (
        <div className="w-full mt-2 bg-[var(--bg-panel)] border-2 border-[var(--border)] rounded-md shadow-[3px_3px_0_0_var(--shadow)] max-h-[320px] overflow-y-auto animate-in fade-in slide-in-from-top-2 duration-200">
          {isLoading ? (
            <div className="flex items-center justify-center p-6 text-[var(--ink-light)]">
              <Loader2 size={24} className="animate-spin" />
            </div>
          ) : results.length > 0 ? (
            <ul className="py-2">
              {results.map((room) => (
                <li key={room._id}>
                  <button
                    className="w-full text-left px-4 py-3 hover:bg-[var(--bg)] transition-colors border-b border-[var(--border)]/30 last:border-0 group focus:outline-none focus:bg-[var(--bg)]"
                    onClick={() => handleSelect(room)}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-bold text-[15px] text-[var(--ink)] group-hover:text-[var(--gold-lo)] transition-colors">
                          {room.name}
                        </div>
                        <div className="text-xs text-[var(--ink-light)] mt-1 flex items-center gap-1 font-medium">
                          <MapPin size={12} />
                          {room.building ? room.building.name : 'Unknown Building'} (Floor{' '}
                          {room.floor})
                        </div>
                      </div>
                      <div className="text-[11px] font-bold text-[var(--ink-light)] bg-[var(--bg)] border border-[var(--border)] px-2 py-1 rounded tracking-wide uppercase">
                        {room.roomType.replace('_', ' ')}
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          ) : parsedNewRoom ? (
            /* ── Valid building prefix detected: offer to create the room ── */
            <div className="p-4">
              <p className="text-sm text-[var(--ink-light)] text-center mb-3">
                No classroom found matching &ldquo;{query}&rdquo;
              </p>
              <button
                id="create-and-join-btn"
                disabled={isCreating}
                onClick={() => handleCreate(parsedNewRoom.building, parsedNewRoom.roomPart)}
                className="w-full flex items-center justify-center gap-2 px-4 py-3
                           bg-[var(--gold-mid)] hover:bg-[var(--gold-lo)]
                           text-white font-semibold text-sm rounded-md
                           border-2 border-[var(--shadow)] shadow-[2px_2px_0_0_var(--shadow)]
                           active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0_0_var(--shadow)]
                           transition-[transform,box-shadow,background-color] duration-75
                           disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isCreating ? (
                  <Loader2 size={16} className="animate-spin" />
                ) : (
                  <PlusCircle size={16} />
                )}
                {isCreating
                  ? 'Creating room...'
                  : `Create & join ${parsedNewRoom.building.buildingNumber}-${parsedNewRoom.roomPart.toUpperCase()}`}
              </button>
              <p className="text-[11px] text-[var(--ink-light)] text-center mt-2 opacity-70">
                in {parsedNewRoom.building.name}
              </p>
            </div>
          ) : (
            /* ── No match at all: unrecognised building prefix or invalid format ── */
            <div className="p-4 text-center text-[var(--ink-light)] text-sm">
              <p className="mb-3">No rooms found matching &ldquo;{query}&rdquo;</p>
              {buildings.length > 0 && (
                <div className="text-left bg-[var(--bg)] border border-[var(--border)] rounded-md p-3">
                  <p className="text-[11px] font-bold text-[var(--ink-light)] uppercase tracking-wide mb-2">
                    To create a new room, use a valid prefix:
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {buildings.map((b) => (
                      <button
                        key={b._id}
                        onClick={() => setQuery(`${b.buildingNumber}-`)}
                        className="text-[11px] font-mono px-2 py-1 rounded
                                   bg-[var(--bg-panel)] border border-[var(--border)]
                                   text-[var(--ink)] hover:border-[var(--gold-mid)]
                                   hover:text-[var(--gold-mid)] transition-colors cursor-pointer"
                        title={b.name}
                      >
                        {b.buildingNumber}-
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
