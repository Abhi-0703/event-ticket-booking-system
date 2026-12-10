import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import { AuthProvider } from './auth/AuthProvider';
import { ToastProvider } from './components/ui/ToastProvider';
import { AppShell } from './components/AppShell';
import { AdminRoute, ProtectedRoute } from './routes/ProtectedRoute';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { EventsPage } from './pages/EventsPage';
import { BookingsPage } from './pages/BookingsPage';
import { AdminEventsPage } from './pages/AdminEventsPage';
import { NotFoundPage } from './pages/NotFoundPage';

/**
 * Routing and the app-wide providers.
 *
 * Three tiers: the public sign-in pages, everything behind ProtectedRoute, and the
 * admin area behind AdminRoute. The guards decide what renders; the API enforces the
 * same rules independently, so hiding a link is a convenience rather than a control.
 */
export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Routes>
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />

            <Route element={<ProtectedRoute />}>
              <Route element={<AppShell />}>
                <Route path="/" element={<EventsPage />} />
                <Route path="/bookings" element={<BookingsPage />} />

                <Route element={<AdminRoute />}>
                  <Route path="/admin/events" element={<AdminEventsPage />} />
                </Route>

                <Route path="/admin" element={<Navigate to="/admin/events" replace />} />
              </Route>
            </Route>

            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
