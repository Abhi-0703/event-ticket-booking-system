# Event Ticket Booking System

A full-stack event ticket booking system built test-first: a REST API for browsing events,
booking seats and cancelling bookings, with a React single-page app on top.

Built for the Incubyte TDD kata.

> **Status: in progress.** Phase 11 of 13 complete — **every feature the kata asks for is built**:
> 221 backend tests at 99% statement coverage, the full customer journey, and the admin UI. What
> remains is polish, screenshots and the submission checklist.
> See [plan.md](plan.md) for the build order and [progress.md](progress.md) for the running log.

---

## Tech stack

| | |
| --- | --- |
| **Backend** | Node.js · TypeScript · Express 5 · Prisma |
| **Database** | PostgreSQL 16+ |
| **Frontend** | React · TypeScript · Vite · Tailwind CSS |
| **Testing** | Vitest · Supertest |

The design decisions and their reasoning live in [architecture.md](architecture.md).

---

## Getting started

### Prerequisites

- Node.js 20 or newer
- PostgreSQL 16 or newer — natively installed, or via the bundled Docker Compose file

### 1. Start PostgreSQL

**Option A — Docker (nothing else to install):**

```bash
docker compose up -d
```

**Option B — native Postgres (macOS / Homebrew):**

```bash
brew install postgresql@17
brew services start postgresql@17
createuser -s ticketing 2>/dev/null; createdb -O ticketing ticketing_dev; createdb -O ticketing ticketing_test
```

Either way you end up with a `ticketing_dev` database for the app and a separate
`ticketing_test` database for the suite.

### 2. Run the backend

```bash
cd backend
cp .env.example .env
npm install
npm run db:migrate   # apply the schema
npm run db:seed      # demo users and events
npm run dev
```

The API listens on <http://localhost:4000>. Check it:

```bash
curl http://localhost:4000/api/health
```

### Demo accounts

`npm run db:seed` creates two accounts, both with the password `Password123!`:

| Email | Role | |
| --- | --- | --- |
| `admin@ticketing.test` | Admin | Can create, edit and delete events, and add seats. |
| `user@ticketing.test` | User | Has one live booking and one cancelled one. |

The seed also creates eight events chosen to cover the awkward cases — one sold out, one
that has already finished, one free, and one down to its last four seats.

> Seeding **clears the database first**, and refuses to run when `NODE_ENV=production`.

### Database commands

| Command | |
| --- | --- |
| `npm run db:migrate` | Apply migrations (creates a new one if the schema changed). |
| `npm run db:seed` | Reset to the demo data above. |
| `npm run db:reset` | Drop, re-migrate and re-seed. |
| `npm run db:studio` | Browse the data in Prisma Studio. |

### 3. Run the frontend

In a second terminal, with the API already running:

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173> and sign in with one of the demo accounts above.

> The dev server pins port 5173, because that is the origin the backend allows through CORS.
> If you need a different one, set `CORS_ORIGIN` in `backend/.env` and `VITE_API_URL` in
> `frontend/.env` to match.

---

## Testing

```bash
cd backend
npm test              # run the suite once
npm run test:watch    # re-run on change
npm run test:coverage # with a coverage report
```

The suite runs against the separate `ticketing_test` database, configured in the committed
`.env.test`. Migrations are applied automatically before the first test, and every table is
truncated between tests, so no test inherits another's data.

---

## API

_Documented endpoint by endpoint as each phase lands. The full planned surface is in
[architecture.md](architecture.md#9-api-surface)._

| Method | Path | Auth | Description |
| --- | --- | --- | --- |
| `GET` | `/api/health` | — | Liveness probe. |
| `POST` | `/api/auth/register` | — | Creates an account, returns `{ token, user }`. |
| `POST` | `/api/auth/login` | — | Returns `{ token, user }`. |
| `GET` | `/api/events` | user | Upcoming events, soonest first. |
| `GET` | `/api/events/search` | user | Filters: `name`, `venue`, `category`, `from`, `to`, `minPrice`, `maxPrice`, `includePast` — combinable; blanks ignored. |
| `POST` | `/api/events` | admin | Creates an event. 409 on a duplicate code. |
| `PUT` | `/api/events/:id` | admin | Partial update. Seat counts are not editable here. |
| `DELETE` | `/api/events/:id` | admin | 409 if the event has confirmed bookings. |
| `POST` | `/api/events/:id/book` | user | `{ "tickets": 2 }`. Transactional; cannot oversell. |
| `POST` | `/api/events/:id/add-seats` | admin | `{ "seats": 50 }`. Raises capacity and availability. |
| `GET` | `/api/bookings/me` | user | The caller's bookings, newest first, event embedded. |
| `POST` | `/api/bookings/:id/cancel` | user | Owner only, before the event starts. 409 if already cancelled. |

Protected endpoints expect `Authorization: Bearer <token>`.

Every failure uses one envelope, so a client can branch on `error.code` and display
`error.message`:

```json
{ "error": { "code": "EMAIL_TAKEN", "message": "An account with this email already exists." } }
```

Validation failures add a `details` array naming each offending field, for inline form errors.

---

## Screenshots

_Added in Phase 12._

---

## Test Report

`npm run test:coverage`, backend complete:

```
 ✓ tests/unit/config/env.test.ts               (10 tests)
 ✓ tests/unit/lib/password.test.ts              (6 tests)
 ✓ tests/unit/lib/jwt.test.ts                   (6 tests)
 ✓ tests/unit/lib/prisma-errors.test.ts         (6 tests)
 ✓ tests/unit/services/race-conditions.test.ts  (4 tests)
 ✓ tests/integration/health.test.ts             (2 tests)
 ✓ tests/integration/db-harness.test.ts        (10 tests)
 ✓ tests/integration/auth.test.ts              (21 tests)
 ✓ tests/integration/auth-middleware.test.ts   (16 tests)
 ✓ tests/integration/events.test.ts            (41 tests)
 ✓ tests/integration/events-search.test.ts     (25 tests)
 ✓ tests/integration/bookings.test.ts          (34 tests)
 ✓ tests/integration/my-bookings.test.ts       (21 tests)
 ✓ tests/integration/error-handling.test.ts    (15 tests)

 Test Files  14 passed (14)
      Tests  217 passed (217)

-------------------|---------|----------|---------|---------|
File               | % Stmts | % Branch | % Funcs | % Lines |
-------------------|---------|----------|---------|---------|
All files          |   99.36 |    95.83 |     100 |   99.36 |
-------------------|---------|----------|---------|---------|
```

Coverage is a by-product here, not the target. What the suite is actually built around:

- **Every business rule in the kata has a test**, named after the rule in English.
- **Rejected requests assert that nothing changed** — the seat count and the booking table — not
  merely that the status was 400.
- **The concurrency guarantees were verified by breaking them.** Each lock was removed and the
  relevant test watched to fail before being restored; one test that passed anyway was strengthened
  until it failed reliably. For a concurrency test, passing is not evidence.

---

## My AI Usage

_This section is a required deliverable and is written up in full in Phase 12. The complete,
unedited chat history for every session lives in [`prompts/`](prompts/)._

**Tools used so far**

- **Claude (Claude Code)** — planning the architecture and phased build order, scaffolding the
  project, and pairing on the test-first loop.

**How it is being used**

Each phase starts with me deciding the business rule and the test that proves it; the AI drafts
boilerplate and implementation against that test, and I review and adjust. Every AI-assisted commit
carries a `Co-authored-by:` trailer.

**Reflection**

_Written at the end of the project, once there is something honest to say about it._
