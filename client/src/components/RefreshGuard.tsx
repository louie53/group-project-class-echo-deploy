import { useCallback, useEffect, useState } from 'react';

/**
 * Keyboard-refresh confirmation. F5 / Cmd-R / Ctrl-R press is intercepted
 * with preventDefault and a themed modal asks the user to confirm before
 * we trigger `location.reload()`. Mounted only while the user is in a
 * room (gated by FocusRoomHostMount), so the listener is inactive
 * outside that scope.
 *
 * Note: This only catches keyboard-initiated refreshes. The browser does
 * not let JS observe clicks on the toolbar refresh button, tab close, or
 * address-bar navigation — those paths disconnect silently. (We chose to
 * skip a beforeunload fallback because chaining it with this prompt
 * would force the user to confirm twice on F5.)
 */
const RefreshGuard = () => {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      // F5
      const isF5 = e.key === 'F5';
      // Cmd-R (mac) / Ctrl-R (win/linux). Ignore Shift+R variants because
      // those are bound to "hard reload" and a user pressing them is
      // explicitly bypassing caches — also stop those from falling through
      // by intercepting any `key === 'r'` with the platform modifier.
      const isCmdOrCtrlR = (e.metaKey || e.ctrlKey) && (e.key === 'r' || e.key === 'R');
      if (!isF5 && !isCmdOrCtrlR) return;
      e.preventDefault();
      // setState in keyboard handler is fine — not an effect body.
      setOpen(true);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Esc dismisses the prompt without reloading.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  const onConfirm = useCallback(() => {
    window.location.reload();
  }, []);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50"
      role="dialog"
      aria-modal="true"
      aria-labelledby="refresh-confirm-title"
    >
      <div className="bg-[var(--bg-panel)] border-2 border-[var(--border)] rounded-md p-6 max-w-sm w-[90%] shadow-[4px_4px_0_0_var(--shadow)]">
        <p
          id="refresh-confirm-title"
          className="font-semibold text-[var(--ink)] mb-2 text-base"
        >
          Refresh the page?
        </p>
        <p className="text-sm text-[var(--ink-light)] mb-5">
          You'll be disconnected from the focus room and your timer will reset. Are you sure
          you want to refresh?
        </p>
        <div className="flex justify-end gap-2">
          <button
            type="button"
            onClick={() => setOpen(false)}
            className="inline-flex items-center px-3 py-1.5 rounded-md text-xs font-semibold
                       bg-[var(--bg)] text-[var(--ink)] border-2 border-[var(--border)]
                       shadow-[2px_2px_0_0_var(--shadow)]
                       hover:bg-[var(--bg-panel)]
                       active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0_0_var(--shadow)]
                       transition-[transform,box-shadow,background-color] duration-75"
          >
            Stay
          </button>
          <button
            type="button"
            onClick={onConfirm}
            className="inline-flex items-center px-3 py-1.5 rounded-md text-xs font-semibold
                       bg-red-500 text-white border-2 border-[var(--shadow)]
                       shadow-[2px_2px_0_0_var(--shadow)]
                       hover:bg-red-600
                       active:translate-x-[1px] active:translate-y-[1px] active:shadow-[1px_1px_0_0_var(--shadow)]
                       transition-[transform,box-shadow,background-color] duration-75"
          >
            Refresh anyway
          </button>
        </div>
      </div>
    </div>
  );
};

export default RefreshGuard;
