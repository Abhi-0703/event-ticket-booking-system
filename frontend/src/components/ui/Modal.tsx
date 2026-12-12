import { useEffect, useRef, type ReactNode } from 'react';

/**
 * A dialog.
 *
 * Built on the native `<dialog>` element, which gives focus trapping, Escape to
 * close and the top layer for free — all things a hand-rolled overlay gets wrong.
 *
 * Escape and backdrop clicks are routed through `onClose`, so the parent stays the
 * single owner of whether the dialog is open.
 */
export function Modal({
  open,
  onClose,
  title,
  description,
  children,
  footer,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const dialog = ref.current;
    if (dialog === null) return;

    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  return (
    <dialog
      ref={ref}
      aria-labelledby="modal-title"
      onCancel={(nativeEvent) => {
        // Escape: let the parent close it, so state cannot drift from the DOM.
        nativeEvent.preventDefault();
        onClose();
      }}
      onClick={(clickEvent) => {
        // Clicking the backdrop lands on the dialog element itself.
        if (clickEvent.target === ref.current) onClose();
      }}
      // The scrim is black in both themes. `bg-ink/55` would be near-white in dark
      // mode, washing the page out instead of dimming it behind the dialog.
      className="m-auto w-[calc(100vw-2rem)] max-w-lg border border-line bg-surface p-0 text-ink backdrop:bg-black/60"
    >
      <header className="border-b border-hairline px-6 py-5">
        <h2 id="modal-title" className="font-display text-xl font-medium">
          {title}
        </h2>
        {description !== undefined ? (
          <p className="mt-1 font-mono text-xs text-muted">{description}</p>
        ) : null}
      </header>

      <div className="px-6 py-6">{children}</div>

      {footer !== undefined ? (
        <footer className="flex justify-end gap-2 border-t border-hairline bg-raised px-6 py-4">
          {footer}
        </footer>
      ) : null}
    </dialog>
  );
}
