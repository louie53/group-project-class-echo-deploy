// Avatar pools used at signup time so a brand-new user has something
// visually distinct out of the box instead of the same default sprite or
// the same Google profile photo as every other Google signup.
//
// PROFILE_AVATAR_IDS must stay in sync with the picker pool exposed by
// client/src/constants/profileAvatars.ts — currently 10 selectable IDs
// (avatar_1 .. avatar_10; avatar_0 is reserved for chat anonymisation).
// CLASSROOM_AVATAR_IDS must match client/src/constants/characterSprites.ts
// CHARACTER_SPRITES ids — currently 11 (character_1 .. character_11).
// Bump these here when the artist adds more.
//
// Storing IDs (not URLs) decouples DB values from frontend build
// artefacts: the client resolves an ID to its current hashed asset URL
// at render time, so deploys can change asset paths freely without
// orphaning every existing user's avatar.

export const PROFILE_AVATAR_IDS: ReadonlyArray<string> = [
  'avatar_1',
  'avatar_2',
  'avatar_3',
  'avatar_4',
  'avatar_5',
  'avatar_6',
  'avatar_7',
  'avatar_8',
  'avatar_9',
  'avatar_10',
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

export const randomProfileAvatar = (): string => pickOne(PROFILE_AVATAR_IDS);

export const randomClassroomAvatar = (): string => pickOne(CLASSROOM_AVATAR_IDS);
