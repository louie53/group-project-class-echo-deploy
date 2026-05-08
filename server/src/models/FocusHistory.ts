import mongoose, { Schema, Document, Types } from 'mongoose';

// See docs/focus-history.md — this is the single source of truth for what
// gets stored each time a user clicks Start in the FocusTimer. Schema
// changes MUST update that doc first.

export type FocusHistoryStatus =
  | 'in_progress'
  | 'completed'
  | 'stopped'
  | 'left_room'
  | 'disconnected';

export const FOCUS_HISTORY_STATUS_VALUES: FocusHistoryStatus[] = [
  'in_progress',
  'completed',
  'stopped',
  'left_room',
  'disconnected',
];

export interface IFocusHistory extends Document {
  userId: Types.ObjectId;
  classroomId: string;

  mode: 'focus' | 'break';
  goal: string;
  thoughts: string[];

  plannedDurationSec: number;
  actualDurationSec: number;

  startedAt: Date;
  endedAt: Date | null;

  status: FocusHistoryStatus;

  localDate: string;
  localHour: number;
  timezone: string;

  createdAt: Date;
  updatedAt: Date;
}

const focusHistorySchema = new Schema<IFocusHistory>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    classroomId: { type: String, required: true },

    // —— Session content snapshot (frozen at create time) ——
    // mode is immutable for a given record: the FocusTimer UI disables
    // the focus/break toggle while a record is in flight, so a
    // mid-session mode change is impossible by construction.
    mode: { type: String, enum: ['focus', 'break'], required: true },
    goal: { type: String, default: '' },
    thoughts: { type: [String], default: [] },

    // —— Durations ——
    // planned = the user's commitment at Start time; actual = wall-clock time
    // they actually spent (filled in at close). See doc for why both.
    plannedDurationSec: { type: Number, required: true, min: 1 },
    actualDurationSec: { type: Number, default: 0, min: 0 },

    // —— Time anchors ——
    startedAt: { type: Date, required: true, default: Date.now },
    endedAt: { type: Date, default: null },

    // —— State machine ——
    // Replaces an older `completed: Boolean` field. The doc explains why
    // an enum is preferable: extensibility + per-trigger forensics.
    status: {
      type: String,
      enum: FOCUS_HISTORY_STATUS_VALUES,
      required: true,
      default: 'in_progress',
    },

    // —— Materialized local time for cheap "by-day" / "by-hour" queries ——
    // See doc: avoids tz conversion in every aggregation pipeline and
    // lets time-of-day achievements (Early Bird etc.) hit an index.
    localDate: { type: String, required: true, match: /^\d{4}-\d{2}-\d{2}$/ },
    localHour: { type: Number, required: true, min: 0, max: 23 },
    timezone: { type: String, required: true },
  },
  {
    timestamps: true,
    collection: 'focus_history',
  }
);

focusHistorySchema.index({ userId: 1, startedAt: -1 });
focusHistorySchema.index({ userId: 1, localDate: 1 });
focusHistorySchema.index({ userId: 1, mode: 1, status: 1 });
focusHistorySchema.index({ userId: 1, mode: 1, localHour: 1 });

// TTL backstop: in-progress records older than 24h get auto-deleted.
// Normally the close paths (client API, socket disconnect) close records
// well before this; the TTL only catches "server crashed mid-session"
// orphans. See doc.
focusHistorySchema.index(
  { startedAt: 1 },
  {
    expireAfterSeconds: 86400,
    partialFilterExpression: { status: 'in_progress' },
  }
);

export default mongoose.model<IFocusHistory>('FocusHistory', focusHistorySchema);
