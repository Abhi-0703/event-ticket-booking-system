import { useState, type FormEvent } from 'react';

import { ApiError } from '../../api/client';
import { eventsApi } from '../../api/events';
import { Button } from '../ui/Button';
import { Input } from '../ui/Field';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/useToast';
import type { Event } from '../../types/api';

/**
 * Adds capacity to an event.
 *
 * Separate from the edit form on purpose: seats are not a field to overwrite but an
 * amount to add. Setting `totalSeats` directly could leave it inconsistent with the
 * tickets already sold, whereas adding raises both counts together.
 */
export function AddSeatsModal({
  event,
  onClose,
  onAdded,
}: {
  event: Event | null;
  onClose: () => void;
  onAdded: () => void;
}) {
  const toast = useToast();
  const [seats, setSeats] = useState('50');
  const [error, setError] = useState<ApiError>();
  const [saving, setSaving] = useState(false);

  if (event === null) return null;

  async function add(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    if (event === null) return;

    setError(undefined);
    setSaving(true);

    try {
      const updated = await eventsApi.addSeats(event.id, Number(seats));
      toast.success(`${event.name} now has ${updated.seatsAvailable} seats available.`);
      onAdded();
      onClose();
    } catch (caught) {
      setError(
        caught instanceof ApiError
          ? caught
          : new ApiError(0, 'UNKNOWN_ERROR', 'Something went wrong. Please try again.'),
      );
    } finally {
      setSaving(false);
    }
  }

  return (
    <Modal
      open
      onClose={onClose}
      title="Add seats"
      description={event.name}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="add-seats-form" loading={saving}>
            Add seats
          </Button>
        </>
      }
    >
      <form id="add-seats-form" onSubmit={(formEvent) => void add(formEvent)} noValidate>
        <p className="mb-4 text-sm text-slate-600 dark:text-slate-400">
          Currently {event.seatsAvailable} of {event.totalSeats} available. Adding raises both the
          capacity and the seats on sale.
        </p>

        <Input
          label="Seats to add"
          type="number"
          min={1}
          step="1"
          required
          autoFocus
          value={seats}
          onChange={(changeEvent) => setSeats(changeEvent.target.value)}
          error={error?.fieldError('seats') ?? error?.message}
        />
      </form>
    </Modal>
  );
}
