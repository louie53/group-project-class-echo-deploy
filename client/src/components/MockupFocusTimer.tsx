import React from 'react';
import { Play } from 'lucide-react';

interface MockupFocusTimerProps {
  /**
   * Called when the user clicks "Start". Empty entries are filtered out
   * before being delivered. The actual countdown / timing logic is owned by
   * the official FocusTimer component (teammate's task) — this mockup only
   * demonstrates how the goal/thoughts data should flow into the room state.
   */
  onStart: (payload: { goal: string; thoughts: string[] }) => void;
}

const THOUGHT_SLOT_COUNT = 3;

const MockupFocusTimer: React.FC<MockupFocusTimerProps> = ({ onStart }) => {
  const [goal, setGoal] = React.useState('');
  const [thoughts, setThoughts] = React.useState<string[]>(
    Array.from({ length: THOUGHT_SLOT_COUNT }, () => '')
  );
  const [justStarted, setJustStarted] = React.useState(false);

  const updateThought = (idx: number, value: string) => {
    setThoughts((prev) => {
      const next = [...prev];
      next[idx] = value;
      return next;
    });
  };

  const handleStart = () => {
    const cleanedThoughts = thoughts.map((t) => t.trim()).filter((t) => t.length > 0);
    onStart({ goal: goal.trim(), thoughts: cleanedThoughts });
    setJustStarted(true);
    window.setTimeout(() => setJustStarted(false), 1500);
  };

  return (
    <div className="flex flex-col h-full bg-white border-r border-gray-200 p-4 gap-4 overflow-y-auto">
      <div>
        <h2 className="text-sm font-semibold text-gray-800 m-0">Focus Session</h2>
        <p className="text-[11px] text-gray-400 m-0 mt-0.5">
          Mockup — real timer logic is on its way.
        </p>
      </div>

      <div className="flex flex-col gap-1.5">
        <label htmlFor="focus-goal" className="text-xs font-semibold text-gray-700">
          Goal
        </label>
        <input
          id="focus-goal"
          type="text"
          value={goal}
          onChange={(e) => setGoal(e.target.value)}
          placeholder="e.g. Finish lab 4 problem set"
          maxLength={200}
          className="w-full text-xs px-2 py-1.5 border border-gray-300 rounded-md focus:outline-none focus:border-blue-500"
        />
      </div>

      <div className="flex flex-col gap-1.5">
        <label className="text-xs font-semibold text-gray-700">Thoughts</label>
        <div className="flex flex-col gap-1.5">
          {thoughts.map((thought, idx) => (
            <textarea
              key={idx}
              value={thought}
              onChange={(e) => updateThought(idx, e.target.value)}
              placeholder={`Thought ${idx + 1} (optional)`}
              maxLength={200}
              rows={2}
              className="w-full text-xs px-2 py-1.5 border border-gray-300 rounded-md resize-none focus:outline-none focus:border-blue-500"
            />
          ))}
        </div>
        <p className="text-[10px] text-gray-400 m-0">
          Empty thoughts are skipped. They drive the bubble carousel above your character.
        </p>
      </div>

      <button
        type="button"
        onClick={handleStart}
        className={`mt-auto inline-flex items-center justify-center gap-1.5 rounded-md px-3 py-2 text-sm font-semibold text-white transition-colors ${
          justStarted ? 'bg-green-600' : 'bg-blue-600 hover:bg-blue-700'
        }`}
      >
        <Play size={14} />
        {justStarted ? 'Started' : 'Start'}
      </button>
    </div>
  );
};

export default MockupFocusTimer;
