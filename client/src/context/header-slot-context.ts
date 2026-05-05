import { createContext } from 'react';
import type { ReactNode } from 'react';

export interface HeaderSlotContextValue {
  slot: ReactNode | null;
  hidden: boolean;
  setSlot: (slot: ReactNode | null) => void;
  setHidden: (hidden: boolean) => void;
}

export const HeaderSlotContext = createContext<HeaderSlotContextValue | undefined>(undefined);
