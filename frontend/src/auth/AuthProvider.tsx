import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';

import { authApi, type LoginInput, type RegisterInput } from '../api/auth';
import { setUnauthorizedHandler } from '../api/client';
import { tokenStorage } from './token-storage';
import { AuthContext, type AuthValue } from './auth-context';
import type { AuthResult, User } from '../types/api';

/**
 * Holds the session for the whole app.
 *
 * On boot it restores the user cached alongside the token, so the header renders
 * immediately instead of flashing a logged-out state. The cache is not trusted for
 * anything that matters: the server validates the token on every request, and a 401
 * from any of them clears the session through the handler registered below.
 */
/**
 * Reads the stored session during the very first render.
 *
 * `localStorage` is synchronous, so there is no loading phase to wait through and
 * no moment where the app believes a signed-in user is signed out. That removes the
 * flash of a logged-out header on every refresh, and the risk of a route guard
 * redirecting before the session has been restored.
 *
 * Pure, so it is safe to run during render and twice under StrictMode. A
 * half-written session (token without user, or the reverse) simply reads as no
 * session; the stale token is cleared by the first 401 it causes.
 */
function restoreSession(): User | null {
  const token = tokenStorage.readToken();
  const cached = tokenStorage.readUser();

  return token !== null && cached !== null ? cached : null;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(restoreSession);

  const logout = useCallback(() => {
    tokenStorage.clear();
    setUser(null);
  }, []);

  useEffect(() => {
    // Any request answered 401 means this session is over, wherever the user is.
    setUnauthorizedHandler(logout);

    return () => setUnauthorizedHandler(() => {});
  }, [logout]);

  const accept = useCallback(({ token, user: authenticated }: AuthResult) => {
    tokenStorage.save(token, authenticated);
    setUser(authenticated);
  }, []);

  const login = useCallback(
    async (input: LoginInput) => {
      accept(await authApi.login(input));
    },
    [accept],
  );

  const register = useCallback(
    async (input: RegisterInput) => {
      accept(await authApi.register(input));
    },
    [accept],
  );

  const value = useMemo<AuthValue>(
    () => ({
      user,
      isAuthenticated: user !== null,
      isAdmin: user?.role === 'ADMIN',
      login,
      register,
      logout,
    }),
    [user, login, register, logout],
  );

  return <AuthContext value={value}>{children}</AuthContext>;
}
