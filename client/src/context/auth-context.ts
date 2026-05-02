import { createContext } from 'react';

import type { User, UserProfile } from '../types';

export interface AuthContextValue {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  startEmailAuth: (email: string) => Promise<void>;
  verifyEmailAuth: (email: string, code: string) => Promise<void>;
  loginWithGoogle: (credential: string) => Promise<void>;
  updateProfile: (payload: { avatar?: string; profile?: Partial<UserProfile> }) => Promise<void>;
  updateProfileAvatar: (avatar: string) => Promise<void>;
  /** Replace the cached user with a server-provided snapshot (e.g. after a mockup profile PATCH). */
  applyUser: (user: User) => void;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextValue | undefined>(undefined);
