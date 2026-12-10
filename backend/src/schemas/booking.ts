import { z } from 'zod';

/**
 * Request shapes for booking and capacity changes.
 *
 * These are strict `z.number()` rather than `z.coerce.number()`: the body is JSON,
 * which carries real numbers, so `"2"` is a client bug worth reporting rather than
 * something to quietly fix. Coercion would also accept `true` as 1.
 */
const wholeCountOfAtLeastOne = (subject: string) =>
  z
    .number({ message: `Enter a number of ${subject}.` })
    .int(`The number of ${subject} must be a whole number.`)
    .min(1, `You must choose at least one ${subject.replace(/s$/, '')}.`)
    .max(1_000_000, `That is more ${subject} than any venue holds.`);

export const bookTicketsSchema = z.object({
  tickets: wholeCountOfAtLeastOne('tickets'),
});

export const addSeatsSchema = z.object({
  seats: wholeCountOfAtLeastOne('seats'),
});

export type BookTicketsInput = z.infer<typeof bookTicketsSchema>;
export type AddSeatsInput = z.infer<typeof addSeatsSchema>;
