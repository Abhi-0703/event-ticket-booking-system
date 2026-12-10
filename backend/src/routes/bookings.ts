import { Router } from 'express';

import { BookingController } from '../controllers/booking-controller.js';
import { authenticate } from '../middleware/authenticate.js';

export const bookingsRouter = Router();

const controller = new BookingController();

// Both routes act on the caller's own bookings, so every one needs a logged-in user.
// Neither takes an admin guard: cancelling is the booker's right, not a privilege.
bookingsRouter.use(authenticate);

bookingsRouter.get('/me', controller.listMine);
bookingsRouter.post('/:id/cancel', controller.cancel);
