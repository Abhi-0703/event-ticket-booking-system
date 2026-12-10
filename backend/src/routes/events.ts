import { Router } from 'express';

import { EventController } from '../controllers/event-controller.js';
import { authenticate } from '../middleware/authenticate.js';
import { requireAdmin } from '../middleware/require-admin.js';
import { validateBody } from '../middleware/validate.js';
import { createEventSchema, updateEventSchema } from '../schemas/event.js';

export const eventsRouter = Router();

const controller = new EventController();

// Every event route requires a logged-in caller; the admin-only ones add requireAdmin.
eventsRouter.use(authenticate);

eventsRouter.get('/', controller.listUpcoming);

eventsRouter.post('/', requireAdmin, validateBody(createEventSchema), controller.create);
eventsRouter.put('/:id', requireAdmin, validateBody(updateEventSchema), controller.update);
eventsRouter.delete('/:id', requireAdmin, controller.remove);
