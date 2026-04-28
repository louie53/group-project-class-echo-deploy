import React, { useEffect, useState } from 'react';

import { AuthContext } from './auth-context';
import {
  clearStoredToken,
  fetchCurrentUser,
  getStoredToken,
  loginWithGoogleCredential,
  startEmailAuth as startEmailAuthRequest,
  setStoredToken,
  verifyEmailAuth as verifyEmailAuthRequest,
} from '../services/authService';
import { logger } from '../utils/logger';
import type { User } from '../types';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const restoreSession = async () => {
      const token = getStoredToken();

      if (!token) {
        setIsLoading(false);
        return;
      }

      try {
        const currentUser = await fetchCurrentUser();
        setUser(currentUser);
      } catch (error) {
        clearStoredToken();
        logger.error('AuthProvider -> restoreSession', 'Failed to restore user session', error);
      } finally {
        setIsLoading(false);
      }
    };

    void restoreSession();
  }, []);

  const loginWithGoogle = async (credential: string) => {
    const authPayload = await loginWithGoogleCredential(credential);
    setStoredToken(authPayload.token);
    setUser(authPayload.user);
  };

  const startEmailAuth = async (email: string) => {
    await startEmailAuthRequest(email);
  };

  const verifyEmailAuth = async (email: string, code: string) => {
    const authPayload = await verifyEmailAuthRequest(email, code);
    setStoredToken(authPayload.token);
    setUser(authPayload.user);
  };

  const logout = () => {
    clearStoredToken();
    setUser(null);
  };

  const applyUser = (next: User) => {
    setUser(next);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: user !== null,
        isLoading,
        startEmailAuth,
        verifyEmailAuth,
        loginWithGoogle,
        logout,
        applyUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
