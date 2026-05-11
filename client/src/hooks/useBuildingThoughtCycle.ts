import { useEffect, useRef, useState } from 'react';

import type { OverviewMember } from '../services/buildingService';

interface UseBuildingThoughtCycleOptions {
  members: OverviewMember[];
  /** Random per-building offset before the first bubble appears (ms). Keeps
   * neighbouring buildings from blinking in lockstep. Read once on mount. */
  startDelayMs: number;
  /** Per-character interval for the typewriter. Default ≈ 12 char/s. */
  typewriterSpeedMs?: number;
}

interface CycleSnapshot {
  currentMember: OverviewMember | null;
  typedText: string;
  isVisible: boolean;
}

const DEFAULTS = {
  typewriterSpeedMs: 80,
};

// Per-bubble hold time after the typewriter finishes is rolled fresh
// each cycle within [HOLD_MS_MIN, HOLD_MS_MAX] so different bubbles
// breathe at different rates instead of all ticking on the same beat.
const HOLD_MS_MIN = 5000;
const HOLD_MS_MAX = 10000;
const randomHoldMs = () => HOLD_MS_MIN + Math.random() * (HOLD_MS_MAX - HOLD_MS_MIN);

// Empty pause between one bubble fading out and the next appearing.
// Same random window as hold so each building has its own rhythm both
// while a bubble is up and while it's between bubbles.
const GAP_MS_MIN = 5000;
const GAP_MS_MAX = 10000;
const randomGapMs = () => GAP_MS_MIN + Math.random() * (GAP_MS_MAX - GAP_MS_MIN);

const fisherYates = <T>(arr: T[]): T[] => {
  const out = [...arr];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
};

/**
 * Drives the per-building bubble lifecycle: shuffle → type → hold → fade
 * → gap → next person. The hook owns its own queue (a shuffled copy of
 * `members`); when the queue exhausts, it reshuffles using whatever
 * `members` is on that tick — so server polls naturally fold in newcomers
 * at the next cycle boundary instead of disrupting the in-flight bubble.
 *
 * Empty `members` ⇒ the hook stays idle and returns `currentMember: null`.
 */
export const useBuildingThoughtCycle = ({
  members,
  startDelayMs,
  typewriterSpeedMs = DEFAULTS.typewriterSpeedMs,
}: UseBuildingThoughtCycleOptions): CycleSnapshot => {
  const [snapshot, setSnapshot] = useState<CycleSnapshot>({
    currentMember: null,
    typedText: '',
    isVisible: false,
  });
  // Gate state. The cycle effect early-returns until this flips true,
  // and the startup effect owns the single setTimeout that flips it.
  // Same pattern as DynamicDisplay's SeatCharacterView — separating the
  // "when to begin" decision from the cycle itself keeps startup
  // semantics clean even if the cycle ever grows new deps that re-run it.
  const [hasStartedUp, setHasStartedUp] = useState(false);

  // Latest props are kept in refs so the cycle effect reads fresh values
  // without re-subscribing on every render. Re-subscribing would tear
  // down all timers mid-cycle and visibly glitch on each poll refresh.
  const membersRef = useRef(members);
  membersRef.current = members;
  const speedRef = useRef(typewriterSpeedMs);
  speedRef.current = typewriterSpeedMs;

  // ── Startup gate ────────────────────────────────────────────
  useEffect(() => {
    const t = window.setTimeout(() => setHasStartedUp(true), startDelayMs);
    return () => window.clearTimeout(t);
  }, [startDelayMs]);

  // ── Main bubble cycle ───────────────────────────────────────
  useEffect(() => {
    if (!hasStartedUp) return;

    let cancelled = false;
    const timers: number[] = [];
    const wait = (ms: number) =>
      new Promise<void>((resolve) => {
        const t = window.setTimeout(() => {
          const idx = timers.indexOf(t);
          if (idx >= 0) timers.splice(idx, 1);
          resolve();
        }, ms);
        timers.push(t);
      });

    const typeOut = async (text: string) => {
      for (let i = 1; i <= text.length; i++) {
        if (cancelled) return;
        setSnapshot((prev) => ({ ...prev, typedText: text.slice(0, i) }));
        await wait(speedRef.current);
      }
    };

    const run = async () => {
      // Outer loop: one pass through the shuffled queue, then re-shuffle
      // and continue. Members may have changed during the pass — we always
      // shuffle whatever is in membersRef at the moment of re-shuffle.
      while (!cancelled) {
        const queue = fisherYates(membersRef.current);
        if (queue.length === 0) {
          // Nothing to show — wait a beat then re-check (members might
          // arrive on the next poll).
          await wait(2000);
          continue;
        }
        for (const member of queue) {
          if (cancelled) return;
          // Two-step appearance: mount/swap the member with isVisible=false
          // first so the bubble lands at opacity 0, then flip to true on
          // the next frame so the CSS opacity transition actually has a
          // starting point to animate from. Without this, the very first
          // bubble after the startup gate pops in with no fade because
          // the element mounts directly at opacity 1.
          setSnapshot({ currentMember: member, typedText: '', isVisible: false });
          await wait(30);
          if (cancelled) return;
          setSnapshot((prev) => ({ ...prev, isVisible: true }));
          await typeOut(member.display.text);
          if (cancelled) return;
          await wait(randomHoldMs());
          if (cancelled) return;
          setSnapshot((prev) => ({ ...prev, isVisible: false }));
          await wait(randomGapMs());
        }
      }
    };

    void run();

    return () => {
      cancelled = true;
      for (const t of timers) window.clearTimeout(t);
    };
  }, [hasStartedUp]);

  return snapshot;
};
