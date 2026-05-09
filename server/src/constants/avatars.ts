// Avatar pools used at signup time so a brand-new user has something
// visually distinct out of the box instead of the same default sprite or
// the same Google profile photo as every other Google signup.
//
// PROFILE_AVATAR_PATHS must stay in sync with client/public/images/
// profileAvatar/*.png — currently 10 entries (1.png .. 10.png).
// CLASSROOM_AVATAR_IDS must match client/src/constants/characterSprites.ts
// CHARACTER_SPRITES ids — currently 11 (character_1 .. character_11).
// Bump these here when the artist adds more.

export const PROFILE_AVATAR_PATHS: ReadonlyArray<string> = [
  '/images/profileAvatar/1.png',
  '/images/profileAvatar/2.png',
  '/images/profileAvatar/3.png',
  '/images/profileAvatar/4.png',
  '/images/profileAvatar/5.png',
  '/images/profileAvatar/6.png',
  '/images/profileAvatar/7.png',
  '/images/profileAvatar/8.png',
  '/images/profileAvatar/9.png',
  '/images/profileAvatar/10.png',
];

export const CLASSROOM_AVATAR_IDS: ReadonlyArray<string> = [
  'character_1',
  'character_2',
  'character_3',
  'character_4',
  'character_5',
  'character_6',
  'character_7',
  'character_8',
  'character_9',
  'character_10',
  'character_11',
];

const pickOne = <T>(pool: ReadonlyArray<T>): T => pool[Math.floor(Math.random() * pool.length)];

export const randomProfileAvatar = (): string => pickOne(PROFILE_AVATAR_PATHS);

export const randomClassroomAvatar = (): string => pickOne(CLASSROOM_AVATAR_IDS);
