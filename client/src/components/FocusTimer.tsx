import { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import type { FocusRoomMemberStatus } from '../types/focusRoomSocket';
import {
  closeFocusHistory,
  createFocusHistory,
  type ClientCloseStatus,
} from '../services/focusHistoryClient';
import '../styles/stardew.css';
import focusBtnImg from '../assets/ui/Focus.png';
import breakBtnImg from '../assets/ui/Break.png';
import startBtnImg from '../assets/ui/Start.png';
import pauseBtnImg from '../assets/ui/Pause.png';
import resetBtnImg from '../assets/ui/Reset.png';

// Two short pixel-style beeps via the Web Audio API. Avoids shipping an
// audio file for a one-off sound. Wrapped in try/catch so a blocked
// AudioContext (older browsers, autoplay policies before user gesture)
// doesn't take the rest of the timer-zero handling down with it.
const playChime = (): void => {
  try {
    const Ctx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Ctx) return;
    const ctx = new Ctx();
    const beep = (startOffset: number, freq: number) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.value = freq;
      // Quick attack + decay envelope so it sounds like a chime rather
      // than a held tone.
      const t0 = ctx.currentTime + startOffset;
      gain.gain.setValueAtTime(0, t0);
      gain.gain.linearRampToValueAtTime(0.18, t0 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.35);
      osc.connect(gain).connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + 0.4);
    };
    beep(0, 880); // A5
    beep(0.18, 1175); // D6
    // Free the context after the second beep finishes.
    window.setTimeout(() => void ctx.close(), 800);
  } catch {
    // Audio is a nice-to-have; never block on it.
  }
};

interface FocusTimerProps {
  /**
   * Classroom this timer's focus_history records get tagged with. The
   * FocusRoomHost passes the same value as React `key`, so a classroom
   * switch remounts FocusTimer and our unmount cleanup closes any
   * in-flight record. See docs/focus-history.md.
   */
  classroomId: string;
  onStart: (payload: FocusRoomMemberStatus) => void;
  /**
   * Fires when the user clicks the Start button (both fresh start and resume
   * from pause). Lets the parent react to the user committing to focus mode,
   * e.g. to slide the timer panel out of the way.
   */
  onTimerStart?: () => void;
}

type NoteItem = { text: string; display: boolean };

// ── Timer constants ──────────────────────────────────────────────
const DEFAULT_FOCUS = 25 * 60;
const DEFAULT_BREAK = 10 * 60;
const MAX_CHARS = 100;

// Section help copy. Surfaced via the ⓘ icon next to each section title;
// kept here so the wording is easy to edit without hunting through JSX.
const OBJECTIVE_HELP =
  "Your goal for this focus session. Saved to your study history when you hit Start. Toggle 'Share in room' to display it above your character so people nearby can see what you're working on.";
const RANDOM_THOUGHTS_HELP =
  "Anything on your mind right now — quick notes, vents, reminders. Saved with your session when you hit Start. Use 'Share in room' on each line to choose which ones show above your character.";

// Small "?" badge next to a section title that reveals a styled tooltip
// on hover or keyboard focus. The tooltip is portalled to document.body
// because the FocusTimer's own scroll container would otherwise clip it
// when it extends past the sidebar's right edge. CSS lives in
// stardew.css (.sdv-help / .sdv-help-tooltip).
const HelpHint = ({ text }: { text: string }) => {
  const iconRef = useRef<HTMLSpanElement>(null);
  const [pos, setPos] = useState<{ top: number; left: number } | null>(null);

  const showTooltip = () => {
    const rect = iconRef.current?.getBoundingClientRect();
    if (!rect) return;
    // 6px below the icon, left edge aligned with icon's right edge so the
    // tooltip extends rightward into the room view area instead of
    // overflowing past the left edge of the viewport.
    setPos({ top: rect.bottom + 6, left: rect.right + 4 });
  };
  const hideTooltip = () => setPos(null);

  return (
    <span
      ref={iconRef}
      className="sdv-help"
      tabIndex={0}
      role="note"
      aria-label="What is this?"
      onMouseEnter={showTooltip}
      onMouseLeave={hideTooltip}
      onFocus={showTooltip}
      onBlur={hideTooltip}
    >
      <span aria-hidden="true">?</span>
      {pos &&
        createPortal(
          <div className="sdv-help-tooltip" role="tooltip" style={{ top: pos.top, left: pos.left }}>
            {text}
          </div>,
          document.body
        )}
    </span>
  );
};

// Default `display: true` — users opt out, not in. The Show toggle only gates
// what appears above the character; empty text is filtered out by buildStatus
// regardless, so a checked-but-empty row doesn't leak anything.
const EMPTY_OBJECTIVES = (): NoteItem[] => [{ text: '', display: true }];
const EMPTY_MIND_NOTES = (): NoteItem[] => [
  { text: '', display: true },
  { text: '', display: true },
];

function secsToDisplay(secs: number): string {
  const m = String(Math.floor(secs / 60)).padStart(2, '0');
  const s = String(secs % 60).padStart(2, '0');
  return `${m}:${s}`;
}

/** Build room status from current arrays — only display=true items are included. */
function buildStatus(objs: NoteItem[], notes: NoteItem[]): FocusRoomMemberStatus {
  const visibleObjs = objs.filter((o) => o.display && o.text.trim());
  const visibleNotes = notes.filter((n) => n.display && n.text.trim());
  return {
    goal: visibleObjs[0]?.text ?? '',
    thoughts: [...visibleObjs.slice(1).map((o) => o.text), ...visibleNotes.map((n) => n.text)],
  };
}

const FocusTimer = ({ classroomId, onStart, onTimerStart }: FocusTimerProps) => {
  // ── Timer state ──────────────────────────────────────────────
  const [mode, setMode] = useState<'focus' | 'break'>('focus');
  const [isRunning, setIsRunning] = useState(false);
  const [timeLeft, setTimeLeft] = useState(DEFAULT_FOCUS);
  const [editing, setEditing] = useState(false);
  const [editMins, setEditMins] = useState('');
  const [editSecs, setEditSecs] = useState('');
  const minsInputRef = useRef<HTMLInputElement>(null);
  const secsInputRef = useRef<HTMLInputElement>(null);

  // ── Note state ───────────────────────────────────────────────
  const [objectives, setObjectives] = useState<NoteItem[]>(EMPTY_OBJECTIVES);
  const [mindNotes, setMindNotes] = useState<NoteItem[]>(EMPTY_MIND_NOTES);

  // ── Timer-zero modal ─────────────────────────────────────────
  // Persistent (no auto-dismiss) so the user doesn't miss the cue if they
  // were away from the screen. `null` = hidden; otherwise the value records
  // which mode just ended so we can pick the right copy.
  const [timeUpMode, setTimeUpMode] = useState<'focus' | 'break' | null>(null);
  // Last duration the user actually committed to (set on Start). Used to
  // restore the display when the time-up modal is dismissed, so the user
  // doesn't have to re-enter the same minutes from 00:00.
  const committedSecRef = useRef<number | null>(null);

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const onStartRef = useRef(onStart);
  useEffect(() => {
    onStartRef.current = onStart;
  }, [onStart]);
  const onTimerStartRef = useRef(onTimerStart);
  useEffect(() => {
    onTimerStartRef.current = onTimerStart;
  }, [onTimerStart]);

  // ── focus_history bookkeeping ────────────────────────────────
  // Holds the in-flight record id between Fresh Start and the next close.
  // Lives in a ref so async callbacks (create.then, intervals) don't
  // capture stale values. See docs/focus-history.md for the full
  // Fresh-Start-vs-Resume rule.
  const recordIdRef = useRef<string | null>(null);
  // Idempotent close + clear. Safe to call when no record is in flight.
  const finalizeRecord = (status: ClientCloseStatus) => {
    const id = recordIdRef.current;
    if (!id) return;
    recordIdRef.current = null;
    void closeFocusHistory(id, status);
  };

  // Unmount cleanup catches the "user truly leaves the room" path:
  //   leaveRoom() → host unmounts → FocusTimer unmounts.
  // Also catches classroom switches because FocusRoomHost passes
  // classroomId as React key. Server-side socket disconnect is the
  // independent backstop; both are idempotent on the same record.
  useEffect(
    () => () => {
      finalizeRecord('left_room');
    },
    []
  );

  // Mode is read inside the interval below to pick the right toast text.
  // The UX prevents mode changes mid-run, so a closure-captured value
  // would actually be correct — but using a ref keeps eslint happy
  // without re-creating the interval on mode changes.
  const modeRef = useRef(mode);
  useEffect(() => {
    modeRef.current = mode;
  }, [mode]);

  // ── Timer tick ───────────────────────────────────────────────
  useEffect(() => {
    if (!isRunning) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      return;
    }
    intervalRef.current = setInterval(() => {
      // Track whether the counter hit zero inside the updater (synchronously),
      // then stop the interval and flip isRunning in the same callback tick —
      // this avoids calling setState directly in the effect body.
      let hitZero = false;
      setTimeLeft((prev) => {
        if (prev <= 1) {
          hitZero = true;
          return 0;
        }
        return prev - 1;
      });
      if (hitZero) {
        clearInterval(intervalRef.current!);
        setIsRunning(false);
        // Timer ran to zero — close as 'completed' and surface a chime
        // + a centered persistent modal (instead of a fading toast) so
        // the user can't miss it. UI unlocks underneath the modal so a
        // new session can be started as soon as it's dismissed. See
        // docs/focus-history.md for the countdown-zero behavior.
        finalizeRecord('completed');
        playChime();
        setTimeUpMode(modeRef.current);
      }
    }, 1000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning]);

  // ── Note handlers ────────────────────────────────────────────
  // Pure local-state updates. Status is pushed to the room only on Start
  // (see handleStartPause); typing and toggling Show do NOT broadcast.
  const handleObjectiveText = (idx: number, val: string) => {
    setObjectives((prev) =>
      prev.map((o, i) => (i === idx ? { ...o, text: val.slice(0, MAX_CHARS) } : o))
    );
  };

  const handleObjectiveDisplay = (idx: number) => {
    setObjectives((prev) => prev.map((o, i) => (i === idx ? { ...o, display: !o.display } : o)));
  };

  const handleMindNoteText = (idx: number, val: string) => {
    setMindNotes((prev) =>
      prev.map((n, i) => (i === idx ? { ...n, text: val.slice(0, MAX_CHARS) } : n))
    );
  };

  const handleMindNoteDisplay = (idx: number) => {
    setMindNotes((prev) => prev.map((n, i) => (i === idx ? { ...n, display: !n.display } : n)));
  };

  // ── Timer controls ───────────────────────────────────────────
  const handleModeSelect = (next: 'focus' | 'break') => {
    if (next === mode) return;
    // Locked while actively running; pausing first is required so the
    // in-flight record can be cleanly closed before a new mode begins.
    if (isRunning) return;
    // If switching from a paused-but-not-stopped state, close the record.
    finalizeRecord('stopped');
    setMode(next);
    setTimeLeft(next === 'focus' ? DEFAULT_FOCUS : DEFAULT_BREAK);
  };

  const handleStartPause = () => {
    if (isRunning) {
      // Pause is purely client-side — the in-flight record stays open;
      // we close it only on the explicit close triggers.
      if (intervalRef.current) clearInterval(intervalRef.current);
      setIsRunning(false);
      return;
    }

    // The committed duration: timeLeft if the user already had a value,
    // otherwise the mode default. setTimeLeft is async, so we compute
    // this once and reuse for both the display reset and the
    // focus_history record.
    const committedSec = timeLeft > 0 ? timeLeft : mode === 'focus' ? DEFAULT_FOCUS : DEFAULT_BREAK;
    if (timeLeft === 0) setTimeLeft(committedSec);
    setIsRunning(true);
    onTimerStartRef.current?.();
    // Single status push — uses the snapshot of inputs at Start time;
    // subsequent edits stay local until the next Fresh Start.
    const statusSnapshot = buildStatus(objectives, mindNotes);
    onStartRef.current(statusSnapshot);

    // Remember the committed duration so handleTimeUpDismiss can restore
    // the display once the timer hits 0 — otherwise the user is left
    // staring at 00:00 and has to re-enter the same minutes.
    committedSecRef.current = committedSec;

    if (recordIdRef.current) {
      // Resume from Pause — record already in flight, do not write again.
      return;
    }

    // Fresh Start: persist the same committed duration to focus_history.
    void createFocusHistory({
      classroomId,
      mode,
      goal: statusSnapshot.goal,
      thoughts: statusSnapshot.thoughts,
      plannedDurationSec: committedSec,
    })
      .then((rec) => {
        recordIdRef.current = rec._id;
      })
      .catch(() => {
        // Already logged in the service. Leave recordIdRef null so the
        // next Start gets retried as a Fresh Start (rather than mistakenly
        // treated as Resume against a non-existent record).
      });
  };

  // The "Stop" button (formerly "Reset") — user explicitly ends the
  // in-flight session. Display restores to the user's last committed
  // duration so a second attempt picks up at their chosen length, not
  // the mode's default. Falls back to the mode default if there's no
  // prior commitment yet (i.e. they hit Stop before ever starting).
  const handleStop = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setIsRunning(false);
    setTimeLeft(committedSecRef.current ?? (mode === 'focus' ? DEFAULT_FOCUS : DEFAULT_BREAK));
    finalizeRecord('stopped');
  };

  const handleDisplayClick = () => {
    if (!isRunning && !editing) {
      setEditMins(String(Math.floor(timeLeft / 60)).padStart(2, '0'));
      setEditSecs(String(timeLeft % 60).padStart(2, '0'));
      setEditing(true);
    }
  };

  const commitEdit = () => {
    const m = Math.min(parseInt(editMins || '0', 10), 99);
    const s = Math.min(parseInt(editSecs || '0', 10), 59);
    const total = m * 60 + s;
    if (total > 0) setTimeLeft(total);
    setEditing(false);
  };

  const handleTimerBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    const related = e.relatedTarget as Element | null;
    if (related === minsInputRef.current || related === secsInputRef.current) return;
    commitEdit();
  };

  // Closes the time-up modal AND restores the timer display to whatever
  // the user committed to on their last Start, so they can hit Start
  // again without re-entering the minutes from 00:00.
  const handleTimeUpDismiss = () => {
    if (committedSecRef.current != null) {
      setTimeLeft(committedSecRef.current);
    }
    setTimeUpMode(null);
  };

  // ESC dismisses the modal too — mouse users get "click anywhere",
  // keyboard users get an equivalent affordance.
  useEffect(() => {
    if (!timeUpMode) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') handleTimeUpDismiss();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [timeUpMode]);

  // ── Render ───────────────────────────────────────────────────
  return (
    <aside
      className="sdv-sidebar"
      style={{ width: '100%', minWidth: 0, maxWidth: 'none', height: '100%', minHeight: 0 }}
    >
      {/* ── Scrollable body ── */}
      <div className="sdv-body">
        {/* Timer display — click to edit when paused */}
        <div
          className="sdv-timer-display"
          onClick={handleDisplayClick}
          title={!isRunning ? 'Click to edit' : ''}
          style={{ cursor: !isRunning ? 'text' : 'default' }}
        >
          {editing ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <input
                ref={minsInputRef}
                className="sdv-timer-input"
                style={{ width: '2.5ch', padding: 0, textAlign: 'center' }}
                autoFocus
                value={editMins}
                maxLength={2}
                inputMode="numeric"
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '').slice(0, 2);
                  setEditMins(v);
                  if (v.length === 2) secsInputRef.current?.focus();
                }}
                onBlur={handleTimerBlur}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitEdit();
                  if (e.key === 'Escape') setEditing(false);
                  if (e.key === 'Tab') {
                    e.preventDefault();
                    secsInputRef.current?.focus();
                  }
                }}
              />
              <span
                className="sdv-timer-text"
                style={{ display: 'inline', flexShrink: 0, userSelect: 'none' }}
              >
                :
              </span>
              <input
                ref={secsInputRef}
                className="sdv-timer-input"
                style={{ width: '2.5ch', padding: 0, textAlign: 'center' }}
                value={editSecs}
                maxLength={2}
                inputMode="numeric"
                onChange={(e) => {
                  const v = e.target.value.replace(/\D/g, '').slice(0, 2);
                  setEditSecs(v);
                }}
                onBlur={handleTimerBlur}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') commitEdit();
                  if (e.key === 'Escape') setEditing(false);
                  if (e.key === 'Backspace' && !editSecs) minsInputRef.current?.focus();
                  if (e.key === 'Tab') {
                    e.preventDefault();
                    minsInputRef.current?.focus();
                  }
                }}
              />
            </div>
          ) : (
            <span className="sdv-timer-text">{secsToDisplay(timeLeft)}</span>
          )}
        </div>

        <div className="sdv-divider" />

        {/* Focus / Break toggle. Locked (not disabled) while a record is
            in flight — using disabled would make the UA stylesheet override
            sdv-mode-active opacity and hide which mode is selected. The
            handleModeSelect guard already blocks switches mid-session. */}
        <p className="sdv-section-title">Select Focus Type</p>
        <div className="sdv-mode-toggle">
          <button
            className={`sdv-mode-btn${mode === 'focus' ? ' sdv-mode-active' : ' sdv-mode-dimmed'}`}
            onClick={() => handleModeSelect('focus')}
            style={isRunning ? { cursor: 'not-allowed' } : undefined}
            title={isRunning ? 'Pause first to switch mode' : 'Focus mode'}
          >
            <img className="sdv-btn-img" src={focusBtnImg} alt="Focus" />
          </button>
          <button
            className={`sdv-mode-btn${mode === 'break' ? ' sdv-mode-active' : ' sdv-mode-dimmed'}`}
            onClick={() => handleModeSelect('break')}
            style={isRunning ? { cursor: 'not-allowed' } : undefined}
            title={isRunning ? 'Pause first to switch mode' : 'Break mode'}
          >
            <img className="sdv-btn-img" src={breakBtnImg} alt="Break" />
          </button>
        </div>

        {/* <div className="sdv-divider" /> */}

        {/* Start/Pause + Reset */}
        <div className="sdv-btn-grid">
          <button
            className="sdv-btn"
            onClick={handleStartPause}
            title={isRunning ? 'Pause' : 'Start'}
          >
            <img
              className="sdv-btn-img"
              src={isRunning ? pauseBtnImg : startBtnImg}
              alt={isRunning ? 'Pause' : 'Start'}
            />
          </button>
          <button className="sdv-btn" onClick={handleStop} title="Stop">
            {/* Image asset still named Reset.png — keeping the file name
                stable since the icon glyph itself works either way. */}
            <img className="sdv-btn-img" src={resetBtnImg} alt="Stop" />
          </button>
        </div>

        <div className="sdv-divider" />

        {/* ── Objectives ── */}
        <div className="sdv-section-title-row">
          <p className="sdv-section-title">Objective</p>
          <HelpHint text={OBJECTIVE_HELP} />
        </div>
        {objectives.map((obj, idx) => (
          <div key={idx} className="sdv-objective-row">
            <textarea
              className="sdv-mind-input"
              rows={3}
              value={obj.text}
              onChange={(e) => handleObjectiveText(idx, e.target.value)}
              placeholder="Type objective..."
              maxLength={MAX_CHARS}
            />
            <label className="sdv-display-label">
              <input
                type="checkbox"
                className="sdv-display-checkbox"
                checked={obj.display}
                onChange={() => handleObjectiveDisplay(idx)}
              />
              <span>Share in room</span>
            </label>
          </div>
        ))}

        {/* <div className="sdv-divider" /> */}

        {/* ── Random Thoughts ── */}
        <div className="sdv-section-title-row">
          <p className="sdv-section-title">Random Thoughts</p>
          <HelpHint text={RANDOM_THOUGHTS_HELP} />
        </div>
        {mindNotes.map((note, idx) => (
          <div key={idx} className="sdv-mind-row">
            <span className="sdv-cloud-icon">☁️</span>
            <div className="sdv-mind-col">
              <textarea
                className="sdv-mind-input"
                rows={3}
                value={note.text}
                onChange={(e) => handleMindNoteText(idx, e.target.value)}
                placeholder="Type something..."
                maxLength={MAX_CHARS}
              />
              <label className="sdv-display-label">
                <input
                  type="checkbox"
                  className="sdv-display-checkbox"
                  checked={note.display}
                  onChange={() => handleMindNoteDisplay(idx)}
                />
                <span>Share in room</span>
              </label>
            </div>
          </div>
        ))}

        <div className="sdv-spacer" />
      </div>

      {/* ── Pixel grass footer ── */}
      <div className="sdv-footer">
        <div
          style={{
            height: 28,
            background: 'linear-gradient(180deg, #b8845a 0%, #a07048 60%, #7a5030 100%)',
          }}
        />
      </div>

      {/* Persistent timer-zero modal. Portalled so it always sits above
          the FocusRoom layout regardless of the sidebar's stacking
          context. Click-anywhere-to-dismiss because the overlay catches
          all clicks (including ones that bubble up from the inner card). */}
      {timeUpMode &&
        createPortal(
          <div
            className="sdv-timeup-overlay"
            role="dialog"
            aria-modal="true"
            aria-labelledby="sdv-timeup-title"
            onClick={handleTimeUpDismiss}
          >
            <div className="sdv-timeup-card">
              <div className="sdv-timeup-icon" aria-hidden="true">
                ⏰
              </div>
              <h2 id="sdv-timeup-title" className="sdv-timeup-title">
                {timeUpMode === 'focus' ? 'Focus session done!' : 'Break time over!'}
              </h2>
              <p className="sdv-timeup-body">
                {timeUpMode === 'focus'
                  ? 'Take a break, or start another focus session.'
                  : 'Ready for another focus session?'}
              </p>
              <p className="sdv-timeup-dismiss">Click anywhere to dismiss</p>
            </div>
          </div>,
          document.body
        )}
    </aside>
  );
};

export default FocusTimer;
