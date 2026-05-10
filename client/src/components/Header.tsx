import React, { useEffect, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { NavLink, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { Home, GraduationCap, User, LogOut } from './icons/PixelIcons';

import { useAuth } from '../hooks/useAuth';
import { useCurrentRoom } from '../hooks/useCurrentRoom';
import logoImg from '../assets/ui/logo.png';

interface HeaderProps {
  slot?: ReactNode | null;
  /**
   * Render the header with a fully transparent background and no border /
   * shadow, so it can float over a full-bleed page (e.g. the campus map).
   * Page content is responsible for ensuring sufficient contrast behind the
   * header text.
   */
  transparent?: boolean;
  /**
   * Compact (~70%) variant for content-heavy pages (FocusRoom, Profile)
   * where every vertical pixel matters. Uses smaller icons, fonts, and
   * paddings; the height drops from 60px to 42px.
   */
  compact?: boolean;
}

// Public so consumers (e.g. FocusRoomHost) can match their own top-offset
// to the actual header height when compact mode is in effect.
export const HEADER_HEIGHT_NORMAL = 60;
export const HEADER_HEIGHT_COMPACT = 42;

const Header: React.FC<HeaderProps> = ({ slot, transparent = false, compact = false }) => {
  const { user, logout } = useAuth();
  const { current } = useCurrentRoom();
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

  // Compact variant maps each size cluster to its ~70% counterpart. We pick
  // discrete Tailwind sizes (rather than transform: scale) so click targets
  // and text rendering stay crisp.
  const navItemBase = compact
    ? 'flex items-center gap-1.5 px-3 py-1 rounded-md font-medium text-xs'
    : 'flex items-center gap-2 px-4 py-2 rounded-md font-medium text-sm';
  const getNavLinkClass = ({ isActive }: { isActive: boolean }) =>
    `${navItemBase} transition-[transform,box-shadow] duration-75 ${
      isActive
        ? 'bg-[var(--gold-mid)] text-white border-2 border-[var(--shadow)] shadow-[2px_2px_0_0_var(--shadow)] active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0_0_var(--shadow)]'
        : `border-2 border-transparent ${navInactive}`
    }`;

  // Refs + measurement-driven shift for the absolutely-centered slot. The
  // slot tries to sit at the viewport's true horizontal midpoint; if its
  // right edge would crowd the nav (or its left edge the brand), we shift
  // it just enough to leave a small gap. Recomputed on any size change.
  const headerRef = useRef<HTMLElement>(null);
  const brandRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLElement>(null);
  const slotInnerRef = useRef<HTMLDivElement>(null);
  const [slotShiftPx, setSlotShiftPx] = useState(0);

  useEffect(() => {
    const recompute = () => {
      const headerEl = headerRef.current;
      const brandEl = brandRef.current;
      const navEl = navRef.current;
      const slotEl = slotInnerRef.current;
      if (!headerEl || !brandEl || !navEl || !slotEl) return;

      const headerRect = headerEl.getBoundingClientRect();
      const brandRect = brandEl.getBoundingClientRect();
      const navRect = navEl.getBoundingClientRect();
      const slotWidth = slotEl.offsetWidth;
      // No slot content (e.g. on /profile) — nothing to position.
      if (slotWidth === 0) {
        setSlotShiftPx(0);
        return;
      }

      // Min gap between slot and either neighbor before we start shifting.
      const MARGIN = 12;
      const centerX = headerRect.left + headerRect.width / 2;
      const slotLeftCentered = centerX - slotWidth / 2;
      const slotRightCentered = centerX + slotWidth / 2;

      let shift = 0;
      // Right collision with nav — pull slot left.
      if (slotRightCentered > navRect.left - MARGIN) {
        shift = navRect.left - MARGIN - slotRightCentered;
      }
      // After the leftward shift (if any), make sure we still clear the
      // brand on the left. If both sides collide simultaneously, we choose
      // to honor brand-clearance — slot may then visually overflow into
      // nav, which is acceptable since the alternative (overflowing into
      // brand) reads worse.
      if (slotLeftCentered + shift < brandRect.right + MARGIN) {
        shift = brandRect.right + MARGIN - slotLeftCentered;
      }

      setSlotShiftPx((prev) => (prev === shift ? prev : shift));
    };

    // Defer the initial measurement so the setState lands in a microtask
    // rather than synchronously inside the effect body (matches the
    // project's react-hooks/set-state-in-effect lint rule).
    const initTimer = window.setTimeout(recompute, 0);

    const observer = new ResizeObserver(recompute);
    if (headerRef.current) observer.observe(headerRef.current);
    if (brandRef.current) observer.observe(brandRef.current);
    if (navRef.current) observer.observe(navRef.current);
    if (slotInnerRef.current) observer.observe(slotInnerRef.current);

    return () => {
      window.clearTimeout(initTimer);
      observer.disconnect();
    };
    // `slot` and `compact` in deps so a slot-content swap or a
    // normal/compact transition forces a fresh measurement immediately
    // (the ResizeObserver will fire anyway, but only after layout — this
    // shaves the visible flash on prop changes).
  }, [slot, compact]);

  const headerHeight = compact ? HEADER_HEIGHT_COMPACT : HEADER_HEIGHT_NORMAL;
  const headerPadX = compact ? 'px-4' : 'px-6';
  const brandGap = compact ? 'gap-2' : 'gap-3';
  const brandIconSize = compact ? 20 : 28;
  const brandText = compact ? 'text-xs' : 'text-base';
  const slotPadX = compact ? 'px-3' : 'px-4';
  const navIconSize = compact ? 14 : 18;
  const dividerSpacing = compact ? 'ml-3 pl-3 gap-1.5' : 'ml-4 pl-4 gap-2';
  const dividerText = compact ? 'text-xs' : 'text-sm';
  const avatarSize = compact ? 'w-6 h-6' : 'w-8 h-8';
  const logoutPad = compact ? 'px-1.5 py-0.5' : 'px-2 py-1';
  const logoutText = compact ? 'text-[10px]' : 'text-xs';
  const logoutIconSize = compact ? 12 : 14;

  // Study Room navigates back to the focus-room URL the user is currently a
  // member of. The Host is mounted at App level and stays alive across
  // navigation, so no react-router state needs to be forwarded — the URL
  // change alone is enough to make the Host visible again.
  const studyRoomTargetPath = current ? `/focus-room/${current.classroomId}` : null;
  const isStudyRoomActive =
    studyRoomTargetPath !== null && location.pathname === studyRoomTargetPath;
  const studyRoomClass = getNavLinkClass({ isActive: isStudyRoomActive });

  const handleStudyRoomClick = () => {
    if (studyRoomTargetPath) {
      navigate(studyRoomTargetPath);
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
      ref={headerRef}
      style={{ height: headerHeight }}
      className={`relative flex justify-between items-center ${headerPadX} font-sans box-border ${
        transparent
          ? 'bg-transparent'
          : 'bg-[linear-gradient(180deg,#b8845a_0%,#a07048_60%,#7a5030_100%)]'
      }`}
    >
      <div ref={brandRef} className={`flex items-center ${brandGap} shrink-0`}>
        <img
          src={logoImg}
          alt="Rush Hours"
          width={brandIconSize}
          height={brandIconSize}
          className="[image-rendering:pixelated] shrink-0"
        />
        <span className={`font-['Press_Start_2P'] ${brandText} ${fgText} ${brandShadow}`}>
          Rush Hours
        </span>
      </div>

      {/* Page-injected slot — absolutely positioned at the header's true
          horizontal midpoint and shifted via JS to avoid colliding with
          the brand or nav. The wrapper itself is pointer-events:none so
          clicks pass through to brand/nav whenever they sit underneath
          (the slot's interactive content is opted back in below). */}
      <div
        className={`absolute top-0 bottom-0 flex items-center pointer-events-none ${slotPadX}`}
        style={{
          left: '50%',
          transform: `translateX(calc(-50% + ${slotShiftPx}px))`,
        }}
      >
        <div ref={slotInnerRef} className="min-w-0 pointer-events-auto">
          {slot}
        </div>
      </div>

      <nav ref={navRef} className="flex items-center gap-1 shrink-0">
        <NavLink to="/" className={getNavLinkClass} end>
          <Home size={navIconSize} />
          <span>Home</span>
        </NavLink>

        <button type="button" onClick={handleStudyRoomClick} className={studyRoomClass}>
          <GraduationCap size={navIconSize} />
          <span>Study Room</span>
        </button>

        <NavLink to="/profile" className={getNavLinkClass}>
          <User size={navIconSize} />
          <span>Profile</span>
        </NavLink>

        <div
          className={`flex items-center ${dividerSpacing} border-l ${dividerBorder} ${fgTextLight} ${dividerText} font-medium`}
        >
          <img
            src={
              user?.avatar ??
              'https://api.dicebear.com/7.x/pixel-art/svg?seed=ClassEcho&backgroundColor=faf3e2'
            }
            alt="User Avatar"
            className={`${avatarSize} rounded-none object-cover bg-[var(--bg-panel)] border-2 border-[var(--border)] [image-rendering:pixelated]`}
          />
          <span>{user?.name ?? 'User'}</span>
          <button
            type="button"
            onClick={logout}
            className={`inline-flex items-center gap-1 ${logoutPad} rounded-md ${logoutText} ${fgTextLight} border-2 border-transparent transition-[transform,box-shadow,background-color,border-color] duration-75 ${logoutHover} active:translate-x-[1px] active:translate-y-[1px]`}
          >
            <LogOut size={logoutIconSize} />
            <span>Logout</span>
          </button>
        </div>
      </nav>
    </header>
  );
};

export default Header;
