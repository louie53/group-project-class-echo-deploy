import { createContext } from 'react';

import type { User } from '../types';

export interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  startEmailAuth: (email: string) => Promise<void>;
  verifyEmailAuth: (email: string, code: string) => Promise<void>;
  loginWithGoogle: (credential: string) => Promise<void>;
  logout: () => void;
  applyUser: (user: User) => void;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);
