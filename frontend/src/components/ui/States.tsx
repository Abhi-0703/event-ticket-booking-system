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
    <div className="border border-dashed border-line px-6 py-20 text-center">
      <h3 className="font-display text-xl font-medium">{title}</h3>
      <p className="mx-auto mt-2 max-w-sm text-sm text-muted">{description}</p>
      {action !== undefined ? <div className="mt-7">{action}</div> : null}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="border border-accent bg-accent-soft px-6 py-14 text-center">
      <p className="label-mono text-accent">
        <span aria-hidden="true">* </span>Error
      </p>
      <h3 className="mt-3 font-display text-xl font-medium">That didn’t work</h3>
      <p className="mx-auto mt-2 max-w-md text-sm text-muted">{message}</p>
      {onRetry !== undefined ? (
        <div className="mt-7">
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
    <div className="animate-pulse border border-hairline bg-surface p-6">
      <div className="h-3 w-20 bg-hairline" />
      <div className="mt-5 h-6 w-3/4 bg-hairline" />
      <div className="mt-3 h-4 w-1/2 bg-hairline" />
      <div className="mt-8 h-10 w-full rounded-full bg-hairline" />
    </div>
  );
}
