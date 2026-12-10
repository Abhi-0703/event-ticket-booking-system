/**
 * The shapes the API returns.
 *
 * Hand-written to mirror the backend's mappers. They are small and stable, and
 * keeping them here means the frontend compiles on its own without a build step
 * that reaches into the backend.
 */

export type Role = 'USER' | 'ADMIN';
export type Category = 'CONCERT' | 'CONFERENCE' | 'SPORTS' | 'THEATRE';
export type BookingStatus = 'CONFIRMED' | 'CANCELLED';

export const CATEGORIES: Category[] = ['CONCERT', 'CONFERENCE', 'SPORTS', 'THEATRE'];

/** Title case for display: CONCERT → Concert. */
export function categoryLabel(category: Category): string {
  return category.charAt(0) + category.slice(1).toLowerCase();
}

export interface User {
  id: string;
  email: string;
  name: string;
  role: Role;
  createdAt: string;
}

export interface Event {
  id: string;
  code: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: string;
  /** A decimal string such as "149.50" — see the backend's event mapper. */
  ticketPrice: string;
  totalSeats: number;
  seatsAvailable: number;
  createdAt: string;
  updatedAt: string;
}

export interface Booking {
  id: string;
  userId: string;
  eventId: string;
  tickets: number;
  totalPrice: string;
  status: BookingStatus;
  bookedAt: string;
  cancelledAt: string | null;
  event?: Event;
}

export interface AuthResult {
  token: string;
  user: User;
}

export interface FieldError {
  field: string;
  message: string;
}

/** The envelope every failure uses. */
export interface ApiErrorBody {
  error: {
    code: string;
    message: string;
    details?: FieldError[];
  };
}
