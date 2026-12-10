/**
 * Display formatting.
 *
 * Kept in one module so a date or a price reads the same on every screen.
 */

/**
 * The currency the venue charges in.
 *
 * The API stores and returns a plain decimal string with no currency attached, so
 * this is a presentation choice and the only place to change it.
 */
const CURRENCY = 'INR';
const LOCALE = 'en-IN';

const money = new Intl.NumberFormat(LOCALE, {
  style: 'currency',
  currency: CURRENCY,
  minimumFractionDigits: 2,
});

const dateTime = new Intl.DateTimeFormat(LOCALE, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

const dateOnly = new Intl.DateTimeFormat(LOCALE, {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
});

/** "₹1,234.50", or "Free" — a price of zero should not read as a currency amount. */
export function formatPrice(decimalString: string): string {
  const amount = Number(decimalString);

  if (!Number.isFinite(amount)) return decimalString;
  if (amount === 0) return 'Free';

  return money.format(amount);
}

/** Always the full amount, even when zero — for totals, where "Free" would be ambiguous. */
export function formatAmount(decimalString: string): string {
  const amount = Number(decimalString);

  return Number.isFinite(amount) ? money.format(amount) : decimalString;
}

export function formatDateTime(iso: string): string {
  return dateTime.format(new Date(iso));
}

export function formatDate(iso: string): string {
  return dateOnly.format(new Date(iso));
}

/** True once the event has begun — the moment booking and cancelling both close. */
export function hasStarted(iso: string): boolean {
  return new Date(iso).getTime() <= Date.now();
}

/**
 * An ISO timestamp as a `<input type="datetime-local">` value.
 *
 * That input has no timezone, so it needs the date in the viewer's local time with
 * the offset already applied — otherwise an event at 19:00 reopens in the form
 * showing whatever 19:00 UTC is where they are.
 */
export function toDateTimeLocal(iso: string): string {
  const date = new Date(iso);
  const localMs = date.getTime() - date.getTimezoneOffset() * 60_000;

  return new Date(localMs).toISOString().slice(0, 16);
}

/** The reverse: a local form value back to an ISO instant. */
export function fromDateTimeLocal(local: string): string {
  return new Date(local).toISOString();
}

/**
 * "in 3 days", "tomorrow", "in 2 hours" — context the absolute date alone does not
 * give at a glance.
 */
export function relativeToNow(iso: string): string {
  const relative = new Intl.RelativeTimeFormat(LOCALE, { numeric: 'auto' });
  const deltaMs = new Date(iso).getTime() - Date.now();
  const deltaHours = Math.round(deltaMs / 3_600_000);

  if (Math.abs(deltaHours) < 24) return relative.format(deltaHours, 'hour');

  return relative.format(Math.round(deltaHours / 24), 'day');
}
