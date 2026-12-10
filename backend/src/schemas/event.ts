import { z } from 'zod';

/**
 * Request shapes for the event endpoints.
 *
 * Event codes are upper-cased before validation for the same reason emails are
 * lower-cased: `conf-2026` and `CONF-2026` name the same event, and treating them as
 * different would let two events share a code in everything but capitalisation.
 */
const code = z
  .string()
  .trim()
  .toUpperCase()
  .pipe(
    z
      .string()
      .min(1, 'Event code is required.')
      .max(32, 'Event code must be at most 32 characters.'),
  );

const name = z.string().trim().min(1, 'Name is required.').max(200, 'Name is too long.');
const venue = z.string().trim().min(1, 'Venue is required.').max(200, 'Venue is too long.');

const category = z.enum(['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE'], {
  message: 'Choose one of: concert, conference, sports, theatre.',
});

const startsAt = z.coerce.date({ message: 'Enter a valid date and time.' });

const ticketPrice = z.coerce
  .number({ message: 'Enter a ticket price.' })
  .min(0, 'Ticket price cannot be negative.')
  .max(1_000_000, 'Ticket price is unrealistically high.')
  // The column stores two decimal places; silently rounding a third would charge
  // a price nobody asked for.
  .refine(
    (value) => Math.abs(value * 100 - Math.round(value * 100)) < 1e-9,
    'Ticket price can have at most two decimal places.',
  );

const totalSeats = z.coerce
  .number({ message: 'Enter a number of seats.' })
  .int('Seats must be a whole number.')
  .min(1, 'An event needs at least one seat.')
  .max(1_000_000, 'That is more seats than any venue holds.');

export const createEventSchema = z.object({
  code,
  name,
  venue,
  category,
  startsAt,
  ticketPrice,
  totalSeats,
});

/**
 * Updates are partial — a client sends only what changed.
 *
 * Seat counts are deliberately absent. They move through booking, cancellation and
 * the add-seats endpoint, each of which keeps `seatsAvailable` consistent with the
 * bookings that exist. Letting an update overwrite them directly would make it
 * trivial to put the two out of step.
 */
export const updateEventSchema = z
  .object({
    code: code.optional(),
    name: name.optional(),
    venue: venue.optional(),
    category: category.optional(),
    startsAt: startsAt.optional(),
    ticketPrice: ticketPrice.optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    'Provide at least one field to update.',
  );

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
