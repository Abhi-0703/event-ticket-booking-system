import type { ReactNode } from 'react';

import { Button } from './Button';

/**
 * The three things a data-backed screen can be showing instead of content.
 * Kept together so every page handles them the same way.
 */

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="rounded-card border border-dashed border-slate-300 px-6 py-16 text-center dark:border-slate-700">
      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      <p className="mx-auto mt-1.5 max-w-sm text-sm text-slate-500 dark:text-slate-400">
        {description}
      </p>
      {action !== undefined ? <div className="mt-6">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div
      role="alert"
      className="rounded-card border border-rose-200 bg-rose-50 px-6 py-10 text-center dark:border-rose-900 dark:bg-rose-950/40"
    >
      <h3 className="text-base font-semibold text-rose-900 dark:text-rose-200">
        That didn’t work
      </h3>
      <p className="mx-auto mt-1.5 max-w-md text-sm text-rose-700 dark:text-rose-300">{message}</p>
      {onRetry !== undefined ? (
        <div className="mt-6">
          <Button variant="secondary" size="sm" onClick={onRetry}>
            Try again
          </Button>
        </div>
      ) : null}
    </div>
  );
}

/** A grey placeholder shaped roughly like the content it stands in for. */
export function SkeletonCard() {
  return (
    <div className="animate-pulse rounded-card border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
      <div className="h-3 w-20 rounded bg-slate-200 dark:bg-slate-800" />
      <div className="mt-4 h-5 w-3/4 rounded bg-slate-200 dark:bg-slate-800" />
      <div className="mt-2.5 h-4 w-1/2 rounded bg-slate-200 dark:bg-slate-800" />
      <div className="mt-6 h-9 w-full rounded-lg bg-slate-200 dark:bg-slate-800" />
    </div>
  );
}
