import React from 'react';
import { Navigate } from 'react-router-dom';
import { BookOpenText } from 'lucide-react';

import loginSceneFrame from '../assets/auth/login-scene-image-3.png';
import GoogleSignInButton from '../components/GoogleSignInButton';
import { useAuth } from '../hooks/useAuth';

const LoginPage: React.FC = () => {
  const { isAuthenticated, isLoading, startEmailAuth, verifyEmailAuth } = useAuth();
  const [email, setEmail] = React.useState('');
  const [code, setCode] = React.useState('');
  const [submittedEmail, setSubmittedEmail] = React.useState('');
  const [isCodeStep, setIsCodeStep] = React.useState(false);
  const [error, setError] = React.useState<string | null>(null);
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = React.useState(false);

  if (!isLoading && isAuthenticated) {
    return <Navigate to="/" replace />;
  }

  const handleEmailSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    try {
      setIsSubmitting(true);
      setError(null);
      const response = await startEmailAuth(email);
      setSubmittedEmail(email.trim().toLowerCase());
      setCode('');
      setIsCodeStep(true);
      setStatusMessage(response.message);
    } catch (requestError) {
      if (requestError instanceof Error) {
        setError(requestError.message);
      } else {
        setError('Failed to send verification code.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCodeSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    try {
      setIsSubmitting(true);
      setError(null);
      setStatusMessage(null);
      await verifyEmailAuth(submittedEmail, code);
    } catch (verifyError) {
      if (verifyError instanceof Error) {
        setError(verifyError.message);
      } else {
        setError('Failed to verify code.');
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div
      className="auth-scene auth-scene-with-image"
      style={{ backgroundImage: `url(${loginSceneFrame})` }}
    >
      <main className="auth-stage">
        <section className="auth-panel-overlay">
          <div className="auth-overlay-header">
            <BookOpenText size={28} className="auth-scroll-emblem" />
            <h1 className="auth-overlay-title">Rush Hour</h1>
          </div>

          {isLoading ? (
            <p className="auth-status-text">Checking existing session...</p>
          ) : (
            <div
              className={`auth-form-shell auth-form-shell-overlay${isCodeStep ? ' auth-form-shell-code-step' : ''}`}
            >
              {!isCodeStep ? (
                <form className="auth-form-stack" onSubmit={handleEmailSubmit}>
                  <label htmlFor="email" className="auth-label">
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    placeholder="you@example.com"
                    className="auth-input"
                    autoComplete="email"
                    required
                  />
                  <button type="submit" disabled={isSubmitting} className="auth-primary-button">
                    {isSubmitting ? 'Sending code...' : 'Continue'}
                  </button>
                </form>
              ) : (
                <form
                  className="auth-form-stack auth-form-stack-code-step"
                  onSubmit={handleCodeSubmit}
                >
                  <label htmlFor="code" className="auth-label">
                    Verification code
                  </label>
                  <p className="auth-helper-text">
                    Enter the 6-digit code sent to <strong>{submittedEmail}</strong>.
                  </p>
                  <input
                    id="code"
                    type="text"
                    inputMode="numeric"
                    value={code}
                    onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                    placeholder="123456"
                    className="auth-input auth-code-input"
                    autoComplete="one-time-code"
                    required
                  />
                  <button type="submit" disabled={isSubmitting} className="auth-primary-button">
                    {isSubmitting ? 'Verifying...' : 'Continue'}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setIsCodeStep(false);
                      setError(null);
                      setStatusMessage(null);
                    }}
                    className="auth-secondary-link"
                  >
                    Use a different email
                  </button>
                </form>
              )}

              {!isCodeStep && (
                <>
                  <div className="auth-divider">
                    <span className="auth-divider-line" />
                    <span className="auth-divider-text">OR</span>
                    <span className="auth-divider-line" />
                  </div>

                  <GoogleSignInButton />
                </>
              )}

              {statusMessage && <p className="auth-status-text">{statusMessage}</p>}
              {error && <p className="auth-error-text">{error}</p>}
            </div>
          )}
        </section>
      </main>
    </div>
  );
};

export default LoginPage;
