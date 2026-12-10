import type { RequestHandler } from 'express';

import { BookingService } from '../services/booking-service.js';
import { toPublicBooking } from '../mappers/booking.js';
import type { BookTicketsInput } from '../schemas/booking.js';

/**
 * Translates HTTP to the booking service and back.
 *
 * The user comes from `req.user`, set by `authenticate` — never from the body, so a
 * caller cannot book on somebody else's behalf by naming them.
 */
export class BookingController {
  constructor(private readonly service: BookingService = new BookingService()) {}

  book: RequestHandler = async (req, res) => {
    const { tickets } = req.body as BookTicketsInput;
    // `authenticate` guarantees req.user on this route.
    const userId = req.user!.id;

    const booking = await this.service.book(userId, req.params.id as string, tickets);

    res.status(201).json(toPublicBooking(booking));
  };

  listMine: RequestHandler = async (req, res) => {
    const bookings = await this.service.listForUser(req.user!.id);

    res.status(200).json(bookings.map(toPublicBooking));
  };

  cancel: RequestHandler = async (req, res) => {
    const booking = await this.service.cancel(req.user!.id, req.params.id as string);

    res.status(200).json(toPublicBooking(booking));
  };
}
