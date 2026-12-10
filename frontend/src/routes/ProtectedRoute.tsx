import { Navigate, Outlet, useLocation } from 'react-router-dom';

import { useAuth } from '../auth/useAuth';

/**
 * Requires a logged-in user.
 *
 * No loading state is needed: the session is restored synchronously from
 * localStorage during the first render, so `isAuthenticated` is already correct by
 * the time this runs. There is no window in which a signed-in user is redirected
 * because their session had not loaded yet.
 *
 * The attempted location is passed along so the login page can return them there.
 */
export function ProtectedRoute() {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  return <Outlet />;
}

/**
 * Requires an administrator.
 *
 * A signed-in non-admin is sent to the dashboard rather than the login page: they
 * are not unauthenticated, so asking them to log in again would be misleading. The
 * API enforces this independently — this only keeps the UI honest.
 */
export function AdminRoute() {
  const { isAuthenticated, isAdmin } = useAuth();
  const location = useLocation();

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (!isAdmin) return <Navigate to="/" replace />;

  return <Outlet />;
}
