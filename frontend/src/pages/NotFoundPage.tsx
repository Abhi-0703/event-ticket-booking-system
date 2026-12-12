import { Link } from 'react-router-dom';

export function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 text-center">
      <p className="label-mono text-accent">
        <span aria-hidden="true">* </span>404
      </p>
      <h1 className="mt-4 font-display text-4xl font-medium tracking-tight">
        We can’t find that page
      </h1>
      <p className="mt-3 max-w-sm text-sm text-muted">
        The link may be out of date, or the page may have moved.
      </p>
      <Link
        to="/"
        className="mt-9 inline-flex items-center justify-center rounded-full border border-ink bg-ink px-5 py-2.5 font-mono text-xs font-medium tracking-[0.12em] text-surface uppercase transition hover:bg-transparent hover:text-ink"
      >
        Back to events
      </Link>
    </div>
  );
}
