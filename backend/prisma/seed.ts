import 'dotenv/config';

import { PrismaPg } from '@prisma/adapter-pg';
import { PrismaClient, type Category } from '@prisma/client';
import bcrypt from 'bcryptjs';

/**
 * Demo data for local development and for reviewing the app.
 *
 * Deliberately covers the states the UI has to handle — a sold-out event, one that
 * has already finished, a free event, a nearly-full one — so every branch can be
 * seen without hand-crafting data first.
 *
 * Run with: npm run db:seed
 */

// Its own client: the seed runs as a standalone script, outside the application.
const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL }),
});

const DEMO_PASSWORD = 'Password123!';

/** Days from now, at a tidy hour, so seeded dates read sensibly in the UI. */
function at(days: number, hour = 19): Date {
  const date = new Date();

  date.setDate(date.getDate() + days);
  date.setHours(hour, 0, 0, 0);

  return date;
}

interface SeedEvent {
  code: string;
  name: string;
  venue: string;
  category: Category;
  startsAt: Date;
  ticketPrice: string;
  totalSeats: number;
  seatsAvailable: number;
}

const events: SeedEvent[] = [
  {
    code: 'JAZZ-NIGHT',
    name: 'Midnight Jazz Session',
    venue: 'The Blue Room',
    category: 'CONCERT',
    startsAt: at(3),
    ticketPrice: '45.00',
    totalSeats: 120,
    seatsAvailable: 86,
  },
  {
    code: 'TECH-2027',
    name: 'Tech Conference 2027',
    venue: 'Convention Centre',
    category: 'CONFERENCE',
    startsAt: at(21, 9),
    ticketPrice: '249.99',
    totalSeats: 500,
    seatsAvailable: 312,
  },
  {
    code: 'CUP-FINAL',
    name: 'City Cup Final',
    venue: 'Riverside Stadium',
    category: 'SPORTS',
    startsAt: at(14, 15),
    ticketPrice: '89.50',
    totalSeats: 2000,
    seatsAvailable: 4,
  },
  {
    code: 'HAMLET',
    name: 'Hamlet',
    venue: 'The Old Playhouse',
    category: 'THEATRE',
    startsAt: at(7, 20),
    ticketPrice: '62.00',
    totalSeats: 300,
    seatsAvailable: 0, // Sold out — the Book button must be disabled.
  },
  {
    code: 'OPEN-MIC',
    name: 'Open Mic Friday',
    venue: 'The Corner Bar',
    category: 'CONCERT',
    startsAt: at(2, 21),
    ticketPrice: '0.00', // Free — the UI should not show "£0.00 each" oddly.
    totalSeats: 80,
    seatsAvailable: 64,
  },
  {
    code: 'DESIGN-WK',
    name: 'Design Week Workshops',
    venue: 'Makers Hall',
    category: 'CONFERENCE',
    startsAt: at(45, 10),
    ticketPrice: '120.00',
    totalSeats: 150,
    seatsAvailable: 150,
  },
  {
    code: 'MARATHON',
    name: 'Coastal Half Marathon',
    venue: 'Seafront',
    category: 'SPORTS',
    startsAt: at(60, 8),
    ticketPrice: '35.00',
    totalSeats: 1000,
    seatsAvailable: 743,
  },
  {
    code: 'NUTCRACKER',
    name: 'The Nutcracker',
    venue: 'Royal Theatre',
    category: 'THEATRE',
    startsAt: at(-5, 19), // Already finished — must not appear in listings.
    ticketPrice: '75.00',
    totalSeats: 400,
    seatsAvailable: 0,
  },
];

async function main(): Promise<void> {
  if (process.env.NODE_ENV === 'production') {
    throw new Error('Refusing to seed a production database.');
  }

  console.info('Clearing existing data…');
  // Order matters: bookings reference both of the others.
  await prisma.booking.deleteMany();
  await prisma.event.deleteMany();
  await prisma.user.deleteMany();

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const admin = await prisma.user.create({
    data: {
      email: 'admin@ticketing.test',
      name: 'Admin User',
      passwordHash,
      // The only way an administrator is created — there is no public route to it.
      role: 'ADMIN',
    },
  });

  const customer = await prisma.user.create({
    data: { email: 'user@ticketing.test', name: 'Ada Lovelace', passwordHash, role: 'USER' },
  });

  await prisma.event.createMany({ data: events });
  const created = await prisma.event.findMany();
  const byCode = new Map(created.map((event) => [event.code, event]));

  // A couple of bookings so "My Bookings" is not empty on first look: one live,
  // one already cancelled, so both states are visible.
  const jazz = byCode.get('JAZZ-NIGHT')!;
  const cup = byCode.get('CUP-FINAL')!;

  await prisma.booking.create({
    data: {
      userId: customer.id,
      eventId: jazz.id,
      tickets: 2,
      totalPrice: '90.00',
      status: 'CONFIRMED',
    },
  });

  await prisma.booking.create({
    data: {
      userId: customer.id,
      eventId: cup.id,
      tickets: 1,
      totalPrice: '89.50',
      status: 'CANCELLED',
      cancelledAt: new Date(),
    },
  });

  console.info(`Seeded ${events.length} events and 2 users.`);
  console.info('');
  console.info('  Admin:    admin@ticketing.test  /  ' + DEMO_PASSWORD);
  console.info('  Customer: user@ticketing.test   /  ' + DEMO_PASSWORD);
  console.info('');
  console.info(`  (admin id ${admin.id})`);
}

main()
  .catch((error: unknown) => {
    console.error('Seeding failed:', error);
    process.exitCode = 1;
  })
  .finally(() => {
    void prisma.$disconnect();
  });
