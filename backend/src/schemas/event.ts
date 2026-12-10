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

/**
 * A query string always carries strings, and a search form that submits every field
 * sends empty ones for the filters the user left alone. Treating `?name=` as "no
 * name filter" rather than "match the empty name" is what lets the frontend send its
 * whole form without pruning it first.
 */
function blankToUndefined<T extends z.ZodType>(schema: T) {
  return z.preprocess(
    (value) => (typeof value === 'string' && value.trim() === '' ? undefined : value),
    schema,
  );
}

export const searchEventsSchema = z
  .object({
    name: blankToUndefined(z.string().trim().max(200).optional()),
    venue: blankToUndefined(z.string().trim().max(200).optional()),
    category: blankToUndefined(category.optional()),
    from: blankToUndefined(startsAt.optional()),
    to: blankToUndefined(startsAt.optional()),
    minPrice: blankToUndefined(
      z.coerce.number().min(0, 'Price cannot be negative.').optional(),
    ),
    maxPrice: blankToUndefined(
      z.coerce.number().min(0, 'Price cannot be negative.').optional(),
    ),

    /**
     * Shows events that have already finished, for the admin screen that manages
     * the whole catalogue.
     *
     * Matched against the literal strings rather than coerced: `Boolean("false")`
     * is `true`, so coercion here would turn "do not include past events" into its
     * opposite.
     *
     * Not restricted to administrators — a past event is no more sensitive than an
     * upcoming one, and the customer-facing screens never ask for them.
     */
    includePast: blankToUndefined(
      z.enum(['true', 'false'], { message: 'includePast must be true or false.' }).optional(),
    ).transform((value) => value === 'true'),
  })
  .refine((query) => query.from === undefined || query.to === undefined || query.from <= query.to, {
    message: 'The end of the range must not be before its start.',
    path: ['to'],
  })
  .refine(
    (query) =>
      query.minPrice === undefined ||
      query.maxPrice === undefined ||
      query.minPrice <= query.maxPrice,
    { message: 'The maximum price must not be below the minimum.', path: ['maxPrice'] },
  );

export type CreateEventInput = z.infer<typeof createEventSchema>;
export type UpdateEventInput = z.infer<typeof updateEventSchema>;
export type SearchEventsQuery = z.infer<typeof searchEventsSchema>;
