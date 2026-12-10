# Architecture — Event Ticket Booking System

> Living document. Update it when a structural decision changes, not for routine code edits.
> Last updated: 2026-12-10

---

## 1. Overview

A full-stack event ticket booking system built for the Incubyte TDD kata.

- **Backend** — RESTful JSON API in Node.js + TypeScript (Express), backed by PostgreSQL via Prisma, secured with JWT.
- **Frontend** — React + TypeScript single-page app styled with Tailwind CSS, built with Vite.
- **Local dev** — Docker Compose supplies PostgreSQL (one database for development, one for tests).

The driving constraint is **test-driven development**: every business rule arrives as a failing test first. The architecture exists to make that cheap — business logic sits in plain, injectable service classes that know nothing about Express or HTTP.

---

## 2. Stack & rationale

| Layer | Choice | Why |
| --- | --- | --- |
| Language | TypeScript (strict) | One language across API and UI; the type system documents the domain. |
| API framework | Express 5 | Minimal and unopinionated, so the layering below is clearly *ours* rather than the framework's. |
| Database | PostgreSQL 16 | Real server database (the kata forbids in-memory). Gives us `SELECT … FOR UPDATE` row locks, which the seat-booking rule genuinely needs. |
| ORM | Prisma 7 | Type-safe client generated from one schema file, first-class migrations, readable transactions. Pinned to 7.10.1 — npm's `latest` tag currently points at an 8.0.0 release candidate. |
| Validation | Zod | Schemas live at the HTTP boundary and infer TypeScript types, so there is one source of truth per request shape. |
| Auth | `jsonwebtoken` + `bcrypt` | Stateless JWT access tokens; bcrypt for password hashing. |
| Backend tests | Vitest + Supertest | Vitest is fast and ESM-native; Supertest drives the real Express app for integration tests. |
| Frontend | Vite + React 19 + React Router | Fast dev server, standard SPA routing. |
| Styling | Tailwind CSS | Required by the kata; keeps styling colocated with markup. |
| Local infra | Docker Compose | `docker compose up` is the whole setup step in the README. |

### Deliberately *not* used

- **No Redux / global state library.** Auth is a React context; server data is fetched per-route by small hooks. The app is too small to earn the indirection.
- **No repository interfaces over Prisma.** Prisma's client *is* the data-access layer. Services depend on it through constructor injection, so tests can substitute a fake without an extra abstraction layer that only ever has one implementation.
- **No deployment target (for now).** Scoped out; revisit as optional brownie points once the core is green.

---

## 3. Repository layout

```
.
├── docker-compose.yml          # postgres (dev + test databases)
├── README.md                   # setup, screenshots, test report, "My AI Usage"
├── plan.md                     # phased build order
├── progress.md                 # running log of meaningful changes
├── architecture.md             # this file
├── prompts/                    # unedited AI chat history (kata deliverable)
├── backend/
│   ├── prisma/
│   │   ├── schema.prisma
│   │   ├── migrations/
│   │   └── seed.ts             # admin user + demo events
│   ├── src/
│   │   ├── app.ts              # express app factory (no listen)
│   │   ├── server.ts           # entrypoint: app.listen
│   │   ├── config/             # env parsing (zod), constants
│   │   ├── routes/             # path → middleware → controller wiring
│   │   ├── controllers/        # HTTP in/out only
│   │   ├── services/           # business rules (framework-free)
│   │   ├── middleware/         # auth, role guard, validate, error handler
│   │   ├── schemas/            # zod request/response schemas
│   │   ├── errors/             # AppError hierarchy
│   │   └── lib/                # prisma client, jwt, password hashing
│   └── tests/
│       ├── integration/        # supertest against a real test database
│       ├── unit/               # services with fakes
│       └── helpers/            # db reset, factories, auth helpers
└── frontend/
    └── src/
        ├── api/                # typed fetch client, one module per resource
        ├── auth/               # AuthContext, useAuth, ProtectedRoute
        ├── components/         # reusable UI (Button, Modal, EventCard, …)
        ├── pages/              # route-level screens
        ├── hooks/              # data-fetching hooks per resource
        └── types/              # shared API types
```

---

## 4. Backend layering

```
HTTP request
   ↓
Route            path, middleware order
   ↓
Middleware       authenticate → requireAdmin → validate(zodSchema)
   ↓
Controller       unwraps req, calls one service method, shapes the response
   ↓
Service          business rules, transactions — throws AppError subclasses
   ↓
Prisma client    SQL
   ↓
PostgreSQL
```

**The rule that keeps this honest:** services never import `express` and never see `req`/`res`. They take plain arguments and return plain objects or throw. That is what makes the business rules unit-testable without HTTP, and it is the main SOLID story in this codebase (single responsibility per layer; controllers depend on service abstractions via constructor injection).

### Error model

A small `AppError` hierarchy (`ValidationError` 400, `UnauthorizedError` 401, `ForbiddenError` 403, `NotFoundError` 404, `ConflictError` 409) carries an HTTP status and a stable machine-readable `code`. One terminal error middleware converts anything thrown into:

```json
{ "error": { "code": "EVENT_CODE_TAKEN", "message": "An event with code CONF-2026 already exists." } }
```

Validation failures add a `details` array naming every offending field, so a form can show all of its messages in one round trip instead of one per submission:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Some of the information you provided is not valid.",
    "details": [{ "field": "email", "message": "Enter a valid email address." }]
  }
}
```

Unrecognised errors become a 500 with a generic message; the real error is logged, never returned. The frontend reads `error.code` for behaviour and `error.message` for display.

---

## 5. Data model

```prisma
enum Role          { USER, ADMIN }
enum Category      { CONCERT, CONFERENCE, SPORTS, THEATRE }
enum BookingStatus { CONFIRMED, CANCELLED }

model User {
  id           String    @id @default(uuid())
  email        String    @unique
  passwordHash String
  name         String
  role         Role      @default(USER)
  createdAt    DateTime  @default(now())
  bookings     Booking[]
}

model Event {
  id             String    @id @default(uuid())
  code           String    @unique        // business key, e.g. "CONF-2026"
  name           String
  venue          String
  category       Category
  startsAt       DateTime                 // date AND time
  ticketPrice    Decimal   @db.Decimal(10, 2)
  totalSeats     Int
  seatsAvailable Int
  createdAt      DateTime  @default(now())
  updatedAt      DateTime  @updatedAt
  bookings       Booking[]

  @@index([startsAt])
  @@index([category])
}

model Booking {
  id          String        @id @default(uuid())
  userId      String
  eventId     String
  tickets     Int
  totalPrice  Decimal       @db.Decimal(10, 2)  // price at time of booking × tickets
  status      BookingStatus @default(CONFIRMED)
  bookedAt    DateTime      @default(now())
  cancelledAt DateTime?

  user  User  @relation(fields: [userId],  references: [id])
  event Event @relation(fields: [eventId], references: [id])

  @@index([userId, status])
}
```

**Notes on the shape**

- `code` carries a unique constraint in the database, so the "no duplicate event code" rule is enforced by Postgres, not just by application code. The service still checks first to return a friendly 409 rather than leaking a constraint violation — the constraint is the backstop against races.
- Money is `Decimal(10,2)`, never a float. Prisma hands back `Decimal` objects, so `totalPrice` is computed with exact decimal arithmetic and serialised to a fixed-2 string at the HTTP boundary.
- `totalPrice` is **denormalised on purpose**: the kata requires the price *at the time of booking*, so later edits to `Event.ticketPrice` must not rewrite history.
- `totalSeats` is carried alongside `seatsAvailable` so the UI can show "12 of 200 left". Adding seats raises both.
- Cancelling is a status change plus `cancelledAt`, never a delete — bookings are an audit trail.

---

## 6. Authentication & authorisation

- **Register** hashes the password with bcrypt (cost 10) and always creates a `USER`. There is no public path to `ADMIN`.
- **Admins** are created by the seed script. The README publishes the seeded admin credentials so a reviewer can exercise the admin UI.
- **Login** returns a JWT signed with `JWT_SECRET`, carrying `{ sub: userId, role }` and expiring in 7 days.
- `authenticate` middleware parses `Authorization: Bearer <token>`, verifies it, **loads the user from the database**, and attaches `req.user`. `requireAdmin` runs after it and returns 403 for non-admins.
- **The role comes from the database, not the token.** One primary-key lookup per request buys correctness: a deleted account loses access immediately and a changed role takes effect at once, instead of lingering until the token expires. A stale `role` claim is ignored.
- `req.user` is typed as `PublicUser`, never the database row, so a handler that echoes it cannot leak a password hash.
- Password hashes never leave the service layer; every user-shaped response goes through an explicit mapper (an allow-list, so new columns stay private by default).
- Login answers a wrong password and an unknown email with byte-identical responses, so the endpoint cannot be used to discover which addresses have accounts.
- The frontend stores the token in `localStorage` and attaches it in the API client. (Trade-off acknowledged: `httpOnly` cookies resist XSS better, but need CSRF handling and a same-site deployment story. Documented rather than silently chosen.)

---

## 7. The booking transaction — the interesting part

Naïve "read seats, check, then write" oversells under concurrency. Booking therefore runs inside a single Prisma transaction that locks the event row:

```ts
await prisma.$transaction(async (tx) => {
  const [event] = await tx.$queryRaw`
    SELECT * FROM "Event" WHERE id = ${eventId} FOR UPDATE
  `;                                   // ← concurrent bookings queue here
  assertEventExists(event);
  assertEventNotStarted(event);        // startsAt must be in the future
  assertEnoughSeats(event, tickets);   // 1 ≤ tickets ≤ seatsAvailable

  await tx.event.update({ where: { id: eventId }, data: { seatsAvailable: { decrement: tickets } } });
  return tx.booking.create({ data: { userId, eventId, tickets, totalPrice: price.mul(tickets) } });
});
```

Cancellation is the mirror image: lock, verify ownership and `CONFIRMED` status and that the event has not started, then increment seats and flip the status — atomically.

Every validation failure throws **before** any write, so a rejected request provably leaves `seatsAvailable` untouched. There is an integration test that fires N concurrent bookings at an event with fewer than N seats and asserts the oversell never happens.

---

## 8. Testing strategy

| Level | Tool | Covers |
| --- | --- | --- |
| Unit | Vitest | Service business rules against fakes — validation, price maths, state transitions. Fast, no database. |
| Integration | Vitest + Supertest | Real Express app against a real Postgres test database. Status codes, auth guards, error payloads, transactional behaviour. |

- Tests run against `ticketing_test`, migrated once before the suite by Vitest's global setup.
- Each test file truncates all tables in a `beforeEach` helper — explicit state beats shared fixtures.
- **Test files run sequentially** (`fileParallelism: false`). Vitest parallelises files across workers by default, but they share one database, so one file's `resetDb()` can truncate tables mid-test in another. A schema per worker would restore parallelism; it is not worth the machinery for a suite that finishes in two seconds.
- Factory helpers (`createUser`, `createAdmin`, `createEvent`, `authHeaderFor`) keep tests about the rule under test rather than about setup.
- Coverage is reported with `vitest --coverage` (v8) and pasted into the README as the required test report.

The target is meaningful coverage of every business rule in the kata, not a coverage percentage for its own sake.

---

## 9. API surface

| Method | Path | Auth | Notes |
| --- | --- | --- | --- |
| POST | `/api/auth/register` | — | Creates a `USER`, returns token + user. |
| POST | `/api/auth/login` | — | Returns token + user. |
| GET | `/api/events` | token | Upcoming events only (`startsAt > now`), soonest first. |
| GET | `/api/events/search` | token | Filters: `name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice` — combinable. |
| POST | `/api/events` | admin | 409 on duplicate `code`. |
| PUT | `/api/events/:id` | admin | 409 on duplicate `code`. |
| DELETE | `/api/events/:id` | admin | |
| POST | `/api/events/:id/book` | token | `{ "tickets": 2 }` |
| POST | `/api/events/:id/add-seats` | admin | `{ "seats": 50 }` |
| GET | `/api/bookings/me` | token | Caller's bookings, newest first, event embedded. |
| POST | `/api/bookings/:id/cancel` | token | Owner only, before `startsAt`, not already cancelled. |

Route ordering note: `/api/events/search` is registered **before** `/api/events/:id` so the literal path is not swallowed by the parameter.

---

## 10. Frontend architecture

```
main.tsx → AuthProvider → RouterProvider
                              ├── /login, /register        public
                              ├── /                        events dashboard   (protected)
                              ├── /bookings                my bookings        (protected)
                              └── /admin/events            event management   (admin only)
```

- **`api/client.ts`** — one `request()` wrapper owning the base URL, the `Authorization` header, JSON parsing, and translation of the API's error envelope into a thrown `ApiError`. Every resource module (`events.ts`, `bookings.ts`, `auth.ts`) goes through it, so no component ever calls `fetch`.
- **`auth/AuthContext`** — holds token and user, rehydrates from `localStorage` on boot, exposes `login`, `register`, `logout`, `isAdmin`. A 401 from any request clears it and bounces to `/login`.
- **Data fetching** — a small `useAsync` hook gives every screen the same `{ data, loading, error, reload }` shape, so loading skeletons and error states are consistent rather than ad hoc.
- **Components** stay presentational and take props; pages own the data and the mutations.
- **Booking UX** — the Book button is disabled when `seatsAvailable === 0` or `startsAt` is past, with the reason shown on the card. The ticket picker clamps to `seatsAvailable`. The server is still the authority: it re-validates everything and the UI surfaces its error.
- **Design** — Tailwind with a small token layer (colour, spacing, radius) defined once in `index.css`; dark-mode-aware; mobile-first, with a responsive card grid.

---

## 11. Configuration

| Variable | Where | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | backend | Postgres connection string. |
| `JWT_SECRET` | backend | Token signing key. |
| `JWT_EXPIRES_IN` | backend | Default `7d`. |
| `PORT` | backend | Default `4000`. |
| `CORS_ORIGIN` | backend | Allowed origin, default `http://localhost:5173`. |
| `VITE_API_URL` | frontend | Default `http://localhost:4000`. |

Env vars are parsed once through a Zod schema (`src/config/env.ts`) at boot, so a missing or malformed variable fails fast with a clear message instead of surfacing as a confusing runtime error. `parseEnv()` is pure and unit-tested; `loadEnv()` memoises the result for application use.

Three files, each with one job:

- **`.env.example`** — committed template. Copy to `.env`.
- **`.env`** — local development, git-ignored.
- **`.env.test`** — committed, read only by the test suite. It points at `ticketing_test` and holds local credentials only, so `npm test` works on a fresh clone. Vitest loads it in `vitest.config.ts` and forwards it to the workers, so the suite always talks to the test database whatever `.env` says.

### Prisma 7 specifics

Prisma 7 removed the connection URL from `schema.prisma`. Two consequences:

- The CLI reads it from **`prisma.config.ts`** (which also declares the seed command).
- The runtime client reaches Postgres through a **driver adapter** — `@prisma/adapter-pg` over `pg` — constructed in `src/lib/prisma.ts` from the validated `DATABASE_URL`.
