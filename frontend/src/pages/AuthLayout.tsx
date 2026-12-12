import type { ReactNode } from 'react';

/**
 * The centred panel the sign-in and sign-up forms sit in.
 *
 * A hard-ruled card on the sage canvas, with the wordmark above it — the same
 * framing device the rest of the app uses, reduced to one element.
 */
export function AuthLayout({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}) {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center px-4 py-12">
      <div className="w-full max-w-md">
        <div className="mb-6 text-center">
          <span className="font-mono text-lg font-bold tracking-tight">
            <span className="text-accent">//</span> Ticketing
          </span>
        </div>

        <div className="border border-line bg-surface">
          <header className="border-b border-hairline px-7 py-6">
            <h1 className="font-display text-3xl leading-tight font-medium">
              <span aria-hidden="true" className="mr-2 text-accent">
                ✦
              </span>
              {title}
            </h1>
            <p className="mt-2 text-sm text-muted">{subtitle}</p>
          </header>

          <div className="px-7 py-7">{children}</div>
        </div>

        <p className="mt-6 text-center font-mono text-xs text-muted">{footer}</p>
      </div>
    </div>
  );
}
