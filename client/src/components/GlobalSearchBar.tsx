import { Loader2, MapPin } from 'lucide-react';
import { useEffect, useState, useRef } from 'react';

import { searchClassroomsGlobal } from '../services/buildingService';
import { Search, X } from './icons/PixelIcons';
import type { ClassroomApi } from '../types';

interface GlobalSearchBarProps {
  onSelectResult: (classroom: ClassroomApi) => void;
}

export default function GlobalSearchBar({ onSelectResult }: GlobalSearchBarProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<ClassroomApi[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);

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
          ) : (
            <div className="p-6 text-center text-[var(--ink-light)] text-sm">
              No rooms found matching "{query}"
            </div>
          )}
        </div>
      )}
    </div>
  );
}
