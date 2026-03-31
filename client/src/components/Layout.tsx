import React from 'react';
import { Outlet } from 'react-router-dom';
import Header from './Header';

const Layout: React.FC = () => {
  return (
    <div className="flex flex-col min-h-screen w-full">
      <Header />
      <main className="flex-1 py-8 px-12 bg-gray-50 box-border">
        <Outlet />
      </main>
    </div>
  );
};

export default Layout;
