// Centralized pixel-art icon wrappers backed by `pixelarticons` SVGs.
// Each export keeps a lucide-react-like API (size + className) so call sites
// can swap `import { Home } from 'lucide-react'` for
// `import { Home } from '../components/icons/PixelIcons'` with minimal change.
//
// Icons inherit color from `currentColor` (pixelarticons SVGs use
// fill="currentColor"), so styling via Tailwind text-* classes works.

import AlarmClockSvg from 'pixelarticons/svg/alarm-clock.svg?react';
import BookOpenSvg from 'pixelarticons/svg/book-open.svg?react';
import CancelSvg from 'pixelarticons/svg/cancel.svg?react';
import ChevronLeftSvg from 'pixelarticons/svg/chevron-left.svg?react';
import ChevronRightSvg from 'pixelarticons/svg/chevron-right.svg?react';
import ExpandSvg from 'pixelarticons/svg/expand.svg?react';
import HomeSvg from 'pixelarticons/svg/home.svg?react';
import LogoutSvg from 'pixelarticons/svg/logout.svg?react';
import CommentTextSvg from 'pixelarticons/svg/comment-text.svg?react';
import MessageSvg from 'pixelarticons/svg/message.svg?react';
import SearchSvg from 'pixelarticons/svg/search.svg?react';
import SendSvg from 'pixelarticons/svg/send.svg?react';
import UserSvg from 'pixelarticons/svg/user.svg?react';
import UsersSvg from 'pixelarticons/svg/users.svg?react';

interface PixelIconProps {
  size?: number;
  className?: string;
}

const make = (Svg: React.FC<React.SVGProps<SVGSVGElement>>) => {
  const Icon = ({ size = 18, className }: PixelIconProps) => (
    <Svg width={size} height={size} className={className} aria-hidden="true" />
  );
  return Icon;
};

// Drop-in replacements (matching lucide-react names where reasonable).
export const AlarmClock = make(AlarmClockSvg);
export const ChevronLeft = make(ChevronLeftSvg);
export const ChevronRight = make(ChevronRightSvg);
// `book-open` is the closest pixelarticons match for a "study" affordance —
// pixelarticons does not ship a graduation-cap icon.
export const GraduationCap = make(BookOpenSvg);
export const Home = make(HomeSvg);
export const LogOut = make(LogoutSvg);
// MessageCircle in lucide is the chat-bubble icon; pixelarticons `message`
// is the same speech-bubble shape.
export const MessageCircle = make(MessageSvg);
// `comment-text` shows a chat bubble with inner dialogue lines — more visually
// substantial than `message` at large sizes (e.g. 60px panel headers).
export const CommentText = make(CommentTextSvg);
// `expand` is the closest pixelarticons match for "enter fullscreen".
export const Maximize2 = make(ExpandSvg);
// pixelarticons has no dedicated minimize icon; use the X (`cancel`) for the
// "exit fullscreen" affordance — the button label still reads "Exit fullscreen".
export const Minimize2 = make(CancelSvg);
export const Search = make(SearchSvg);
export const Send = make(SendSvg);
export const User = make(UserSvg);
export const Users = make(UsersSvg);
// Lucide-compatible alias for the close/clear glyph (also `cancel.svg`).
export const X = make(CancelSvg);
