import React, { useState, useCallback } from 'react';
import type { ReactNode } from 'react';
import { Outlet } from 'react-router-dom';
import Header from './Header';
import { HeaderSlotContext } from '../context/header-slot-context';

const Layout: React.FC = () => {
  const [slot, setSlot] = useState<ReactNode | null>(null);
  const [hidden, setHidden] = useState(false);

  const setSlotStable = useCallback((next: ReactNode | null) => setSlot(next), []);
  const setHiddenStable = useCallback((next: boolean) => setHidden(next), []);

  return (
    <HeaderSlotContext.Provider
      value={{ slot, hidden, setSlot: setSlotStable, setHidden: setHiddenStable }}
    >
      <div className="flex flex-col min-h-screen w-full">
        {!hidden && <Header slot={slot} />}
        <main className="flex-1 bg-gray-50 box-border">
          <Outlet />
        </main>
      </div>
    </HeaderSlotContext.Provider>
  );
};

export default Layout;
