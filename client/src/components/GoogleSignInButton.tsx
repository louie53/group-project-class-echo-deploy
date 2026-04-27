import React, { useEffect, useRef, useState } from 'react';

import { useAuth } from '../hooks/useAuth';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (options: {
            client_id: string;
            callback: (response: { credential: string }) => void;
          }) => void;
          renderButton: (
            element: HTMLElement,
            options: {
              theme?: 'outline' | 'filled_blue' | 'filled_black';
              size?: 'large' | 'medium' | 'small';
              text?: 'signin_with' | 'signup_with' | 'continue_with' | 'signin';
              shape?: 'rectangular' | 'pill' | 'circle' | 'square';
              width?: number;
            }
          ) => void;
        };
      };
    };
  }
}

const GOOGLE_SCRIPT_ID = 'google-identity-services';

const GoogleGlyph: React.FC = () => (
  <svg aria-hidden="true" viewBox="0 0 24 24" className="h-6 w-6">
    <path
      fill="#EA4335"
      d="M12 10.2v3.95h5.49c-.24 1.27-.97 2.35-2 3.07l3.23 2.5c1.88-1.73 2.96-4.27 2.96-7.27 0-.72-.06-1.42-.19-2.1H12z"
    />
    <path
      fill="#34A853"
      d="M12 22c2.7 0 4.97-.9 6.62-2.43l-3.23-2.5c-.9.6-2.04.96-3.39.96-2.61 0-4.82-1.76-5.6-4.12l-3.34 2.58C4.7 19.79 8.08 22 12 22z"
    />
    <path
      fill="#4A90E2"
      d="M6.4 13.91A5.98 5.98 0 0 1 6.08 12c0-.66.11-1.29.32-1.9L3.06 7.52A9.98 9.98 0 0 0 2 12c0 1.61.39 3.14 1.06 4.48l3.34-2.57z"
    />
    <path
      fill="#FBBC05"
      d="M12 5.97c1.47 0 2.8.5 3.85 1.48l2.88-2.88C16.96 2.92 14.7 2 12 2 8.08 2 4.7 4.21 3.06 7.52l3.34 2.58c.78-2.37 2.99-4.13 5.6-4.13z"
    />
  </svg>
);

const GoogleSignInButton: React.FC = () => {
  const { loginWithGoogle } = useAuth();
  const buttonRef = useRef<HTMLDivElement | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    const clientId = import.meta.env.VITE_GOOGLE_CLIENT_ID as string | undefined;

    if (!clientId) {
      setError('Missing VITE_GOOGLE_CLIENT_ID in client environment variables.');
      return;
    }

    const initializeGoogleButton = () => {
      if (!window.google || !buttonRef.current) {
        return;
      }

      window.google.accounts.id.initialize({
        client_id: clientId,
        callback: async ({ credential }) => {
          try {
            setError(null);
            setIsSubmitting(true);
            await loginWithGoogle(credential);
          } catch (loginError) {
            if (loginError instanceof Error) {
              setError(loginError.message);
            } else {
              setError('Google login failed.');
            }
          } finally {
            setIsSubmitting(false);
          }
        },
      });

      buttonRef.current.innerHTML = '';
      window.google.accounts.id.renderButton(buttonRef.current, {
        theme: 'outline',
        size: 'large',
        text: 'continue_with',
        shape: 'rectangular',
        width: 420,
      });
    };

    const existingScript = document.getElementById(GOOGLE_SCRIPT_ID) as HTMLScriptElement | null;

    if (existingScript) {
      initializeGoogleButton();
      return;
    }

    const script = document.createElement('script');
    script.id = GOOGLE_SCRIPT_ID;
    script.src = 'https://accounts.google.com/gsi/client';
    script.async = true;
    script.defer = true;
    script.onload = initializeGoogleButton;
    script.onerror = () => {
      setError('Failed to load Google Identity Services.');
    };
    document.head.appendChild(script);
  }, [loginWithGoogle]);

  return (
    <div className="flex flex-col items-center gap-3">
      <div className="auth-google-shell">
        <div className="auth-google-face">
          <GoogleGlyph />
          <span>Continue with Google</span>
        </div>
        <div ref={buttonRef} className="auth-google-overlay" />
      </div>
      {isSubmitting && <p className="auth-status-text">Signing you in...</p>}
      {error && <p className="auth-error-text">{error}</p>}
    </div>
  );
};

export default GoogleSignInButton;
