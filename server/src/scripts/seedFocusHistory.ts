/**
 * Seed script — generate realistic focus_history records for a user, so
 * the consumer side (Profile dashboard) can develop against real-shaped
 * data without needing the writer side running.
 *
 * Usage:
 *   npm run seed:focus-history -- --userId <id>
 *   npm run seed:focus-history -- --userId <id> --days 60
 *   npm run seed:focus-history -- --userId <id> --clear
 *
 * Flags:
 *   --userId <id>  (required) ObjectId of the user to seed for
 *   --days <n>     (default 30) how many days back to populate
 *   --clear        wipe this user's existing focus_history first
 *
 * What gets generated:
 *   - 0-7 sessions per weekday, 0-4 per weekend (with skip days)
 *   - mode focus:break ≈ 75:25
 *   - status: ~70% completed / ~15% stopped / ~10% left_room / ~5% disconnected
 *   - durations: focus 25/30/45/60min, break 5/10/15min (weighted toward shorter)
 *   - actualDurationSec: equals planned for completed; 10-90% of planned otherwise
 *   - time slots: peaks at 9-11 / 14-17 / 19-21, with a few 5-7am for Early Bird
 *   - localDate / localHour computed in Pacific/Auckland (matches writer side)
 *   - classroomId picked randomly from existing Classroom collection
 *
 * Distributions are intentionally hard-coded — the goal is "looks plausible
 * for charting", not "tunable". If consumer needs an extreme scenario
 * (zero-data user, super-active user) just edit the constants below or
 * fork a variant of this script.
 */

import dotenv from 'dotenv';
import mongoose, { Types } from 'mongoose';

dotenv.config();

import Classroom from '../models/Classroom';
import FocusHistory, { type FocusHistoryStatus } from '../models/FocusHistory';
import User from '../models/User';

// ─────────────────────────────────────────────────────────────
// Constants
// ─────────────────────────────────────────────────────────────

const TZ = 'Pacific/Auckland';

const GOAL_POOL: string[] = [
  'Finish CS 230 assignment 3',
  'Review CHEM 110 chapter 5',
  'Read theoretical physics paper',
  'Write essay on Mary Shelley',
  'Practice Spanish vocab — 100 cards',
  'Debug Python ML project',
  'Math problem set 4',
  'Study for midterm exam',
  'Read Foucault chapter 2',
  'Implement binary search tree',
  'Lecture notes recap',
  'Watch lecture replay',
  '',
  '',
];

const THOUGHT_POOL: string[] = [
  "Don't check phone",
  'Coffee break in 30 min',
  'Make outline first',
  'Email prof about Q3',
  'One step at a time',
  'Stay focused',
  'Almost there',
  'Just keep going',
  'Tea after this',
  'Phone is in the other room',
];

// Hour-of-day weights (sum doesn't have to be 1; we normalize at pick time).
// Slots cover 0-24 in 2h ranges — captures rough behavior peaks.
const TIME_SLOTS: Array<{ from: number; to: number; weight: number }> = [
  { from: 5, to: 7, weight: 5 }, // Early Bird material
  { from: 7, to: 9, weight: 8 },
  { from: 9, to: 11, weight: 22 }, // morning peak
  { from: 11, to: 13, weight: 8 },
  { from: 13, to: 15, weight: 12 },
  { from: 15, to: 17, weight: 18 }, // afternoon peak
  { from: 17, to: 19, weight: 8 },
  { from: 19, to: 21, weight: 12 }, // evening peak
  { from: 21, to: 23, weight: 5 },
  { from: 23, to: 25, weight: 2 }, // night owl (wraps to next-day 00-01)
];

// ─────────────────────────────────────────────────────────────
// Random helpers
// ─────────────────────────────────────────────────────────────

const pickRandom = <T>(arr: readonly T[]): T => arr[Math.floor(Math.random() * arr.length)];

const sessionsForDay = (dayOfWeek: number): number => {
  // 8% chance to skip a day entirely (sick day, busy weekend, etc.)
  if (Math.random() < 0.08) return 0;
  const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
  const r = Math.random();
  if (isWeekend) {
    if (r < 0.4) return 1;
    if (r < 0.7) return 2;
    if (r < 0.9) return 3;
    return 4;
  }
  if (r < 0.15) return 2;
  if (r < 0.45) return 3;
  if (r < 0.7) return 4;
  if (r < 0.85) return 5;
  if (r < 0.95) return 6;
  return 7;
};

const pickStatus = (): FocusHistoryStatus => {
  const r = Math.random();
  if (r < 0.7) return 'completed';
  if (r < 0.85) return 'stopped';
  if (r < 0.95) return 'left_room';
  return 'disconnected';
};

const pickMode = (): 'focus' | 'break' => (Math.random() < 0.75 ? 'focus' : 'break');

const pickPlannedSec = (mode: 'focus' | 'break'): number => {
  const r = Math.random();
  if (mode === 'focus') {
    if (r < 0.7) return 25 * 60;
    if (r < 0.85) return 30 * 60;
    if (r < 0.95) return 45 * 60;
    return 60 * 60;
  }
  if (r < 0.7) return 5 * 60;
  if (r < 0.9) return 10 * 60;
  return 15 * 60;
};

const pickActualSec = (plannedSec: number, status: FocusHistoryStatus): number => {
  if (status === 'completed') return plannedSec;
  // Partial: 10-90% of planned for the early-end statuses.
  const ratio = 0.1 + Math.random() * 0.8;
  return Math.floor(plannedSec * ratio);
};

const pickHourMin = (): { hour: number; minute: number } => {
  const total = TIME_SLOTS.reduce((s, slot) => s + slot.weight, 0);
  let r = Math.random() * total;
  for (const slot of TIME_SLOTS) {
    r -= slot.weight;
    if (r <= 0) {
      const rawHour = slot.from + Math.random() * (slot.to - slot.from);
      const hour = Math.floor(rawHour) % 24;
      const minute = Math.floor(Math.random() * 60);
      return { hour, minute };
    }
  }
  return { hour: 12, minute: 0 };
};

const pickThoughts = (): string[] => {
  // 40% chance of no thoughts at all (matching real-world usage where
  // most users don't bother filling them in every session).
  if (Math.random() < 0.4) return [];
  const n = 1 + Math.floor(Math.random() * 3);
  // Dedupe on the fly so we don't get the same thought twice.
  const set = new Set<string>();
  for (let i = 0; i < n * 2 && set.size < n; i++) {
    set.add(pickRandom(THOUGHT_POOL));
  }
  return Array.from(set);
};

// ─────────────────────────────────────────────────────────────
// Timezone helpers
// ─────────────────────────────────────────────────────────────

// Returns the offset (ms) such that:
//   localTimeAt(instant, tz) == new Date(instant.getTime() + offset).toUTC()
// In other words, +ve for tzs ahead of UTC.
const tzOffsetForInstant = (instant: Date, tz: string): number => {
  const dtf = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false,
  });
  const parts = dtf.formatToParts(instant);
  const get = (type: string): number =>
    parseInt(parts.find((p) => p.type === type)?.value || '0', 10);
  // formatToParts hour can be "24" for some locales at midnight — normalize.
  const localHour = get('hour') % 24;
  const localAsUTC = Date.UTC(
    get('year'),
    get('month') - 1,
    get('day'),
    localHour,
    get('minute'),
    get('second')
  );
  return localAsUTC - instant.getTime();
};

// Build a UTC Date such that, when read in `tz`, the local clock shows
// (year, month, day, hour, minute). Two-pass to handle DST without grief.
const makeInstantFromLocal = (
  year: number,
  month: number,
  day: number,
  hour: number,
  minute: number,
  tz: string
): Date => {
  const guess = new Date(Date.UTC(year, month - 1, day, hour, minute));
  const offsetMs = tzOffsetForInstant(guess, tz);
  return new Date(guess.getTime() - offsetMs);
};

const localDateFor = (instant: Date, tz: string): string =>
  instant.toLocaleDateString('en-CA', { timeZone: tz });

const localHourFor = (instant: Date, tz: string): number => {
  const hourStr = instant.toLocaleString('en-US', {
    timeZone: tz,
    hour: 'numeric',
    hour12: false,
  });
  return parseInt(hourStr, 10) % 24;
};

const todayLocalParts = (tz: string): { year: number; month: number; day: number } => {
  const now = new Date();
  const dtf = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = dtf.formatToParts(now);
  const get = (type: string): number =>
    parseInt(parts.find((p) => p.type === type)?.value || '0', 10);
  return { year: get('year'), month: get('month'), day: get('day') };
};

const addDaysToYMD = (
  y: number,
  m: number,
  d: number,
  delta: number
): { y: number; m: number; d: number } => {
  // UTC arithmetic is safe for calendar-day stepping because we only care
  // about the YYYY-MM-DD triple, never the UTC-clock hour.
  const date = new Date(Date.UTC(y, m - 1, d));
  date.setUTCDate(date.getUTCDate() + delta);
  return {
    y: date.getUTCFullYear(),
    m: date.getUTCMonth() + 1,
    d: date.getUTCDate(),
  };
};

const dayOfWeekForYMD = (y: number, m: number, d: number): number => {
  // 0=Sunday … 6=Saturday. Using UTC keeps it tz-agnostic; this is just
  // a day-of-week label, not a real instant.
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

// ─────────────────────────────────────────────────────────────
// Args
// ─────────────────────────────────────────────────────────────

interface CliArgs {
  userId: string;
  days: number;
  clear: boolean;
}

const printUsage = (): void => {
  console.info(`
Usage: npm run seed:focus-history -- --userId <id> [--days N] [--clear]

  --userId <id>  (required) ObjectId of the user to seed records for
  --days <n>     (default 30) days of history to generate
  --clear        wipe this user's existing focus_history first
`);
};

const parseArgs = (): CliArgs => {
  const argv = process.argv.slice(2);
  let userId = '';
  let days = 30;
  let clear = false;

  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i];
    if (arg === '--userId') {
      userId = argv[++i] || '';
    } else if (arg === '--days') {
      days = parseInt(argv[++i] || '30', 10);
    } else if (arg === '--clear') {
      clear = true;
    } else if (arg === '--help' || arg === '-h') {
      printUsage();
      process.exit(0);
    } else {
      console.error(`Unknown argument: ${arg}`);
      printUsage();
      process.exit(1);
    }
  }

  if (!userId) {
    console.error('Missing required --userId');
    printUsage();
    process.exit(1);
  }
  if (!Types.ObjectId.isValid(userId)) {
    console.error(`Invalid --userId (not a valid ObjectId): ${userId}`);
    process.exit(1);
  }
  if (!Number.isFinite(days) || days < 1 || days > 365) {
    console.error(`--days must be an integer between 1 and 365 (got ${days})`);
    process.exit(1);
  }

  return { userId, days, clear };
};

// ─────────────────────────────────────────────────────────────
// Main
// ─────────────────────────────────────────────────────────────

interface RecordPlan {
  userId: Types.ObjectId;
  classroomId: string;
  mode: 'focus' | 'break';
  goal: string;
  thoughts: string[];
  plannedDurationSec: number;
  actualDurationSec: number;
  startedAt: Date;
  endedAt: Date;
  status: FocusHistoryStatus;
  localDate: string;
  localHour: number;
  timezone: string;
}

const seed = async (): Promise<void> => {
  const args = parseArgs();
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error('❌  MONGODB_URI not set in .env');
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.info(`✅  Connected to MongoDB (db: ${mongoose.connection.name})`);

  // Verify the user exists — saves the consumer 10 minutes of "why is
  // my dashboard empty" debugging when they typo'd the id.
  const user = await User.findById(args.userId).lean();
  if (!user) {
    console.error(`❌  User not found: ${args.userId}`);
    await mongoose.disconnect();
    process.exit(1);
  }
  // Some User docs have a top-level `name`, some only have `email` — log
  // whichever is available.
  const userLabel =
    (user as { name?: string; email?: string }).name ||
    (user as { name?: string; email?: string }).email ||
    args.userId;
  console.info(`👤  Seeding for user "${userLabel}"`);

  // Need real classroom ids so the records reference something the
  // dashboard could potentially correlate with. If the classrooms aren't
  // seeded yet, bail with a clear hint.
  const classrooms = await Classroom.find({}).select('_id').limit(50).lean();
  if (classrooms.length === 0) {
    console.error('❌  No classrooms in DB. Run `npm run seed` first.');
    await mongoose.disconnect();
    process.exit(1);
  }
  const classroomIds = classrooms.map((c) =>
    (c._id as Types.ObjectId | string).toString()
  );

  if (args.clear) {
    const deleted = await FocusHistory.deleteMany({ userId: args.userId });
    console.info(`🗑️   Cleared ${deleted.deletedCount} existing focus_history records`);
  }

  // Generate
  const today = todayLocalParts(TZ);
  const now = new Date();
  const records: RecordPlan[] = [];
  let skippedDueToFutureClamp = 0;

  // Iterate from oldest to newest (just for nicer log output, doesn't
  // affect insert order).
  for (let dayOffset = args.days - 1; dayOffset >= 0; dayOffset--) {
    const { y, m, d } = addDaysToYMD(today.year, today.month, today.day, -dayOffset);
    const dayOfWeek = dayOfWeekForYMD(y, m, d);
    const sessionCount = sessionsForDay(dayOfWeek);

    for (let i = 0; i < sessionCount; i++) {
      const { hour, minute } = pickHourMin();
      const startedAt = makeInstantFromLocal(y, m, d, hour, minute, TZ);
      // Don't generate records that started in the future. Possible
      // when "today" is partway through and we draw a late-evening slot.
      if (startedAt > now) {
        skippedDueToFutureClamp++;
        continue;
      }

      const mode = pickMode();
      const planned = pickPlannedSec(mode);
      const status = pickStatus();
      const actual = pickActualSec(planned, status);
      const endedAt = new Date(startedAt.getTime() + actual * 1000);
      // Never let endedAt cross "now" either — pretend the session
      // ended exactly at now if it would have crossed.
      const clampedEndedAt = endedAt > now ? now : endedAt;
      const clampedActual = Math.floor((clampedEndedAt.getTime() - startedAt.getTime()) / 1000);

      records.push({
        userId: new Types.ObjectId(args.userId),
        classroomId: pickRandom(classroomIds),
        mode,
        goal: pickRandom(GOAL_POOL),
        thoughts: pickThoughts(),
        plannedDurationSec: planned,
        actualDurationSec: clampedActual,
        startedAt,
        endedAt: clampedEndedAt,
        status,
        localDate: localDateFor(startedAt, TZ),
        localHour: localHourFor(startedAt, TZ),
        timezone: TZ,
      });
    }
  }

  if (records.length === 0) {
    console.warn('⚠️   No records generated (RNG was unlucky?). Try re-running.');
    await mongoose.disconnect();
    process.exit(0);
  }

  // ordered:false so a single bad doc doesn't abort the whole insert.
  // Bulk insert is fast enough we don't bother chunking.
  const inserted = await FocusHistory.insertMany(records, { ordered: false });
  console.info(`🌱  Inserted ${inserted.length} focus_history records`);

  // Quick sanity rollup so the user can eyeball the result against
  // expectations.
  const totalFocusSec = records
    .filter((r) => r.mode === 'focus')
    .reduce((s, r) => s + r.actualDurationSec, 0);
  const totalBreakSec = records
    .filter((r) => r.mode === 'break')
    .reduce((s, r) => s + r.actualDurationSec, 0);
  const completed = records.filter((r) => r.status === 'completed').length;
  const stopped = records.filter((r) => r.status === 'stopped').length;
  const leftRoom = records.filter((r) => r.status === 'left_room').length;
  const disconnected = records.filter((r) => r.status === 'disconnected').length;

  console.info(`
📊  Summary:
    days covered:       ${args.days}
    total records:      ${records.length}
    focus actual time:  ${(totalFocusSec / 3600).toFixed(1)}h
    break actual time:  ${(totalBreakSec / 3600).toFixed(1)}h
    by status:
      completed:        ${completed} (${((completed / records.length) * 100).toFixed(0)}%)
      stopped:          ${stopped} (${((stopped / records.length) * 100).toFixed(0)}%)
      left_room:        ${leftRoom} (${((leftRoom / records.length) * 100).toFixed(0)}%)
      disconnected:     ${disconnected} (${((disconnected / records.length) * 100).toFixed(0)}%)
    skipped (future):   ${skippedDueToFutureClamp}
`);

  await mongoose.disconnect();
};

seed().catch(async (err) => {
  console.error('❌  Seed failed:', err);
  try {
    await mongoose.disconnect();
  } catch {
    /* noop */
  }
  process.exit(1);
});
