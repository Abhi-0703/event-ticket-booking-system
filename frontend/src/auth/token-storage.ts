import type { User } from '../types/api';

const TOKEN_KEY = 'ticketing.token';
const USER_KEY = 'ticketing.user';

/**
 * Where the session lives between visits.
 *
 * Every access is wrapped: `localStorage` throws in a private window with site data
 * blocked, and a page that cannot remember a login should still render rather than
 * crash on boot.
 *
 * The stored user is only a cache so the header can render before any request
 * completes. The token is the thing the server actually checks — if the cached user
 * is stale or forged, the first API call fails and clears the session.
 *
 * Trade-off worth naming: localStorage is readable by any script on the page, so an
 * XSS flaw would expose the token. An httpOnly cookie resists that, but needs CSRF
 * protection and a same-site deployment. For a local, same-origin-by-config app this
 * is the simpler correct choice, not an oversight.
 */
export const tokenStorage = {
  readToken(): string | null {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },

  readUser(): User | null {
    try {
      const raw = localStorage.getItem(USER_KEY);

      return raw === null ? null : (JSON.parse(raw) as User);
    } catch {
      // Unreadable or corrupt: treat it as no session rather than failing to boot.
      return null;
    }
  },

  save(token: string, user: User): void {
    try {
      localStorage.setItem(TOKEN_KEY, token);
      localStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch {
      // The session simply will not survive a reload. Not worth failing the login.
    }
  },

  clear(): void {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch {
      /* nothing useful to do */
    }
  },
};
