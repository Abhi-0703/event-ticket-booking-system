import { useId, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes } from 'react';

interface FieldShellProps {
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
  children: (props: { id: string; describedBy: string | undefined; invalid: boolean }) => ReactNode;
}

/**
 * Label, control, hint and error, wired together.
 *
 * The id is generated and passed to the control, so clicking the label focuses it;
 * the error and hint are linked through aria-describedby, so a screen reader
 * announces why a field was rejected instead of just that it is invalid.
 */
function FieldShell({ label, error, hint, children }: FieldShellProps) {
  const id = useId();
  const errorId = `${id}-error`;
  const hintId = `${id}-hint`;
  const describedBy =
    [error !== undefined ? errorId : null, hint !== undefined ? hintId : null]
      .filter(Boolean)
      .join(' ') || undefined;

  return (
    <div className="space-y-2">
      <label htmlFor={id} className="label-mono block text-muted">
        {label}
      </label>

      {children({ id, describedBy, invalid: error !== undefined })}

      {hint !== undefined && error === undefined ? (
        <p id={hintId} className="font-mono text-[0.6875rem] text-faint">
          {hint}
        </p>
      ) : null}

      {error !== undefined ? (
        <p id={errorId} className="flex gap-1.5 font-mono text-[0.6875rem] text-accent">
          {/* The red asterisk the design uses to flag a note. */}
          <span aria-hidden="true">*</span>
          {error}
        </p>
      ) : null}
    </div>
  );
}

/** Square corners and a hard rule — inputs are part of the grid, not floating chips. */
const control =
  'w-full border bg-surface px-3 py-2.5 text-sm text-ink transition ' +
  'placeholder:text-faint focus:border-ink';

const normal = 'border-hairline';
const invalidStyles = 'border-accent';

interface InputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'id'> {
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
}

export function Input({ label, error, hint, className = '', ...props }: InputProps) {
  return (
    <FieldShell label={label} error={error} hint={hint}>
      {({ id, describedBy, invalid }) => (
        <input
          id={id}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className={`${control} ${invalid ? invalidStyles : normal} ${className}`}
          {...props}
        />
      )}
    </FieldShell>
  );
}

interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'id'> {
  label: string;
  error?: string | undefined;
  hint?: string | undefined;
  children: ReactNode;
}

export function Select({ label, error, hint, className = '', children, ...props }: SelectProps) {
  return (
    <FieldShell label={label} error={error} hint={hint}>
      {({ id, describedBy, invalid }) => (
        <select
          id={id}
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className={`${control} ${invalid ? invalidStyles : normal} ${className}`}
          {...props}
        >
          {children}
        </select>
      )}
    </FieldShell>
  );
}
