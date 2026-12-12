import { useState, type FormEvent } from 'react';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';

import { ApiError } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Field';
import { AuthLayout } from './AuthLayout';

export function LoginPage() {
  const { login, isAuthenticated } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<ApiError>();
  const [submitting, setSubmitting] = useState(false);

  /** Where the guard sent them from, so they land back where they were going. */
  const destination = (location.state as { from?: { pathname: string } } | null)?.from?.pathname;

  // Already signed in: skip the form rather than offering a pointless second login.
  if (isAuthenticated) {
    return <Navigate to={destination ?? '/'} replace />;
  }

  async function handleSubmit(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    setError(undefined);
    setSubmitting(true);

    try {
      await login({ email, password });
      void navigate(destination ?? '/', { replace: true });
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught
          : new ApiError(0, 'UNKNOWN_ERROR', 'Something went wrong. Please try again.'),
      );
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <AuthLayout
      title="Welcome back"
      subtitle="Sign in to book tickets and manage your bookings."
      footer={
        <>
          New here?{' '}
          <Link to="/register" className="font-medium text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent">
            Create an account
          </Link>
        </>
      }
    >
      <form onSubmit={(formEvent) => void handleSubmit(formEvent)} className="space-y-4" noValidate>
        {/* The server answers wrong-password and unknown-email identically, so this
            message stays vague on purpose — it must not reveal which it was. */}
        {error !== undefined ? (
          <p
            role="alert"
            className="flex gap-2 border border-accent bg-accent-soft px-3 py-2.5 text-sm text-accent"
          >
            {error.message}
          </p>
        ) : null}

        <Input
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(changeEvent) => setEmail(changeEvent.target.value)}
          error={error?.fieldError('email')}
          placeholder="you@example.com"
        />

        <Input
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={password}
          onChange={(changeEvent) => setPassword(changeEvent.target.value)}
          error={error?.fieldError('password')}
          placeholder="••••••••"
        />

        <Button type="submit" loading={submitting} className="w-full">
          Sign in
        </Button>
      </form>
    </AuthLayout>
  );
}
