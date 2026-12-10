import { useContext } from 'react';

import { AuthContext, type AuthValue } from './auth-context';

/**
 * The current session.
 *
 * Throws outside the provider: a component reading a silently-undefined session
 * would render as logged out, which is a far more confusing bug than a clear error.
 */
export function useAuth(): AuthValue {
  const value = useContext(AuthContext);

  if (value === undefined) {
    throw new Error('useAuth must be used inside <AuthProvider>.');
  }

  return value;
}
