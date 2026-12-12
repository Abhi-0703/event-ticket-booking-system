import { useState, type FormEvent } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';

import { ApiError } from '../api/client';
import { useAuth } from '../auth/useAuth';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Field';
import { AuthLayout } from './AuthLayout';

const MINIMUM_PASSWORD_LENGTH = 8;

export function RegisterPage() {
  const { register, isAuthenticated } = useAuth();
  const navigate = useNavigate();

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmation, setConfirmation] = useState('');

  const [error, setError] = useState<ApiError>();
  /** Checked here because the server has no idea the user typed it twice. */
  const [mismatch, setMismatch] = useState<string>();
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) return <Navigate to="/" replace />;

  async function handleSubmit(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    setError(undefined);
    setMismatch(undefined);

    if (password !== confirmation) {
      setMismatch('The two passwords do not match.');
      return;
    }

    setSubmitting(true);

    try {
      await register({ name, email, password });
      void navigate('/', { replace: true });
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

  // A duplicate email is about the email field, so it belongs beside it rather than
  // in a banner the user has to connect to the right input themselves.
  const emailError =
    error?.code === 'EMAIL_TAKEN' ? error.message : error?.fieldError('email');

  const bannerError =
    error !== undefined && error.code !== 'EMAIL_TAKEN' && error.details.length === 0
      ? error.message
      : undefined;

  return (
    <AuthLayout
      title="Create your account"
      subtitle="It takes a moment, and then you can book."
      footer={
        <>
          Already have an account?{' '}
          <Link
            to="/login"
            className="font-medium text-accent underline decoration-accent/40 underline-offset-4 hover:decoration-accent"
          >
            Sign in
          </Link>
        </>
      }
    >
      <form onSubmit={(formEvent) => void handleSubmit(formEvent)} className="space-y-4" noValidate>
        {bannerError !== undefined ? (
          <p
            role="alert"
            className="flex gap-2 border border-accent bg-accent-soft px-3 py-2.5 text-sm text-accent"
          >
            {bannerError}
          </p>
        ) : null}

        <Input
          label="Name"
          autoComplete="name"
          required
          value={name}
          onChange={(changeEvent) => setName(changeEvent.target.value)}
          error={error?.fieldError('name')}
          placeholder="Ada Lovelace"
        />

        <Input
          label="Email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(changeEvent) => setEmail(changeEvent.target.value)}
          error={emailError}
          placeholder="you@example.com"
        />

        <Input
          label="Password"
          type="password"
          autoComplete="new-password"
          required
          minLength={MINIMUM_PASSWORD_LENGTH}
          value={password}
          onChange={(changeEvent) => setPassword(changeEvent.target.value)}
          error={error?.fieldError('password')}
          hint={`At least ${MINIMUM_PASSWORD_LENGTH} characters.`}
          placeholder="••••••••"
        />

        <Input
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          required
          value={confirmation}
          onChange={(changeEvent) => {
            setConfirmation(changeEvent.target.value);
            setMismatch(undefined);
          }}
          error={mismatch}
          placeholder="••••••••"
        />

        <Button type="submit" loading={submitting} className="w-full">
          Create account
        </Button>
      </form>
    </AuthLayout>
  );
}
