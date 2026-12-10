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
      className="m-auto w-[calc(100vw-2rem)] max-w-md rounded-card bg-white p-0 text-slate-900 shadow-xl backdrop:bg-slate-900/50 backdrop:backdrop-blur-sm dark:bg-slate-900 dark:text-slate-100"
    >
      <div className="p-6">
        <h2 id="modal-title" className="text-lg font-semibold">
          {title}
        </h2>
        {description !== undefined ? (
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">{description}</p>
        ) : null}

        <div className="mt-5">{children}</div>
      </div>

      {footer !== undefined ? (
        <div className="flex justify-end gap-2 rounded-b-card border-t border-slate-200 bg-slate-50 px-6 py-4 dark:border-slate-800 dark:bg-slate-950/50">
          {footer}
        </div>
      ) : null}
    </dialog>
  );
}
