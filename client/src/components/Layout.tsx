import React from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import Header from './Header';
import { useHeaderSlotContext } from '../hooks/useHeaderSlot';

// Routes that opt into the compact (~70%) header. Add to this list when a
// new content-heavy page wants more vertical real estate.
const isCompactPath = (pathname: string): boolean =>
  pathname.startsWith('/focus-room') || pathname === '/profile';

const Layout: React.FC = () => {
  const { slot, hidden } = useHeaderSlotContext();
  const location = useLocation();
  const compact = isCompactPath(location.pathname);

  return (
    <div className="flex flex-col min-h-screen w-full">
      {!hidden && <Header slot={slot} compact={compact} />}
      <main className="flex-1 bg-gray-50 box-border">
        <Outlet />
      </main>
    </div>
  );
};

export default Layout;
