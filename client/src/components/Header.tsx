import React from 'react';
import type { ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { AlarmClock, Home, GraduationCap, User, LogOut } from './icons/PixelIcons';

import { useAuth } from '../hooks/useAuth';
import { useCurrentRoom } from '../hooks/useCurrentRoom';

interface HeaderProps {
  slot?: ReactNode | null;
  /**
   * Render the header with a fully transparent background and no border /
   * shadow, so it can float over a full-bleed page (e.g. the campus map).
   * Page content is responsible for ensuring sufficient contrast behind the
   * header text.
   */
  transparent?: boolean;
}

const Header: React.FC<HeaderProps> = ({ slot, transparent = false }) => {
  const { user, logout } = useAuth();
  const { currentRoom } = useCurrentRoom();
  const navigate = useNavigate();
  const location = useLocation();

  // Token-style color choices that depend on whether the header sits on the
  // dark brown wood-grain gradient (default) or floats transparently over a
  // page background (campus map). On dark, foreground text is light cream;
  // on transparent, we keep the legacy dark-on-light scheme.
  const fgText = transparent ? 'text-[var(--ink)]' : 'text-[#fff8f0]';
  const fgTextLight = transparent ? 'text-[var(--ink-light)]' : 'text-[#fff8f0]';
  const dividerBorder = transparent ? 'border-[var(--border)]' : 'border-[#fff8f0]/30';
  const brandShadow = transparent
    ? '[text-shadow:1px_1px_0_#f0e090]'
    : '[text-shadow:2px_2px_0_#5a3010,-1px_-1px_0_rgba(0,0,0,0.3)]';
  const navInactive = transparent
    ? 'text-[var(--ink)] hover:bg-[var(--bg-panel)] hover:border-[var(--border)] hover:text-[var(--ink)]'
    : 'text-[#fff8f0] hover:bg-[#fff8f0]/15 hover:border-[#fff8f0]/40 hover:text-[#fff8f0]';
  const logoutHover = transparent
    ? 'hover:bg-[var(--bg-panel)] hover:border-[var(--border)] hover:text-[var(--ink)]'
    : 'hover:bg-[#fff8f0]/15 hover:border-[#fff8f0]/40 hover:text-[#fff8f0]';

  const getNavLinkClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center gap-2 px-4 py-2 rounded-md font-medium text-sm transition-[transform,box-shadow] duration-75 ${
      isActive
        ? 'bg-[var(--gold-mid)] text-white border-2 border-[var(--shadow)] shadow-[2px_2px_0_0_var(--shadow)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0_0_var(--shadow)]'
        : `border-2 border-transparent ${navInactive}`
    }`;

  // The Study Room button is no longer a static NavLink. It either takes the
  // user back to the room they last entered (if any), or shows a toast
  // telling them to pick a classroom from the map first.
  const studyRoomTargetPath = currentRoom ? `/focus-room/${currentRoom.classroomId}` : null;
  const isStudyRoomActive =
    studyRoomTargetPath !== null && location.pathname === studyRoomTargetPath;
  const studyRoomClass = getNavLinkClass({ isActive: isStudyRoomActive });

  const handleStudyRoomClick = () => {
    if (studyRoomTargetPath && currentRoom) {
      // Forward the cached classroom + building so FocusRoomPage can render
      // the proper title without waiting on the snapshot context. The page
      // also falls back to the snapshot, so this state is a freshness hint
      // rather than the only source.
      navigate(studyRoomTargetPath, {
        state: {
          classroom: currentRoom.classroom,
          building: currentRoom.building,
        },
      });
      return;
    }
    toast.info("You haven't joined a classroom yet", {
      description: 'Pick a classroom from the campus map to start studying.',
      action: {
        label: 'Open map',
        onClick: () => navigate('/'),
      },
    });
  };

  return (
    <header
      className={`relative flex justify-between items-center px-6 h-[60px] font-sans box-border ${
        transparent
          ? 'bg-transparent'
          : 'bg-[linear-gradient(180deg,#b8845a_0%,#a07048_60%,#7a5030_100%)]'
      }`}
    >
      <div className="flex items-center gap-3 shrink-0">
        <AlarmClock className={transparent ? 'text-orange-600' : 'text-white'} size={28} />
        <span className={`font-['Press_Start_2P'] text-base ${fgText} ${brandShadow}`}>
          Rush Hours
        </span>
      </div>

      {/* Page-injected slot, anchored to the geometric center of the header so
          it stays visually centered regardless of brand/nav widths. The outer
          wrapper is pointer-events-none so it doesn't block nav clicks if the
          slot content happens to overlap on narrow viewports; the inner div
          re-enables pointer events for the slot itself. */}
      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 max-w-[60%] min-w-0 flex items-center justify-center px-4 pointer-events-none">
        <div className="pointer-events-auto min-w-0">{slot}</div>
      </div>

      <nav className="flex items-center gap-1 shrink-0">
        <NavLink to="/" className={getNavLinkClass} end>
          <Home size={18} />
          <span>Home</span>
        </NavLink>

        <button type="button" onClick={handleStudyRoomClick} className={studyRoomClass}>
          <GraduationCap size={18} />
          <span>Study Room</span>
        </button>

        <NavLink to="/profile" className={getNavLinkClass}>
          <User size={18} />
          <span>Profile</span>
        </NavLink>

        <div
          className={`flex items-center gap-2 ml-4 pl-4 border-l ${dividerBorder} ${fgTextLight} text-sm font-medium`}
        >
          <img
            src={
              user?.avatar ??
              'https://api.dicebear.com/7.x/pixel-art/svg?seed=ClassEcho&backgroundColor=faf3e2'
            }
            alt="User Avatar"
            className="w-8 h-8 rounded-none object-cover bg-[var(--bg-panel)] border-2 border-[var(--border)] [image-rendering:pixelated]"
          />
          <span>{user?.name ?? 'User'}</span>
          <button
            type="button"
            onClick={logout}
            className={`inline-flex items-center gap-1 px-2 py-1 rounded-md text-xs ${fgTextLight} border-2 border-transparent transition-[transform,box-shadow,background-color,border-color] duration-75 ${logoutHover} active:translate-x-[1px] active:translate-y-[1px]`}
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
