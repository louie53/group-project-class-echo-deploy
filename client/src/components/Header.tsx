import React from 'react';
import { NavLink } from 'react-router-dom';
import {
  AlarmClock,
  Home,
  GraduationCap,
  Trophy,
  BarChart2,
  User,
  LogOut,
} from 'lucide-react';

import { useAuth } from '../hooks/useAuth';

const Header: React.FC = () => {
  const { user, logout } = useAuth();

  const getNavLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2 px-4 py-2 rounded-md font-medium text-sm transition-all duration-200 ${
      isActive ? 'bg-blue-600 text-white' : 'text-gray-600 hover:bg-gray-100 hover:text-gray-900'
    }`;

  return (
    <header className="flex justify-between items-center px-6 h-[60px] border-b border-gray-200 bg-white font-sans box-border">
      <div className="flex items-center gap-3">
        <AlarmClock className="text-orange-600" size={28} />
        <span className="font-bold text-lg text-gray-900">Rush Hours - Focus Room</span>
      </div>

      <nav className="flex items-center gap-1">
        <NavLink to="/" className={getNavLinkClass} end>
          <Home size={18} />
          <span>Home</span>
        </NavLink>

        <NavLink to="/study-room" className={getNavLinkClass}>
          <GraduationCap size={18} />
          <span>Study Room</span>
        </NavLink>

        <NavLink to="/leaderboard" className={getNavLinkClass}>
          <Trophy size={18} />
          <span>Leaderboard</span>
        </NavLink>

        <NavLink to="/stats" className={getNavLinkClass}>
          <BarChart2 size={18} />
          <span>Stats</span>
        </NavLink>

        <NavLink to="/profile" className={getNavLinkClass}>
          <User size={18} />
          <span>Profile</span>
        </NavLink>

        <div className="flex items-center gap-2 ml-4 pl-4 border-l border-gray-200 text-gray-600 text-sm font-medium">
          <img
            src={
              user?.avatar ??
              'https://api.dicebear.com/7.x/avataaars/svg?seed=ClassEcho&backgroundColor=d1d5db'
            }
            alt="User Avatar"
            className="w-8 h-8 rounded-full object-cover bg-gray-200"
          />
          <span>{user?.name ?? 'User'}</span>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs text-gray-600 transition-colors hover:bg-gray-100 hover:text-gray-900"
          >
            <LogOut size={14} />
            <span>Logout</span>
          </button>
        </div>
      </nav>
    </header>
  );
};

export default Header;
