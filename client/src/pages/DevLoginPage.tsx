import React from 'react';

import { fetchMockUsers, loginAsMockUser, type MockUser } from '../services/devAuthService';
import { setStoredToken } from '../services/authService';
import { logger } from '../utils/logger';

const DevLoginPage: React.FC = () => {
  const [users, setUsers] = React.useState<MockUser[]>([]);
  const [isLoading, setIsLoading] = React.useState(true);
  const [busyEmail, setBusyEmail] = React.useState<string | null>(null);
  const [error, setError] = React.useState<string | null>(null);

  React.useEffect(() => {
    const load = async () => {
      try {
        const data = await fetchMockUsers();
        setUsers(data);
      } catch (loadError) {
        logger.error('DevLoginPage -> load', 'Failed to load mock users', loadError);
        setError(loadError instanceof Error ? loadError.message : 'Failed to load mock users.');
      } finally {
        setIsLoading(false);
      }
    };

    void load();
  }, []);

  const handleLogin = async (email: string) => {
    try {
      setBusyEmail(email);
      setError(null);
      const payload = await loginAsMockUser(email);
      setStoredToken(payload.token);
      window.location.href = '/';
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : 'Mock login failed.');
      setBusyEmail(null);
    }
  };

  return (
    <div
      style={{
        minHeight: '100vh',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: '#f5f5f5',
        padding: '24px',
      }}
    >
      <div
        style={{
          background: '#fff',
          padding: '32px',
          borderRadius: '12px',
          boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
          maxWidth: '420px',
          width: '100%',
        }}
      >
        <h1 style={{ fontSize: '20px', marginBottom: '4px' }}>Dev Login</h1>
        <p style={{ color: '#666', fontSize: '13px', marginBottom: '20px' }}>
          Pick a mock user to sign in. For local development only.
        </p>

        {isLoading && <p>Loading mock users...</p>}

        {!isLoading && users.length === 0 && !error && (
          <p style={{ color: '#888' }}>No mock users available.</p>
        )}

        <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
          {users.map((user) => (
            <button
              key={user.email}
              onClick={() => handleLogin(user.email)}
              disabled={busyEmail !== null}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '12px',
                padding: '12px 14px',
                border: '1px solid #ddd',
                borderRadius: '8px',
                background: busyEmail === user.email ? '#eef' : '#fff',
                cursor: busyEmail !== null ? 'not-allowed' : 'pointer',
                textAlign: 'left',
              }}
            >
              {user.avatar && (
                <img
                  src={user.avatar}
                  alt={user.name}
                  style={{ width: 36, height: 36, borderRadius: '50%' }}
                />
              )}
              <div>
                <div style={{ fontWeight: 600 }}>{user.name}</div>
                <div style={{ color: '#666', fontSize: '12px' }}>{user.email}</div>
              </div>
              <span style={{ marginLeft: 'auto', fontSize: '12px', color: '#888' }}>
                {busyEmail === user.email ? 'Signing in...' : 'Sign in →'}
              </span>
            </button>
          ))}
        </div>

        {error && <p style={{ color: '#c33', fontSize: '13px', marginTop: '16px' }}>{error}</p>}

        <p style={{ color: '#aaa', fontSize: '11px', marginTop: '24px' }}>
          Tip: open this page in a separate Chrome profile (
          <code>--user-data-dir=/tmp/chrome-X</code>) to test multiple users in parallel.
        </p>

        <div
          style={{
            marginTop: '12px',
            paddingTop: '12px',
            borderTop: '1px dashed #e5e7eb',
            fontSize: '12px',
            color: '#6b7280',
          }}
        >
          After signing in, visit{' '}
          <a href="/mockup-profile" style={{ color: '#2563eb' }}>
            /mockup-profile
          </a>{' '}
          to set nickname / nationality / major / avatars.
        </div>
      </div>
    </div>
  );
};

export default DevLoginPage;
