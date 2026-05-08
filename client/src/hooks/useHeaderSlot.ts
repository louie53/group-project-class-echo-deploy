import { useContext, useEffect } from 'react';
import type { ReactNode } from 'react';

import { HeaderSlotContext } from '../context/header-slot-context';

export const useHeaderSlotContext = () => {
  const ctx = useContext(HeaderSlotContext);
  if (!ctx) {
    throw new Error('useHeaderSlotContext must be used within a HeaderSlotProvider');
  }
  return ctx;
};

/**
 * Inject content into the global Header. Pass `hidden: true` to hide the
 * whole Header (e.g. for fullscreen). State is cleared automatically when
 * the calling component unmounts.
 */
export const useHeaderSlot = (slot: ReactNode | null, options?: { hidden?: boolean }) => {
  const { setSlot, setHidden } = useHeaderSlotContext();
  const hidden = options?.hidden ?? false;

  useEffect(() => {
    setSlot(slot);
    setHidden(hidden);
    return () => {
      setSlot(null);
      setHidden(false);
    };
  }, [slot, hidden, setSlot, setHidden]);
};
