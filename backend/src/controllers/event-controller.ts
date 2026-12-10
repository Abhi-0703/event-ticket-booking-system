import type { RequestHandler } from 'express';

import { EventService } from '../services/event-service.js';
import { toPublicEvent } from '../mappers/event.js';
import type { CreateEventInput, SearchEventsQuery, UpdateEventInput } from '../schemas/event.js';
import type { AddSeatsInput } from '../schemas/booking.js';

/**
 * Translates HTTP to the event service and back. No business rules here.
 *
 * Bodies are cast because the route's `validateBody` has already parsed them, and
 * Express 5 forwards rejected promises to the error middleware on its own.
 */
export class EventController {
  constructor(private readonly service: EventService = new EventService()) {}

  create: RequestHandler = async (req, res) => {
    const event = await this.service.create(req.body as CreateEventInput);

    res.status(201).json(toPublicEvent(event));
  };

  listUpcoming: RequestHandler = async (_req, res) => {
    const events = await this.service.listUpcoming();

    res.status(200).json(events.map(toPublicEvent));
  };

  search: RequestHandler = async (req, res) => {
    const events = await this.service.search(req.validatedQuery as SearchEventsQuery);

    res.status(200).json(events.map(toPublicEvent));
  };

  update: RequestHandler = async (req, res) => {
    const event = await this.service.update(req.params.id as string, req.body as UpdateEventInput);

    res.status(200).json(toPublicEvent(event));
  };

  remove: RequestHandler = async (req, res) => {
    await this.service.delete(req.params.id as string);

    res.status(204).send();
  };

  addSeats: RequestHandler = async (req, res) => {
    const { seats } = req.body as AddSeatsInput;
    const event = await this.service.addSeats(req.params.id as string, seats);

    res.status(200).json(toPublicEvent(event));
  };
}
