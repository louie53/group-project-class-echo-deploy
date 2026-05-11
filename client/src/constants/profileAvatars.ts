// Profile avatars (Header / Chat). Imported through Vite's asset pipeline
// so each build emits its own hashed URLs — the DB stores only the ID
// (`avatar_3`), and `resolveProfileAvatar()` maps that ID to the current
// build's URL at render time. Same shape as constants/characterSprites.ts.
//
// Why this matters: before this refactor the DB stored frontend-relative
// paths (`/images/profileAvatar/3.png`) that pointed at files in
// client/public/. Any deploy whose build didn't include those files
// served broken images for every user who had ever customised their
// avatar. With ID-based storage the DB is decoupled from build artefacts.
import avatar0 from '../assets/avatars/0.png';
import avatar1 from '../assets/avatars/1.png';
import avatar2 from '../assets/avatars/2.png';
import avatar3 from '../assets/avatars/3.png';
import avatar4 from '../assets/avatars/4.png';
import avatar5 from '../assets/avatars/5.png';
import avatar6 from '../assets/avatars/6.png';
import avatar7 from '../assets/avatars/7.png';
import avatar8 from '../assets/avatars/8.png';
import avatar9 from '../assets/avatars/9.png';
import avatar10 from '../assets/avatars/10.png';

export interface ProfileAvatar {
  id: string;
  src: string;
}

// avatar_0 is reserved for the anonymised display used in chat when the
// user has hidden their nickname (see chatSocket.getChatDisplayUser).
// 1..10 are the user-selectable picker options.
export const PROFILE_AVATAR_ANONYMOUS_ID = 'avatar_0';
export const DEFAULT_PROFILE_AVATAR_ID = 'avatar_1';

export const PROFILE_AVATARS: ProfileAvatar[] = [
  { id: 'avatar_0', src: avatar0 },
  { id: 'avatar_1', src: avatar1 },
  { id: 'avatar_2', src: avatar2 },
  { id: 'avatar_3', src: avatar3 },
  { id: 'avatar_4', src: avatar4 },
  { id: 'avatar_5', src: avatar5 },
  { id: 'avatar_6', src: avatar6 },
  { id: 'avatar_7', src: avatar7 },
  { id: 'avatar_8', src: avatar8 },
  { id: 'avatar_9', src: avatar9 },
  { id: 'avatar_10', src: avatar10 },
];

export const SELECTABLE_PROFILE_AVATARS: ProfileAvatar[] = PROFILE_AVATARS.filter(
  (a) => a.id !== PROFILE_AVATAR_ANONYMOUS_ID
);

const srcById = new Map(PROFILE_AVATARS.map((a) => [a.id, a.src]));
const DEFAULT_SRC = srcById.get(DEFAULT_PROFILE_AVATAR_ID) as string;

// Legacy clients saved `/images/profileAvatar/N.png` paths instead of
// IDs; map by number so old DB rows keep rendering. The next time the
// user touches their profile, the value is overwritten with the new ID.
const LEGACY_PATH_REGEX = /^\/images\/profileAvatar\/(\d+)\.png$/;

export const resolveProfileAvatar = (stored: string | undefined | null): string => {
  if (!stored) return DEFAULT_SRC;
  const direct = srcById.get(stored);
  if (direct) return direct;
  const legacyMatch = stored.match(LEGACY_PATH_REGEX);
  if (legacyMatch) {
    const mapped = srcById.get(`avatar_${legacyMatch[1]}`);
    if (mapped) return mapped;
  }
  // External avatars (Google profile picture for legacy users) — render
  // as-is. Newly created users get an ID via the random-profile-avatar
  // assignment at signup, so this path only matters for old accounts.
  if (stored.startsWith('http://') || stored.startsWith('https://')) return stored;
  return DEFAULT_SRC;
};
