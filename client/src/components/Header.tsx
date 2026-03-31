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

const Header: React.FC = () => {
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

        <div className="flex items-center gap-2 ml-4 pl-4 border-l border-gray-200 cursor-pointer text-gray-600 text-sm font-medium hover:text-gray-900 transition-colors">
          <img
            src="https://api.dicebear.com/7.x/avataaars/svg?seed=Mia&backgroundColor=c0aede"
            alt="User Avatar"
            className="w-8 h-8 rounded-full object-cover bg-gray-200"
          />
          <span>You</span>
          <ChevronDown size={16} />
        </div>
      </nav>
    </header>
  );
};

export default Header;
