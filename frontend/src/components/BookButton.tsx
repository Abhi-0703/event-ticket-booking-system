import { Button } from './ui/Button';
import { hasStarted } from '../lib/format';
import type { Event } from '../types/api';

/**
 * The Book button, with its reason for being unavailable.
 *
 * A disabled button with no explanation is a dead end, so when booking is not
 * possible the label says why rather than leaving the user to guess.
 *
 * This is a convenience, not a control: the API refuses a sold-out or started event
 * regardless of what the page lets you click.
 */
export function BookButton({ event, onBook }: { event: Event; onBook: () => void }) {
  const started = hasStarted(event.startsAt);
  const soldOut = event.seatsAvailable === 0;

  if (started) {
    return (
      <Button variant="secondary" disabled className="w-full">
        Event has started
      </Button>
    );
  }

  if (soldOut) {
    return (
      <Button variant="secondary" disabled className="w-full">
        Sold out
      </Button>
    );
  }

  return (
    <Button onClick={onBook} className="w-full">
      Book tickets
    </Button>
  );
}
