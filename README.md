# Event Ticket Booking System

A full-stack event ticket booking system built test-first: a REST API for browsing events,
booking seats and cancelling bookings, with a React single-page app on top.

Built for the Incubyte TDD kata.

![The events dashboard](docs/screenshots/02-dashboard.jpg)

---

## Contents

- [What it does](#what-it-does)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Testing](#testing)
- [API](#api)
- [Architecture](#architecture)
- [Screenshots](#screenshots)
- [Test report](#test-report)
- [My AI Usage](#my-ai-usage)

---

## What it does

**For everyone**

- Register and sign in; sessions are JWT-based and survive a refresh.
- Browse upcoming events, or search by name, venue, category, date range and price — in any
  combination. A filtered view's URL can be shared and reopened.
- Book tickets through a picker that shows the running total and refuses more seats than
  remain.
- Review every booking, live and cancelled, and cancel the ones that can still be cancelled.

**For administrators**

- Manage the whole catalogue, finished events included.
- Create and edit events, add seats, and delete events that nobody has booked.

**The business rules, all enforced on the server**

| Rule | How it is kept |
| --- | --- |
| Event codes are unique | Unique index in Postgres, plus a service check for a friendly 409 |
| Tickets must be a whole number ≥ 1, no more than the seats available | Validated before any write, so a rejected request provably leaves the seat count untouched |
| An event that has started cannot be booked | Checked inside the booking transaction |
| A booking records who, what, how many, the price **at the time of booking**, when, and its status | `totalPrice` is denormalised so later repricing cannot rewrite history |
| Only the person who booked may cancel, only before the event starts, and only once | Ownership checked against the caller — not a role, so administrators cannot cancel for others |
| Cancelling returns the tickets | Done atomically with the status change |

Concurrency is taken seriously: booking and cancelling both run in a transaction holding
`SELECT … FOR UPDATE` on the event row, so simultaneous requests queue rather than both
reading the same seat count. There are tests for it, and they were checked by **removing the
lock and watching them fail**.

---

## Tech stack

| | |
| --- | --- |
| **Backend** | Node.js · TypeScript · Express 5 · Prisma 7 |
| **Database** | PostgreSQL 16+ |
| **Frontend** | React 19 · TypeScript · Vite · Tailwind CSS 4 · Space Grotesk / JetBrains Mono |
| **Testing** | Vitest · Supertest |

The reasoning behind each choice is in [architecture.md](architecture.md).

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
npx prisma generate  # build the database client (needs .env)
npm run db:migrate   # apply the schema
npm run db:seed      # demo users and events
npm run dev
```

The API listens on <http://localhost:4000>. Check it:

```bash
curl http://localhost:4000/api/health
```

### 3. Run the frontend

In a second terminal, with the API already running:

```bash
cd frontend
npm install
npm run dev
```

Open <http://localhost:5173> and sign in with one of the demo accounts below.

> The dev server pins port 5173, because that is the origin the backend allows through CORS.
> If you need a different one, set `CORS_ORIGIN` in `backend/.env` and `VITE_API_URL` in
> `frontend/.env` to match.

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

---

## Testing

On a fresh clone, finish the backend setup above first: the tests need the generated
Prisma client.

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

Protected endpoints expect `Authorization: Bearer <token>`.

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

Every failure uses one envelope, so a client can branch on `error.code` and display
`error.message`:

```json
{ "error": { "code": "EMAIL_TAKEN", "message": "An account with this email already exists." } }
```

Validation failures add a `details` array naming each offending field, so a form can show
its messages inline rather than in a banner.

---

## Architecture

```
route → validate(schema) → controller → service → prisma → postgres
```

The rule that keeps this honest: **services never import Express and never see `req`/`res`.**
They take plain arguments and return plain objects or throw an `AppError` that carries its
own HTTP status. That is what makes the business rules testable without HTTP, and it keeps
the error middleware as the single place that knows about HTTP responses.

Full detail — data model, the booking transaction, the auth design, the testing
strategy — is in [architecture.md](architecture.md).

The build itself is recorded in [plan.md](plan.md) (thirteen phases, each ending green) and
[progress.md](progress.md) (what was decided, what went wrong, and what was learned).

---

## Screenshots

| | |
| --- | --- |
| **Sign in** | **Events dashboard** |
| ![Sign in](docs/screenshots/01-login.jpg) | ![Events dashboard](docs/screenshots/02-dashboard.jpg) |
| **Search and filters** | **Booking a ticket** |
| ![Search and filters](docs/screenshots/03-search-filters.jpg) | ![Booking dialog](docs/screenshots/04-booking-modal.jpg) |
| **My bookings** | **Admin: manage events** |
| ![My bookings](docs/screenshots/05-my-bookings.jpg) | ![Manage events](docs/screenshots/06-admin-events.jpg) |

| | |
| --- | --- |
| **Dark mode** | **Mobile** |
| ![Dark mode](docs/screenshots/08-dark-mode.jpg) | <img src="docs/screenshots/07-mobile.jpg" alt="The dashboard at mobile width" width="260"> |

Dark mode follows the system preference. Both themes come from one set of semantic
tokens — `surface`, `ink`, `line`, `accent` — swapped wholesale in a media query, so
components name the *role* rather than restating the palette twice.

---

## Test report

`npm run test:coverage`, on the finished backend:

```
 ✓ tests/integration/auth.test.ts             (21 tests)
 ✓ tests/integration/events.test.ts           (41 tests)
 ✓ tests/integration/bookings.test.ts         (34 tests)
 ✓ tests/unit/lib/password.test.ts             (6 tests)
 ✓ tests/integration/my-bookings.test.ts      (21 tests)
 ✓ tests/integration/events-search.test.ts    (29 tests)
 ✓ tests/integration/error-handling.test.ts   (15 tests)
 ✓ tests/integration/auth-middleware.test.ts  (16 tests)
 ✓ tests/integration/db-harness.test.ts       (10 tests)
 ✓ tests/unit/services/race-conditions.test.ts (4 tests)
 ✓ tests/integration/health.test.ts            (2 tests)
 ✓ tests/unit/lib/jwt.test.ts                  (6 tests)
 ✓ tests/unit/config/env.test.ts              (10 tests)
 ✓ tests/unit/lib/prisma-errors.test.ts        (6 tests)

 Test Files  14 passed (14)
      Tests  221 passed (221)

-------------------|---------|----------|---------|---------|
File               | % Stmts | % Branch | % Funcs | % Lines |
-------------------|---------|----------|---------|---------|
All files          |   99.36 |     95.9 |     100 |   99.36 |
-------------------|---------|----------|---------|---------|
```

Coverage is a by-product here, not the target. What the suite is actually built around:

- **Every business rule in the kata has a test**, named after the rule in English.
- **Rejected requests assert that nothing changed** — the seat count and the booking
  table — not merely that the status was 400. A rule that returns 400 but still moves the
  counter would sail through a status-only test.
- **The concurrency guarantees were verified by breaking them.** Each lock was removed and
  the relevant test watched to fail before being restored. One test passed anyway, which
  meant it was not testing what it claimed; it was strengthened until it failed reliably.
  For a concurrency test, passing is not evidence.

---

## My AI Usage

### Which tools

**Claude Code** (Anthropic) in the Claude desktop app, running **Claude Opus 5** for most of
the work and **Claude Sonnet 5.5** for the opening and closing turns. No other AI tools were used.

The complete, unedited chat history is in [`prompts/`](prompts/) — see
[prompts/README.md](prompts/README.md) for the format and the two redactions applied.

### How I used it

I worked in a planning-first loop rather than asking for features one at a time.

1. **Planning.** I had Claude read the brief and asked it to interrogate me on the choices
   that mattered — stack, database, repo layout, scope — before writing anything. That
   produced [plan.md](plan.md), [architecture.md](architecture.md) and
   [progress.md](progress.md), which then governed the rest of the build.
2. **Phase by phase, test-first.** Each of the thirteen phases started with me approving the
   phase, then Claude writing the failing tests, confirming they failed for the right reason,
   implementing, and committing the red and green steps separately. The commit history shows
   this directly.
3. **Review at the decision points.** I pushed back where the design mattered: whether to
   refuse deleting an event with bookings, whether seat counts belong in the update endpoint,
   how the booking lock should work. Claude's reasoning on those is in the commit messages
   and in progress.md, which is where I would want a reviewer to look.
4. **Verification in a real browser.** Every frontend phase ended with the app driven
   end-to-end — registering, searching, booking, cancelling — rather than being declared done
   because it compiled.

Every AI-assisted commit carries a `Co-authored-by:` trailer, as the brief requires.

### Reflection

The honest summary is that **AI moved the bottleneck from typing to judgement**, and the
judgement calls are where the project was actually won or lost.

What it was unambiguously good at: boilerplate, Prisma schema syntax, Tailwind class soup,
and the dozens of small decisions that are tedious rather than interesting. It also caught
things I would have missed — a `Boolean("false")` coercion trap, an `erasableSyntaxOnly`
incompatibility, a `.env.example` documenting a variable nothing read.

What needed me: deciding that *a passing concurrency test is not evidence*. The suite was
green, and twice that green was false. Removing the lock and watching the tests fail turned
up a real double-refund bug that a passing test had been hiding. No amount of generated code
would have found that; it came from asking "how would I know if this were wrong?"

Two habits made the difference, and I would keep both:

- **Break the guard to test the test.** Applied to every concurrency guarantee here. One of
  the two tests was too weak and had to be rewritten.
- **Measure rather than eyeball.** A mobile screenshot looked slightly off; comparing
  `scrollWidth` to `clientWidth` found 17px of header overflow and 49px in the admin row
  actions. The first attempted fix made it worse, which only the measurement revealed.

The failure mode to watch for is plausibility. AI-written code reads well, so it invites
less scrutiny than code you struggled over — which is exactly backwards. Keeping a written
plan and a progress log was what kept me reviewing intent rather than just reading diffs.
