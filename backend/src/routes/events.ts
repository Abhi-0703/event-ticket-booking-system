import { Router } from 'express';

import { BookingController } from '../controllers/booking-controller.js';
import { EventController } from '../controllers/event-controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireAdmin } from '../middleware/require-admin.js';
import { validateBody, validateQuery } from '../middleware/validate.js';
import { createEventSchema, searchEventsSchema, updateEventSchema } from '../schemas/event.js';
import { addSeatsSchema, bookTicketsSchema } from '../schemas/booking.js';

export const eventsRouter = Router();

const controller = new EventController();
const bookings = new BookingController();

// Every event route requires a logged-in caller; the admin-only ones add requireAdmin.
eventsRouter.use(authenticate);

// Registered before any '/:id' route: Express matches in order, so a parameter
// route declared first would swallow '/search' and treat it as an event id.
eventsRouter.get('/search', validateQuery(searchEventsSchema), controller.search);

eventsRouter.get('/', controller.listUpcoming);

eventsRouter.post('/', requireAdmin, validateBody(createEventSchema), controller.create);
eventsRouter.put('/:id', requireAdmin, validateBody(updateEventSchema), controller.update);
eventsRouter.delete('/:id', requireAdmin, controller.remove);

// Booking is open to any logged-in user; changing capacity is not.
eventsRouter.post('/:id/book', validateBody(bookTicketsSchema), bookings.book);
eventsRouter.post(
  '/:id/add-seats',
  requireAdmin,
  validateBody(addSeatsSchema),
  controller.addSeats,
);
