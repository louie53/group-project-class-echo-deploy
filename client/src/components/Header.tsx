import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  AlarmClock,
  Home,
  GraduationCap,
  Trophy,
  BarChart2,
  User,
  ChevronDown,
} from 'lucide-react';

const Styles: Record<string, React.CSSProperties> = {
  header: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: '0 24px',
    height: '60px',
    borderBottom: '1px solid #e0e0e0',
    backgroundColor: '#fff',
    fontFamily: 'sans-serif',
    boxSizing: 'border-box',
  },
  leftSection: {
    display: 'flex',
    alignItems: 'center',
    gap: '12px',
  },
  logoIcon: {
    color: '#ea580c',
  },
  title: {
    fontWeight: 700,
    fontSize: '18px',
    color: '#111827',
  },
  nav: {
    display: 'flex',
    alignItems: 'center',
    gap: '4px',
  },
  navItem: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    padding: '8px 16px',
    borderRadius: '6px',
    color: '#4b5563',
    textDecoration: 'none',
    fontWeight: 500,
    fontSize: '14px',
    transition: 'all 0.2s',
  },
  activeNavItem: {
    backgroundColor: '#2563eb',
    color: '#fff',
  },
  profileArea: {
    display: 'flex',
    alignItems: 'center',
    gap: '8px',
    marginLeft: '16px',
    paddingLeft: '16px',
    borderLeft: '1px solid #e5e7eb',
    cursor: 'pointer',
    color: '#4b5563',
    fontSize: '14px',
    fontWeight: 500,
  },
  avatar: {
    width: '32px',
    height: '32px',
    borderRadius: '50%',
    objectFit: 'cover',
    backgroundColor: '#e5e7eb',
  },
};

const Header: React.FC = () => {
  return (
    <header style={Styles.header}>
      <div style={Styles.leftSection}>
        <AlarmClock style={Styles.logoIcon} size={28} />
        <span style={Styles.title}>Rush Hours - Focus Room</span>
      </div>

      <nav style={Styles.nav}>
        <NavLink
          to="/"
          style={({ isActive }) => ({
            ...Styles.navItem,
            ...(isActive ? Styles.activeNavItem : {}),
          })}
          end
        >
          <Home size={18} />
          <span>Home</span>
        </NavLink>

        <NavLink
          to="/study-room"
          style={({ isActive }) => ({
            ...Styles.navItem,
            ...(isActive ? Styles.activeNavItem : {}),
          })}
        >
          <GraduationCap size={18} />
          <span>Study Room</span>
        </NavLink>

        <NavLink
          to="/leaderboard"
          style={({ isActive }) => ({
            ...Styles.navItem,
            ...(isActive ? Styles.activeNavItem : {}),
          })}
        >
          <Trophy size={18} />
          <span>Leaderboard</span>
        </NavLink>

        <NavLink
          to="/stats"
          style={({ isActive }) => ({
            ...Styles.navItem,
            ...(isActive ? Styles.activeNavItem : {}),
          })}
        >
          <BarChart2 size={18} />
          <span>Stats</span>
        </NavLink>

        <NavLink
          to="/profile"
          style={({ isActive }) => ({
            ...Styles.navItem,
            ...(isActive ? Styles.activeNavItem : {}),
          })}
        >
          <User size={18} />
          <span>Profile</span>
        </NavLink>

        <div style={Styles.profileArea}>
          <img
            src="https://api.dicebear.com/7.x/avataaars/svg?seed=Mia&backgroundColor=c0aede"
            alt="User Avatar"
            style={Styles.avatar}
          />
          <span>You</span>
          <ChevronDown size={16} />
        </div>
      </nav>
    </header>
  );
};

export default Header;
