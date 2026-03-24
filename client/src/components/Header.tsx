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
import styles from './Header.module.css';

const Header: React.FC = () => {
  return (
    <header className={styles.header}>
      <div className={styles.leftSection}>
        <AlarmClock className={styles.logoIcon} size={28} />
        <span className={styles.title}>Rush Hours - Focus Room</span>
      </div>

      <nav className={styles.nav}>
        <NavLink
          to="/"
          className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ''}`}
          end
        >
          <Home size={18} />
          <span>Home</span>
        </NavLink>

        <NavLink
          to="/study-room"
          className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ''}`}
        >
          <GraduationCap size={18} />
          <span>Study Room</span>
        </NavLink>

        <NavLink
          to="/leaderboard"
          className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ''}`}
        >
          <Trophy size={18} />
          <span>Leaderboard</span>
        </NavLink>

        <NavLink
          to="/stats"
          className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ''}`}
        >
          <BarChart2 size={18} />
          <span>Stats</span>
        </NavLink>

        <NavLink
          to="/profile"
          className={({ isActive }) => `${styles.navItem} ${isActive ? styles.active : ''}`}
        >
          <User size={18} />
          <span>Profile</span>
        </NavLink>

        <div className={styles.profileArea}>
          <img
            /* Using a placeholder avatar from Dicebear matching the purple aesthetic */
            src="https://api.dicebear.com/7.x/avataaars/svg?seed=Mia&backgroundColor=c0aede"
            alt="User Avatar"
            className={styles.avatar}
          />
          <span>You</span>
          <ChevronDown size={16} />
        </div>
      </nav>
    </header>
  );
};

export default Header;
