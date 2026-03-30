import React from 'react';
import { Outlet } from 'react-router-dom';
import Header from './Header';

const Styles: Record<string, React.CSSProperties> = {
  layoutContainer: {
    display: 'flex',
    flexDirection: 'column',
    minHeight: '100vh',
    width: '100%',
  },
  mainContent: {
    flex: 1,
    padding: '32px 48px',
    backgroundColor: '#f9fafb',
    boxSizing: 'border-box',
  },
};

const Layout: React.FC = () => {
  return (
    <div style={Styles.layoutContainer}>
      <Header />
      <main style={Styles.mainContent}>
        <Outlet />
      </main>
    </div>
  );
};

export default Layout;
