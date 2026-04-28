export interface MockupProfileUpdatePayload {
  name?: string;
  avatar?: string;
  nationality?: string;
  major?: string;
  roomAvatarUrl?: string;
}

const dicebear = (style: string, seed: string): string =>
  `https://api.dicebear.com/7.x/${style}/svg?seed=${encodeURIComponent(seed)}`;

export const PROFILE_AVATAR_PRESETS: string[] = [
  dicebear('avataaars', 'Alice'),
  dicebear('avataaars', 'Bob'),
  dicebear('avataaars', 'Carol'),
  dicebear('avataaars', 'David'),
  dicebear('avataaars', 'Emma'),
  dicebear('avataaars', 'Frank'),
];
