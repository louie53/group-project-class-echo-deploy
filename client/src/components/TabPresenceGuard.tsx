import { createPortal } from 'react-dom';

import { useAuth } from '../hooks/useAuth';
import { useTabPresence } from '../hooks/useTabPresence';

/**
 * Mounts the cross-tab account presence detector and renders a blocking
 * "this account is open in another tab" overlay when the current tab has
 * been replaced. Refreshing this tab re-claims the session (and kicks
 * the other tab in turn), giving the user a single clear take-over path.
 *
 * Lives at the App root inside AuthProvider; portalled to document.body
 * so it covers every route regardless of layout.
 */
export default function TabPresenceGuard() {
  const { user } = useAuth();
  const isKicked = useTabPresence(user?._id ?? null);

  if (!isKicked) return null;

  return createPortal(
    <div className="tab-kick-overlay" role="alertdialog" aria-modal="true">
      <div className="tab-kick-card">
        <div className="tab-kick-icon" aria-hidden="true">
          ⚠️
        </div>
        <h2 className="tab-kick-title">Account opened in another tab</h2>
        <p className="tab-kick-body">
          Rush Hours runs one active session per account. This tab has been put on
          hold so the other one can stay in the room.
        </p>
        <button
          type="button"
          className="tab-kick-button"
          onClick={() => window.location.reload()}
        >
          Use this tab instead
        </button>
      </div>
    </div>,
    document.body
  );
}
