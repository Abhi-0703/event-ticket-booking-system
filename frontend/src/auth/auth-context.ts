import { createContext } from 'react';

import type { User } from '../types/api';
import type { LoginInput, RegisterInput } from '../api/auth';

export interface AuthValue {
  user: User | null;
  isAuthenticated: boolean;
  isAdmin: boolean;
  login: (input: LoginInput) => Promise<void>;
  register: (input: RegisterInput) => Promise<void>;
  logout: () => void;
}

/**
 * Kept in its own module, apart from the provider component and the hook, so each
 * file exports one kind of thing — which is also what keeps React Fast Refresh
 * working during development.
 */
export const AuthContext = createContext<AuthValue | undefined>(undefined);
