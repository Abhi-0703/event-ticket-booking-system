import type { ButtonHTMLAttributes, ReactNode } from 'react';

import { Spinner } from './Spinner';

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
type Size = 'sm' | 'md';

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: Variant;
  size?: Size;
  /** Shows a spinner and blocks further clicks while a request is in flight. */
  loading?: boolean;
  children: ReactNode;
}

/**
 * Pill-shaped, uppercase and monospaced — the one soft shape in an otherwise
 * square, hard-ruled layout, which is what makes actions obvious at a glance.
 */
const base =
  'inline-flex items-center justify-center gap-2 rounded-full border transition ' +
  'font-mono text-xs font-medium tracking-[0.12em] uppercase ' +
  'disabled:cursor-not-allowed disabled:opacity-40';

const variants: Record<Variant, string> = {
  primary: 'border-ink bg-ink text-surface hover:bg-transparent hover:text-ink',
  secondary: 'border-line bg-transparent text-ink hover:bg-ink hover:text-surface hover:border-ink',
  ghost: 'border-transparent bg-transparent text-muted hover:border-line hover:text-ink',
  danger: 'border-accent bg-accent text-on-accent hover:bg-transparent hover:text-accent',
};

const sizes: Record<Size, string> = {
  sm: 'px-3.5 py-1.5',
  md: 'px-5 py-2.5',
};

export function Button({
  variant = 'primary',
  size = 'md',
  loading = false,
  disabled,
  className = '',
  children,
  ...props
}: ButtonProps) {
  return (
    <button
      // A button that submits twice is a double booking, so a loading button is
      // disabled rather than merely decorated with a spinner.
      disabled={disabled === true || loading}
      className={`${base} ${variants[variant]} ${sizes[size]} ${className}`}
      {...props}
    >
      {loading ? <Spinner label="Working" className="-ml-1" /> : null}
      {children}
    </button>
  );
}
