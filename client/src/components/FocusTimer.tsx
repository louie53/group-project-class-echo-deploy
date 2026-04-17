import { useState, useEffect, useCallback } from 'react';
import { Play, Pause, RotateCcw, Clock } from 'lucide-react';
import type { FocusSession } from '../types';

interface FocusTimerProps {
  onSessionUpdate: (session: FocusSession) => void;
}

const DURATION_OPTIONS = [15, 25, 40, 60, 90];

const formatTime = (totalSeconds: number): string => {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) {
    return `${hours}:${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
};

const FocusTimer: React.FC<FocusTimerProps> = ({ onSessionUpdate }) => {
  const [durationMinutes, setDurationMinutes] = useState(25);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [isRunning, setIsRunning] = useState(false);
  const [goalText, setGoalText] = useState('');
  const [feelingText, setFeelingText] = useState('');
  const [hasStarted, setHasStarted] = useState(false);

  const totalSeconds = durationMinutes * 60;
  const remainingSeconds = Math.max(totalSeconds - elapsedSeconds, 0);
  const progress = totalSeconds > 0 ? Math.min(elapsedSeconds / totalSeconds, 1) : 0;
  const isOvertime = elapsedSeconds > totalSeconds;

  useEffect(() => {
    if (!isRunning) return;
    const interval = setInterval(() => {
      setElapsedSeconds((prev) => prev + 1);
    }, 1000);
    return () => clearInterval(interval);
  }, [isRunning]);

  const syncSession = useCallback(
    (running: boolean, elapsed: number) => {
      onSessionUpdate({
        goalText,
        feelingText,
        durationMinutes,
        elapsedSeconds: elapsed,
        isRunning: running,
      });
    },
    [goalText, feelingText, durationMinutes, onSessionUpdate]
  );

  const handleStart = () => {
    setIsRunning(true);
    setHasStarted(true);
    syncSession(true, elapsedSeconds);
  };

  const handlePause = () => {
    setIsRunning(false);
    syncSession(false, elapsedSeconds);
  };

  const handleReset = () => {
    setIsRunning(false);
    setElapsedSeconds(0);
    setHasStarted(false);
    syncSession(false, 0);
  };

  return (
    <div className="flex flex-col h-full bg-white border-r border-gray-200">
      {/* Header */}
      <div className="flex items-center gap-2 px-4 py-3 border-b border-gray-100">
        <Clock size={18} className="text-orange-500" />
        <h2 className="text-sm font-semibold text-gray-800 m-0">Focus Timer</h2>
      </div>

      <div className="flex-1 flex flex-col p-4 gap-4 overflow-y-auto">
        {/* Timer Display */}
        <div className="flex flex-col items-center gap-3">
          {/* Circular Progress */}
          <div className="relative w-36 h-36">
            <svg className="w-full h-full -rotate-90" viewBox="0 0 120 120">
              <circle cx="60" cy="60" r="54" fill="none" stroke="#f3f4f6" strokeWidth="8" />
              <circle
                cx="60"
                cy="60"
                r="54"
                fill="none"
                stroke={isOvertime ? '#f59e0b' : '#3b82f6'}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={`${2 * Math.PI * 54}`}
                strokeDashoffset={`${2 * Math.PI * 54 * (1 - progress)}`}
                className="transition-all duration-1000"
              />
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <span className="text-2xl font-mono font-bold text-gray-900">
                {isOvertime
                  ? formatTime(elapsedSeconds - totalSeconds)
                  : formatTime(remainingSeconds)}
              </span>
              {isOvertime && <span className="text-xs text-amber-600 font-medium">overtime</span>}
            </div>
          </div>

          {/* Duration Selector */}
          {!hasStarted && (
            <div className="flex gap-1.5 flex-wrap justify-center">
              {DURATION_OPTIONS.map((min) => (
                <button
                  key={min}
                  onClick={() => setDurationMinutes(min)}
                  className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer border ${
                    durationMinutes === min
                      ? 'bg-blue-600 text-white border-blue-600'
                      : 'bg-gray-50 text-gray-600 border-gray-200 hover:bg-gray-100'
                  }`}
                >
                  {min}m
                </button>
              ))}
            </div>
          )}

          {/* Controls */}
          <div className="flex gap-2">
            {!isRunning ? (
              <button
                onClick={handleStart}
                className="flex items-center gap-1.5 px-4 py-2 bg-blue-600 text-white rounded-lg text-sm font-medium cursor-pointer border-none hover:bg-blue-700 transition-colors"
              >
                <Play size={16} />
                {hasStarted ? 'Resume' : 'Start'}
              </button>
            ) : (
              <button
                onClick={handlePause}
                className="flex items-center gap-1.5 px-4 py-2 bg-amber-500 text-white rounded-lg text-sm font-medium cursor-pointer border-none hover:bg-amber-600 transition-colors"
              >
                <Pause size={16} />
                Pause
              </button>
            )}
            {hasStarted && (
              <button
                onClick={handleReset}
                className="flex items-center gap-1.5 px-3 py-2 bg-gray-100 text-gray-600 rounded-lg text-sm font-medium cursor-pointer border border-gray-200 hover:bg-gray-200 transition-colors"
              >
                <RotateCcw size={16} />
              </button>
            )}
          </div>
        </div>

        {/* Goal & Feeling Inputs */}
        <div className="flex flex-col gap-3">
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">
              Focus Goal
            </label>
            <input
              type="text"
              value={goalText}
              onChange={(e) => setGoalText(e.target.value)}
              placeholder="e.g. Finish COMPSCI lecture notes"
              className="px-3 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-gray-50"
            />
          </div>
          <div className="flex flex-col gap-1.5">
            <label className="text-xs font-medium text-gray-500 uppercase tracking-wide">
              How are you feeling?
            </label>
            <textarea
              value={feelingText}
              onChange={(e) => setFeelingText(e.target.value)}
              placeholder="e.g. Excited about the weekend!"
              rows={2}
              className="px-3 py-2 border border-gray-200 rounded-lg text-sm outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent transition-all bg-gray-50 resize-none"
            />
          </div>
        </div>
      </div>
    </div>
  );
};

export default FocusTimer;
