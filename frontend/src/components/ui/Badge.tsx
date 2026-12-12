import type { ReactNode } from 'react';

type Tone = 'neutral' | 'brand' | 'success' | 'warning' | 'danger';

/**
 * A small uppercase tag. Outlined rather than filled, so a row of them reads as
 * annotation on the page rather than competing blocks of colour.
 */
const tones: Record<Tone, string> = {
  neutral: 'border-hairline bg-raised text-muted',
  brand: 'border-azure/40 bg-azure-soft text-azure',
  success: 'border-positive/40 bg-positive-soft text-positive',
  warning: 'border-caution/40 bg-caution-soft text-caution',
  danger: 'border-accent/40 bg-accent-soft text-accent',
};

export function Badge({ tone = 'neutral', children }: { tone?: Tone; children: ReactNode }) {
  return (
    <span
      className={`inline-flex items-center border px-2 py-0.5 font-mono text-[0.6875rem] font-medium tracking-[0.08em] uppercase ${tones[tone]}`}
    >
      {children}
    </span>
  );
}
