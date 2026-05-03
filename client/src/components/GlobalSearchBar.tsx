import { Search, X, Loader2, MapPin } from 'lucide-react';
import { useEffect, useState, useRef } from 'react';

import { searchClassroomsGlobal } from '../services/buildingService';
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
      className={`global-search-bar absolute top-6 left-6 z-50 flex flex-col items-start transition-[width] duration-300 ease-in-out ${
        isExpanded ? 'w-80' : 'w-10'
      }`}
    >
      <div
        className={`relative flex items-center bg-white overflow-hidden transition-all duration-300 h-10 w-full ${
          isExpanded
            ? 'rounded-xl shadow-[0_8px_24px_rgba(0,0,0,0.12),0_0_0_1px_rgba(99,102,241,0.5)]'
            : 'rounded-xl shadow-[0_4px_12px_rgba(0,0,0,0.15),0_0_0_1px_rgba(0,0,0,0.05)] cursor-pointer hover:bg-slate-50'
        }`}
        onClick={() => !isExpanded && setIsExpanded(true)}
      >
        <div className="flex items-center justify-center w-10 h-10 flex-shrink-0 text-slate-700">
          <Search size={18} />
        </div>

        <input
          ref={inputRef}
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search building or room (e.g. 302 or 101)..."
          className={`flex-1 h-full bg-transparent outline-none text-slate-800 placeholder-slate-400 text-[13px] font-medium transition-opacity duration-300 whitespace-nowrap ${
            isExpanded ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
          disabled={!isExpanded}
        />

        {isExpanded && query && (
          <button
            onClick={handleClear}
            className="flex items-center justify-center w-10 h-full text-slate-400 hover:text-slate-600 transition-colors flex-shrink-0"
            title="Clear search"
          >
            <X size={16} />
          </button>
        )}
      </div>

      {/* Results Dropdown */}
      {isExpanded && (query.trim().length > 0 || isLoading) && (
        <div className="w-full mt-2 bg-white rounded-xl shadow-[0_12px_32px_rgba(0,0,0,0.15),0_0_0_1px_rgba(0,0,0,0.05)] max-h-[320px] overflow-y-auto animate-in fade-in slide-in-from-top-2 duration-200">
          {isLoading ? (
            <div className="flex items-center justify-center p-6 text-gray-400">
              <Loader2 size={24} className="animate-spin" />
            </div>
          ) : results.length > 0 ? (
            <ul className="py-2">
              {results.map((room) => (
                <li key={room._id}>
                  <button
                    className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors border-b border-slate-50 last:border-0 group focus:outline-none focus:bg-slate-50"
                    onClick={() => handleSelect(room)}
                  >
                    <div className="flex items-start justify-between">
                      <div>
                        <div className="font-bold text-[15px] text-slate-800 group-hover:text-indigo-600 transition-colors">
                          {room.name}
                        </div>
                        <div className="text-xs text-slate-500 mt-1 flex items-center gap-1 font-medium">
                          <MapPin size={12} className="text-slate-400" />
                          {room.building ? room.building.name : 'Unknown Building'} (Floor{' '}
                          {room.floor})
                        </div>
                      </div>
                      <div className="text-[11px] font-bold text-slate-500 bg-slate-100 px-2 py-1 rounded tracking-wide uppercase">
                        {room.roomType.replace('_', ' ')}
                      </div>
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="p-6 text-center text-gray-500 text-sm">
              No rooms found matching "{query}"
            </div>
          )}
        </div>
      )}
    </div>
  );
}
