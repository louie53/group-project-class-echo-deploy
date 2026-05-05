import { useState, useEffect, useRef, useCallback } from 'react';
import type { FocusRoomMemberStatus } from '../types/focusRoomSocket';
import '../styles/stardew.css';

interface FocusTimerProps {
  onStart: (payload: FocusRoomMemberStatus) => void;
}

type NoteItem = { text: string; display: boolean };

// ── Timer constants ──────────────────────────────────────────────
const DEFAULT_FOCUS = 25 * 60;
const DEFAULT_BREAK = 5 * 60;
const MAX_CHARS = 100;

const EMPTY_ITEMS = (): NoteItem[] => [
  { text: '', display: false },
  { text: '', display: false },
];

function secsToDisplay(secs: number): string {
  const m = String(Math.floor(secs / 60)).padStart(2, '0');
  const s = String(secs % 60).padStart(2, '0');
  return `${m}:${s}`;
}

function parseInput(raw: string): number | null {
  const trimmed = raw.trim();
  if (/^\d{1,2}:\d{2}$/.test(trimmed)) {
    const [mStr, sStr] = trimmed.split(':');
    const total = Math.min(Number(mStr), 99) * 60 + Math.min(Number(sStr), 59);
    return total > 0 ? total : null;
  }
  const n = parseInt(trimmed, 10);
  if (!isNaN(n) && n > 0) return Math.min(n, 99) * 60;
  return null;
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

const FocusTimer = ({ onStart }: FocusTimerProps) => {
  // ── Timer state ──────────────────────────────────────────────
  const [mode, setMode] = useState<'focus' | 'break'>('focus');
  const [isRunning, setIsRunning] = useState(false);
  const [timeLeft, setTimeLeft] = useState(DEFAULT_FOCUS);
  const [editing, setEditing] = useState(false);
  const [inputVal, setInputVal] = useState('');

  // ── Note state ───────────────────────────────────────────────
  const [objectives, setObjectives] = useState<NoteItem[]>(EMPTY_ITEMS);
  const [mindNotes, setMindNotes] = useState<NoteItem[]>(EMPTY_ITEMS);
  // ── Image fallback via React state — avoid direct DOM manipulation ──
  const [imgFailed, setImgFailed] = useState(false);

  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const onStartRef = useRef(onStart);
  useEffect(() => {
    onStartRef.current = onStart;
  }, [onStart]);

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
      }
    }, 1000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [isRunning]);

  // ── Broadcast helpers ────────────────────────────────────────
  /** Immediate emit — used for Display toggles and Start button. */
  const broadcastNow = useCallback((objs: NoteItem[], notes: NoteItem[]) => {
    onStartRef.current(buildStatus(objs, notes));
  }, []);

  /** Debounced emit — used while the user is still typing. */
  const broadcastDebounced = useCallback((objs: NoteItem[], notes: NoteItem[]) => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => {
      onStartRef.current(buildStatus(objs, notes));
    }, 600);
  }, []);

  // ── Objective handlers ───────────────────────────────────────
  const handleObjectiveText = (idx: number, val: string) => {
    const next = objectives.map((o, i) =>
      i === idx ? { ...o, text: val.slice(0, MAX_CHARS) } : o
    );
    setObjectives(next);
    if (next[idx].display) broadcastDebounced(next, mindNotes);
  };

  const handleObjectiveDisplay = (idx: number) => {
    const next = objectives.map((o, i) => (i === idx ? { ...o, display: !o.display } : o));
    setObjectives(next);
    broadcastNow(next, mindNotes);
  };

  // ── Mind-note handlers ───────────────────────────────────────
  const handleMindNoteText = (idx: number, val: string) => {
    const next = mindNotes.map((n, i) => (i === idx ? { ...n, text: val.slice(0, MAX_CHARS) } : n));
    setMindNotes(next);
    if (next[idx].display) broadcastDebounced(objectives, next);
  };

  const handleMindNoteDisplay = (idx: number) => {
    const next = mindNotes.map((n, i) => (i === idx ? { ...n, display: !n.display } : n));
    setMindNotes(next);
    broadcastNow(objectives, next);
  };

  // ── Timer controls ───────────────────────────────────────────
  const handleModeSelect = (next: 'focus' | 'break') => {
    if (next === mode) return;
    if (intervalRef.current) clearInterval(intervalRef.current);
    setIsRunning(false);
    setMode(next);
    setTimeLeft(next === 'focus' ? DEFAULT_FOCUS : DEFAULT_BREAK);
  };

  const handleStartPause = () => {
    if (isRunning) {
      if (intervalRef.current) clearInterval(intervalRef.current);
      setIsRunning(false);
    } else {
      if (timeLeft === 0) setTimeLeft(mode === 'focus' ? DEFAULT_FOCUS : DEFAULT_BREAK);
      setIsRunning(true);
      broadcastNow(objectives, mindNotes);
    }
  };

  const handleReset = () => {
    if (intervalRef.current) clearInterval(intervalRef.current);
    setIsRunning(false);
    setTimeLeft(mode === 'focus' ? DEFAULT_FOCUS : DEFAULT_BREAK);
  };

  const handleDisplayClick = () => {
    if (!isRunning) {
      setInputVal(secsToDisplay(timeLeft));
      setEditing(true);
    }
  };

  const commitEdit = () => {
    const parsed = parseInput(inputVal);
    if (parsed !== null) setTimeLeft(parsed);
    setEditing(false);
  };

  // ── Render ───────────────────────────────────────────────────
  return (
    <aside
      className="sdv-sidebar"
      style={{ width: '100%', minWidth: 0, maxWidth: 'none', height: '100%', minHeight: 0 }}
    >
      {/* ── Header ── */}
      <div className="sdv-header">
        <div className="sdv-icon-frame">
          {!imgFailed ? (
            <img
              src="/tomato.png"
              alt="tomato"
              style={{ width: 60, height: 60, objectFit: 'contain', imageRendering: 'pixelated' }}
              onError={() => setImgFailed(true)}
            />
          ) : (
            <span style={{ fontSize: 42 }}>🍅</span>
          )}
        </div>
        <span className="sdv-header-title">Tomato Timer</span>
      </div>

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
            <input
              className="sdv-timer-input"
              autoFocus
              value={inputVal}
              onChange={(e) => setInputVal(e.target.value)}
              onBlur={commitEdit}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitEdit();
                if (e.key === 'Escape') setEditing(false);
              }}
            />
          ) : (
            <span className="sdv-timer-text">{secsToDisplay(timeLeft)}</span>
          )}
        </div>

        {/* Focus / Break toggle */}
        <div className="sdv-mode-toggle">
          <button
            className={`sdv-mode-btn${mode === 'focus' ? ' sdv-mode-active' : ' sdv-mode-dimmed'}`}
            onClick={() => handleModeSelect('focus')}
            title="Focus mode"
          >
            <img className="sdv-btn-img" src="/Focus.png" alt="Focus" />
          </button>
          <button
            className={`sdv-mode-btn${mode === 'break' ? ' sdv-mode-active' : ' sdv-mode-dimmed'}`}
            onClick={() => handleModeSelect('break')}
            title="Break mode"
          >
            <img className="sdv-btn-img" src="/Break.png" alt="Break" />
          </button>
        </div>

        {/* Start/Pause + Reset */}
        <div className="sdv-btn-grid">
          <button
            className="sdv-btn"
            onClick={handleStartPause}
            title={isRunning ? 'Pause' : 'Start'}
          >
            <img
              className="sdv-btn-img"
              src={isRunning ? '/Pause.png' : '/Start.png'}
              alt={isRunning ? 'Pause' : 'Start'}
            />
          </button>
          <button className="sdv-btn" onClick={handleReset} title="Reset">
            <img className="sdv-btn-img" src="/Reset.png" alt="Reset" />
          </button>
        </div>

        <div className="sdv-divider" />

        {/* ── Objectives ── */}
        <p className="sdv-section-title">Objective</p>
        {objectives.map((obj, idx) => (
          <div key={idx} className="sdv-objective-row">
            <textarea
              className="sdv-mind-input"
              rows={2}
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
              <span>Display</span>
            </label>
          </div>
        ))}

        <div className="sdv-divider" />

        {/* ── On Your Mind ── */}
        <p className="sdv-section-title">On Your Mind</p>
        {mindNotes.map((note, idx) => (
          <div key={idx} className="sdv-mind-row">
            <span className="sdv-cloud-icon">☁️</span>
            <div className="sdv-mind-col">
              <textarea
                className="sdv-mind-input"
                rows={2}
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
                <span>Display</span>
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
    </aside>
  );
};

export default FocusTimer;
