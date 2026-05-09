// Pure data pools for mockupPresence. Per the project's mockup convention
// (docs/mockup-convention.md), the whole module name carries the `mockup`
// prefix so it's obviously demo material that can be ripped out cleanly.
//
// The buildRandomMockupPersona() composition only locks together
// name+countryCode (so we don't end up with "Hiro from Brazil"); major,
// goal, thoughts, and sprite are independent picks. Pool sizes are tuned
// for ~35 mock occupants total — large enough that duplicates within a
// boot are rare without making the data unmanageable.

const NAME_FLAG_TUPLES: ReadonlyArray<{ name: string; countryCode: string }> = [
  { name: 'Alex', countryCode: 'US' },
  { name: 'Maddy', countryCode: 'US' },
  { name: 'Tyler', countryCode: 'US' },
  { name: 'Jordan', countryCode: 'US' },
  { name: 'Mia', countryCode: 'GB' },
  { name: 'Oliver', countryCode: 'GB' },
  { name: 'Charlotte', countryCode: 'GB' },
  { name: 'Hiro', countryCode: 'JP' },
  { name: 'Yuki', countryCode: 'JP' },
  { name: 'Kenji', countryCode: 'JP' },
  { name: 'Jin', countryCode: 'KR' },
  { name: 'Soyeon', countryCode: 'KR' },
  { name: 'Wei', countryCode: 'CN' },
  { name: 'Lin', countryCode: 'CN' },
  { name: 'Mei', countryCode: 'CN' },
  { name: 'Lena', countryCode: 'DE' },
  { name: 'Lukas', countryCode: 'DE' },
  { name: 'Pierre', countryCode: 'FR' },
  { name: 'Camille', countryCode: 'FR' },
  { name: 'Marco', countryCode: 'IT' },
  { name: 'Giulia', countryCode: 'IT' },
  { name: 'Lucia', countryCode: 'ES' },
  { name: 'Diego', countryCode: 'ES' },
  { name: 'Yara', countryCode: 'BR' },
  { name: 'João', countryCode: 'BR' },
  { name: 'Mateo', countryCode: 'MX' },
  { name: 'Priya', countryCode: 'IN' },
  { name: 'Arjun', countryCode: 'IN' },
  { name: 'Chinedu', countryCode: 'NG' },
  { name: 'Omar', countryCode: 'EG' },
  { name: 'Aisha', countryCode: 'SA' },
  { name: 'Zoe', countryCode: 'AU' },
  { name: 'Liam', countryCode: 'AU' },
  { name: 'Aroha', countryCode: 'NZ' },
  { name: 'Noah', countryCode: 'CA' },
  { name: 'Emma', countryCode: 'CA' },
];

const MAJORS: ReadonlyArray<string> = [
  'Computer Science',
  'Software Engineering',
  'Mathematics',
  'Physics',
  'Chemistry',
  'Biology',
  'Mechanical Eng.',
  'Civil Eng.',
  'Architecture',
  'Economics',
  'Statistics',
  'Psychology',
  'Philosophy',
  'Linguistics',
  'History',
  'Music',
  'Fine Arts',
  'Marketing',
  'Finance',
  'Law',
];

const GOALS: ReadonlyArray<string> = [
  'Finish chapter 5 reading',
  'Wrap up algorithm assignment',
  'Push 90 mins of focus',
  'Get through the problem set',
  'Outline the term paper',
  'Drill 30 flashcards',
  'Edit the lab report draft',
  'Prep for tomorrow tutorial',
  'Polish final presentation',
  'Two coding problems today',
  'Finalize study notes',
  'Review yesterday lecture',
  'Two pomodoros, no distractions',
  'Submit before midnight',
  'Catch up on missed readings',
];

const THOUGHTS: ReadonlyArray<string> = [
  'The library AC is freezing today',
  'Why is calculus harder when it rains',
  'Need more coffee',
  'Is anyone else still on chapter 1?',
  '30 mins in, brain finally working',
  'Stuck on this proof',
  'Three more pomodoros to go',
  'Notes are a mess, regret',
  'Highlighter ran out, dramatic pause',
  'WiFi just blinked, panic',
  'Forgot lunch again',
  'Why is this textbook 800 pages',
  'Brain not braining',
  'Loud chewing alert at table 4',
  'Sun is out, can not see screen',
  'Will I ever understand pointers',
  'Almost done, almost',
  'One more video then I focus, promise',
  'Caffeine high incoming',
  'Group chat keeps pinging',
  'Eigenvalues are still tricky',
  'How does anyone do this in one sitting',
  'Took the cozy corner, life is good',
  'Snack break number four',
  'Spotify queue is dialed in',
  'Pen tapping is really therapeutic',
  'I should have started yesterday',
  'Beautifully procrastinating',
  'Lecture made zero sense',
  'Saw a duck on the way here',
  'Pencil broken twice already',
  'Battery at 12, where is the outlet',
  'If I close my eyes for one sec',
  'TA email is suspiciously detailed',
  'Stretch break, posture is gone',
  'Existing in this room is a flex',
  'I keep re-reading the same line',
  'Coffee too hot, then too cold',
  'Whiteboard marker mystery solved',
  'Skipped breakfast, regretting it',
  'Friend left, now it is just me',
  'Typo on slide 12 again',
  'Big yawn moment',
  'Hands are cold, mind is colder',
  'Why is this room SO quiet',
  'Flow state activated',
  'Looking out the window for inspiration',
  'Two hours feels like ten',
  'Clouds are way more interesting',
  'Just one more rep',
];

// Must match client/src/constants/characterSprites.ts CHARACTER_SPRITES ids.
// Duplicated here rather than imported so the server has no compile-time
// dependency on client code. If the client adds a 12th sprite, append here.
export const CHARACTER_IDS: ReadonlyArray<string> = [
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

const pickN = <T>(pool: ReadonlyArray<T>, n: number): T[] => {
  // Fisher–Yates partial — shuffle just enough for n picks without
  // mutating the pool.
  const copy = [...pool];
  for (let i = 0; i < Math.min(n, copy.length); i++) {
    const j = i + Math.floor(Math.random() * (copy.length - i));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy.slice(0, Math.min(n, copy.length));
};

export interface MockupPersona {
  name: string;
  /** ISO 3166-1 alpha-2 country code; flag rendering happens client-side. */
  nationality: string;
  major: string;
  /** character sprite id; resolved by client/src/constants/characterSprites. */
  roomAvatarUrl: string;
  goal: string;
  thoughts: string[];
  /** Synthetic "joined / last spoke" timestamp, scattered across the past
   *  5–30 minutes so overview ordering looks varied. */
  lastThoughtAt: number;
}

/**
 * Compose one mock persona by independently sampling each pool, except
 * name+countryCode which are kept together to avoid uncanny mismatches.
 * Callers should invoke once per mock occupant; thoughts/goals are not
 * deduplicated across mocks.
 *
 * The optional `roomAvatarUrl` override lets the factory enforce
 * per-room sprite uniqueness by feeding pre-shuffled sprite ids. Without
 * it the sprite is sampled freely from the whole pool.
 */
export const buildRandomMockupPersona = (overrides?: {
  roomAvatarUrl?: string;
}): MockupPersona => {
  const nameTuple = pickOne(NAME_FLAG_TUPLES);
  const major = pickOne(MAJORS);
  const goal = pickOne(GOALS);
  const sprite = overrides?.roomAvatarUrl ?? pickOne(CHARACTER_IDS);
  // 1–3 thoughts per mock, distinct.
  const thoughtCount = 1 + Math.floor(Math.random() * 3);
  const thoughts = pickN(THOUGHTS, thoughtCount);
  // Spread last-thought timestamp across the last 5–30 min window.
  const ageMs = (5 + Math.random() * 25) * 60_000;
  const lastThoughtAt = Date.now() - Math.floor(ageMs);

  return {
    name: nameTuple.name,
    nationality: nameTuple.countryCode,
    major,
    roomAvatarUrl: sprite,
    goal,
    thoughts,
    lastThoughtAt,
  };
};
