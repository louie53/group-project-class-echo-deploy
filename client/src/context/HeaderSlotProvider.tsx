import React, { useCallback, useState } from 'react';
import type { ReactNode } from 'react';

import { HeaderSlotContext } from './header-slot-context';

// State lives at the App level (not inside Layout) so the FocusRoomHost — which
// is mounted as a sibling of all Routes so it survives navigation — can inject
// into the same Header slot that Layout consumes.
export const HeaderSlotProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [slot, setSlot] = useState<ReactNode | null>(null);
  const [hidden, setHidden] = useState(false);

  const setSlotStable = useCallback((next: ReactNode | null) => setSlot(next), []);
  const setHiddenStable = useCallback((next: boolean) => setHidden(next), []);

  return (
    <HeaderSlotContext.Provider
      value={{ slot, hidden, setSlot: setSlotStable, setHidden: setHiddenStable }}
    >
      {children}
    </HeaderSlotContext.Provider>
  );
};
