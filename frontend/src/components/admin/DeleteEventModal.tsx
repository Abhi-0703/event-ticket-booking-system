import { useState } from 'react';

import { ApiError } from '../../api/client';
import { eventsApi } from '../../api/events';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/useToast';
import type { Event } from '../../types/api';

/**
 * Deletes an event, after naming it.
 *
 * The API refuses to delete an event with confirmed bookings, so that rejection is
 * shown here rather than as a toast — it is a reason to do something else, not a
 * notification to dismiss.
 */
export function DeleteEventModal({
  event,
  onClose,
  onDeleted,
}: {
  event: Event | null;
  onClose: () => void;
  onDeleted: () => void;
}) {
  const toast = useToast();
  const [error, setError] = useState<ApiError>();
  const [deleting, setDeleting] = useState(false);

  if (event === null) return null;

  async function remove() {
    if (event === null) return;

    setError(undefined);
    setDeleting(true);

    try {
      await eventsApi.remove(event.id);
      toast.success(`${event.name} deleted.`);
      onDeleted();
      onClose();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught
          : new ApiError(0, 'UNKNOWN_ERROR', 'Something went wrong. Please try again.'),
      );
    } finally {
      setDeleting(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Delete this event?"
      description={`${event.name} (${event.code})`}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={deleting}>
            Keep it
          </Button>
          <Button variant="danger" onClick={() => void remove()} loading={deleting}>
            Delete event
          </Button>
        </>
      }
    >
      {error !== undefined ? (
        <p
          role="alert"
          className="mb-4 rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
        >
          {error.message}
        </p>
      ) : null}

      <p className="text-sm text-slate-600 dark:text-slate-400">
        This cannot be undone. An event with confirmed bookings cannot be deleted — cancel those
        bookings first, so the customers’ records survive.
      </p>
    </Modal>
  );
}
