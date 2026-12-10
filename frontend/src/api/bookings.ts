import { request } from './client';
import type { Booking } from '../types/api';

export const bookingsApi = {
  /**
   * Books tickets for an event.
   *
   * Lives here rather than in the events module because it creates a booking; the
   * path belongs to the event only because that is what is being booked.
   */
  create(eventId: string, tickets: number): Promise<Booking> {
    return request(`/api/events/${eventId}/book`, { method: 'POST', body: { tickets } });
  },

  mine(): Promise<Booking[]> {
    return request('/api/bookings/me');
  },

  cancel(bookingId: string): Promise<Booking> {
    return request(`/api/bookings/${bookingId}/cancel`, { method: 'POST' });
  },
};
