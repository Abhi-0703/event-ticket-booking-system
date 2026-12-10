import { useState, type FormEvent } from 'react';

import { ApiError } from '../../api/client';
import { eventsApi, type EventInput } from '../../api/events';
import { Button } from '../ui/Button';
import { Input, Select } from '../ui/Field';
import { Modal } from '../ui/Modal';
import { useToast } from '../ui/useToast';
import { fromDateTimeLocal, toDateTimeLocal } from '../../lib/format';
import { CATEGORIES, categoryLabel, type Category, type Event } from '../../types/api';

interface FormState {
  code: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: string;
  ticketPrice: string;
  totalSeats: string;
}

function initialState(event: Event | null): FormState {
  if (event === null) {
    return {
      code: '',
      name: '',
      venue: '',
      category: 'CONCERT',
      startsAt: '',
      ticketPrice: '',
      totalSeats: '',
    };
  }

  return {
    code: event.code,
    name: event.name,
    venue: event.venue,
    category: event.category,
    startsAt: toDateTimeLocal(event.startsAt),
    ticketPrice: event.ticketPrice,
    totalSeats: String(event.totalSeats),
  };
}

/**
 * Creates or edits an event.
 *
 * One form for both, because the fields are the same — except the seat count, which
 * only appears when creating. Afterwards, capacity moves only through booking,
 * cancellation and Add seats, each of which keeps `seatsAvailable` consistent with
 * the bookings that exist. The API rejects it here too.
 *
 * The caller keys this on the event id, so switching rows remounts it with the right
 * values rather than needing an effect to copy props into state.
 */
export function EventFormModal({
  event,
  open,
  onClose,
  onSaved,
}: {
  /** The event being edited, or null to create a new one. */
  event: Event | null;
  open: boolean;
  onClose: () => void;
  onSaved: () => void;
}) {
  const toast = useToast();
  const [form, setForm] = useState<FormState>(() => initialState(event));
  const [error, setError] = useState<ApiError>();
  const [saving, setSaving] = useState(false);

  const editing = event !== null;
  const set = (key: keyof FormState) => (value: string) => setForm({ ...form, [key]: value });

  async function save(submitEvent: FormEvent) {
    submitEvent.preventDefault();
    setError(undefined);
    setSaving(true);

    try {
      const common = {
        code: form.code,
        name: form.name,
        venue: form.venue,
        category: form.category,
        startsAt: fromDateTimeLocal(form.startsAt),
        ticketPrice: Number(form.ticketPrice),
      };

      if (editing) {
        await eventsApi.update(event.id, common);
        toast.success(`${form.name} updated.`);
      } else {
        await eventsApi.create({ ...common, totalSeats: Number(form.totalSeats) } as EventInput);
        toast.success(`${form.name} created.`);
      }

      onSaved();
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

  // A duplicate code is about the code field, so it belongs beside it.
  const codeError =
    error?.code === 'EVENT_CODE_TAKEN' ? error.message : error?.fieldError('code');

  const bannerError =
    error !== undefined && error.code !== 'EVENT_CODE_TAKEN' && error.details.length === 0
      ? error.message
      : undefined;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editing ? 'Edit event' : 'New event'}
      description={editing ? event.name : 'Add an event to the catalogue.'}
      footer={
        <>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Cancel
          </Button>
          <Button type="submit" form="event-form" loading={saving}>
            {editing ? 'Save changes' : 'Create event'}
          </Button>
        </>
      }
    >
      <form id="event-form" onSubmit={(formEvent) => void save(formEvent)} className="space-y-4" noValidate>
        {bannerError !== undefined ? (
          <p
            role="alert"
            className="rounded-lg bg-rose-50 px-3 py-2.5 text-sm text-rose-700 dark:bg-rose-950/50 dark:text-rose-300"
          >
            {bannerError}
          </p>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Event code"
            required
            value={form.code}
            onChange={(changeEvent) => set('code')(changeEvent.target.value)}
            error={codeError}
            hint="Unique, e.g. JAZZ-NIGHT"
            placeholder="JAZZ-NIGHT"
          />

          <Select
            label="Category"
            value={form.category}
            onChange={(changeEvent) =>
              setForm({ ...form, category: changeEvent.target.value as Category })
            }
          >
            {CATEGORIES.map((category) => (
              <option key={category} value={category}>
                {categoryLabel(category)}
              </option>
            ))}
          </Select>
        </div>

        <Input
          label="Name"
          required
          value={form.name}
          onChange={(changeEvent) => set('name')(changeEvent.target.value)}
          error={error?.fieldError('name')}
          placeholder="Midnight Jazz Session"
        />

        <Input
          label="Venue"
          required
          value={form.venue}
          onChange={(changeEvent) => set('venue')(changeEvent.target.value)}
          error={error?.fieldError('venue')}
          placeholder="The Blue Room"
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Starts at"
            type="datetime-local"
            required
            value={form.startsAt}
            onChange={(changeEvent) => set('startsAt')(changeEvent.target.value)}
            error={error?.fieldError('startsAt')}
          />

          <Input
            label="Ticket price"
            type="number"
            min={0}
            step="0.01"
            required
            value={form.ticketPrice}
            onChange={(changeEvent) => set('ticketPrice')(changeEvent.target.value)}
            error={error?.fieldError('ticketPrice')}
            hint="0 for a free event"
            placeholder="45.00"
          />
        </div>

        {editing ? null : (
          <Input
            label="Total seats"
            type="number"
            min={1}
            step="1"
            required
            value={form.totalSeats}
            onChange={(changeEvent) => set('totalSeats')(changeEvent.target.value)}
            error={error?.fieldError('totalSeats')}
            hint="Capacity is changed later with Add seats."
            placeholder="120"
          />
        )}
      </form>
    </Modal>
  );
}
