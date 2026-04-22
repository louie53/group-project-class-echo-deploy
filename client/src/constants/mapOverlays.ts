import type { MapOverlay } from '../types';

export const MAP_OVERLAYS: Record<string, MapOverlay> = {
  CLOCK_TOWER: { x: 42.5, y: 13, w: 15, h: 26, color: '#6366f1', icon: '🏛️' },
  ARTS_NORTH:  { x: 26,   y: 20, w: 13, h: 18, color: '#f97316', icon: '🎓' },
  SCIENCE:     { x: 60,   y: 15, w: 18, h: 21, color: '#3b82f6', icon: '🔬' },
  LIBRARY:     { x: 4,    y: 28, w: 10, h: 16, color: '#ef4444', icon: '📚' },
  REC_CENTRE:  { x: 1,    y: 65, w: 16, h: 25, color: '#14b8a6', icon: '🏃' },
  ARTS_SOUTH:  { x: 28,   y: 55, w: 14, h: 19, color: '#f59e0b', icon: '🎨' },
  ENGINEERING: { x: 59,   y: 64, w: 14, h: 16, color: '#10b981', icon: '⚙️' },
  BUSINESS:    { x: 82,   y: 47, w: 14, h: 16, color: '#8b5cf6', icon: '💼' },
};
