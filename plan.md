# Build Plan — Event Ticket Booking System

Thirteen phases, executed in order. Each phase is independently shippable: it ends with a green test
suite and at least one commit. Do not start a phase before the previous one's exit criteria are met.

**Stack:** Express + TypeScript · PostgreSQL + Prisma · React + Vite + Tailwind · Docker Compose
(see [architecture.md](architecture.md) for the reasoning)

---

## Working rules (apply to every phase)

1. **Red → Green → Refactor, visibly.** Write the failing test, commit it (`test: …`), make it pass,
   commit (`feat: …`), then refactor and commit (`refactor: …`) when there is something to clean.
   The commit history *is* a graded deliverable — it has to read like the journey.
2. **One business rule per test.** The test name states the rule in English.
3. **AI co-authorship on every AI-assisted commit.** Two blank lines, then the `Co-authored-by:` trailer.
4. **Log meaningful changes in [progress.md](progress.md)** at the end of each phase — decisions and
   surprises, not a diff summary.
5. **Never commit secrets.** `.env` is ignored; `.env.example` is committed.

---

## Phase 0 — Repository & tooling foundation ✅

**Goal:** an empty-but-real project where a test can fail for the right reason.

- [x] `git init`; first commit dated today or later (the kata requires a fresh repo)
- [x] `.gitignore` (node_modules, dist, .env, coverage, .DS_Store)
- [x] Monorepo folders: `backend/`, `frontend/`, `prompts/`
- [x] `backend/`: `package.json`, strict `tsconfig.json`, ESLint + Prettier, Vitest, Supertest
- [x] `docker-compose.yml` → PostgreSQL 16, exposing `ticketing_dev` and `ticketing_test`
- [x] `backend/.env.example` and local `.env`
- [x] **RED** `GET /api/health` returns `200 { status: "ok" }` → **GREEN** minimal `app.ts` + `server.ts`
- [x] Skeleton `README.md` (title, one-paragraph description, placeholder sections)

**Exit:** ✅ Postgres running with both databases; `npm test` passes; typecheck and lint clean.

> **Deviation:** Docker is not installed on the dev machine, so Postgres 17 runs natively via
> Homebrew. `docker-compose.yml` is still committed and is the documented path for reviewers —
> both give the same role, password and database names, so `.env.example` works either way.

---

## Phase 1 — Domain data model ✅

**Goal:** the schema and a test harness that resets state cleanly.

- [x] Prisma init, `DATABASE_URL` wired to the local database
- [x] `schema.prisma`: `User`, `Event`, `Booking` + `Role`, `Category`, `BookingStatus` enums
- [x] First migration (`init`)
- [x] Zod-validated env config module (fails fast on a missing variable)
- [x] Test helpers: `resetDb()` (truncate all tables), separate test-database URL, global setup that migrates once
- [x] Factory helpers: `createUser`, `createAdmin`, `createEvent`

**Exit:** ✅ migrations apply to both databases; isolation proven by a test that writes a row and a
following test that finds the table empty. 22 tests passing.

> **Note:** Prisma 7 moved the connection URL out of `schema.prisma` into `prisma.config.ts`, and the
> runtime client now needs the `@prisma/adapter-pg` driver adapter. Both are in place.

---

## Phase 2 — Authentication ✅

**Goal:** register, log in, and protect a route.

- [x] **RED/GREEN** `POST /api/auth/register` — creates a user, hashes the password, returns token + user
- [x] Rejects duplicate email (409), weak/short password (400), malformed email (400)
- [x] Never returns `passwordHash` (explicit test)
- [x] **RED/GREEN** `POST /api/auth/login` — valid credentials return a token; wrong password and unknown email both return 401 with the *same* message (no user enumeration)
- [x] `authenticate` middleware: missing / malformed / expired / tampered token → 401
- [x] `requireAdmin` middleware: authenticated non-admin → 403
- [x] Registration always creates `USER` — no public route to `ADMIN` (explicit test)
- [x] **REFACTOR** extract `lib/password.ts`, `lib/jwt.ts`, `AppError` hierarchy + error middleware

**Exit:** ✅ guards verified against a throwaway app: a valid token gets through, everything else is
rejected with the right status. 70 tests passing.

> **Beyond the brief:** emails are normalised to lower case, so capitalisation cannot create a second
> account; the role is read from the database rather than the token, so a demotion takes effect
> immediately; and validation errors name every offending field for inline form display.

---

## Phase 3 — Events CRUD (admin) ✅

**Goal:** admins manage the catalogue; everyone can list it.

- [x] **RED/GREEN** `POST /api/events` — admin creates an event; returns 201 with the full record
- [x] Non-admin → 403; anonymous → 401
- [x] **Unique event code**: duplicate `code` → 409 `EVENT_CODE_TAKEN`, nothing written
- [x] Field validation: required fields, known category, `ticketPrice >= 0`, `totalSeats >= 1`
- [x] **RED/GREEN** `GET /api/events` — upcoming only (`startsAt > now`), soonest first; past events excluded (explicit test)
- [x] **RED/GREEN** `PUT /api/events/:id` — admin updates; unknown id → 404; changing `code` to one that exists → 409; keeping its *own* code → allowed (explicit test)
- [x] **RED/GREEN** `DELETE /api/events/:id` — admin deletes; unknown id → 404
- [x] **REFACTOR** `EventService` free of Express; controllers reduced to mapping

**Exit:** ✅ full lifecycle covered, every admin guard asserted three ways (admin succeeds, user 403,
anonymous 401) with the data checked as unchanged. 111 tests passing.

> **Two judgement calls, both tested:** seat counts cannot be changed through `PUT` — they move only
> through booking, cancellation and add-seats, which keep `seatsAvailable` consistent; and an event
> with confirmed bookings cannot be deleted, since the cascade would destroy customers' records.

---

## Phase 4 — Event search ✅

**Goal:** one endpoint, combinable filters.

- [x] **RED/GREEN** `GET /api/events/search?name=` — case-insensitive partial match
- [x] `venue=` partial match · `category=` exact (invalid value → 400)
- [x] `from=` / `to=` date range (inclusive bounds; `from` after `to` → 400)
- [x] `minPrice=` / `maxPrice=` price range (boundaries inclusive)
- [x] Filters combine (explicit multi-filter test); no filters → same as `GET /api/events`
- [x] No matches → `200 []`, not 404
- [x] Route registered **before** `/api/events/:id`
- [x] **REFACTOR** filters built by a single composable `buildUpcomingEventFilter()`

**Exit:** ✅ every filter, a five-filter combination, and the blank-parameter and past-event edges are
tested. 136 tests passing.

> **Note:** blank parameters (`?name=`) are ignored, so the search form can submit every field.
> `startsAt > now` always applies, so a date range narrows the upcoming events rather than opening up
> the past — Phase 11's admin table will need its own way to see finished events.

---

## Phase 5 — Booking & seats ✅

**Goal:** the heart of the kata. Correct under concurrency.

- [x] **RED/GREEN** `POST /api/events/:id/book` with `{ tickets: 2 }` — creates a `CONFIRMED` booking and decrements `seatsAvailable` by 2
- [x] Booking record stores user, event, tickets, **price at time of booking × tickets**, booking timestamp, status
- [x] Later edits to `Event.ticketPrice` do not change an existing booking's `totalPrice` (explicit test)
- [x] **Ticket count rule:** `0`, negative, fractional, non-numeric, and `> seatsAvailable` all → 400 **and `seatsAvailable` is unchanged** (assert the seat count in every one of these tests)
- [x] **No past events:** booking an event whose `startsAt` has passed → 400, seats unchanged
- [x] Unknown event id → 404; anonymous → 401
- [x] **Concurrency:** N parallel bookings against fewer than N seats never oversell — `SELECT … FOR UPDATE` inside a transaction
- [x] **RED/GREEN** `POST /api/events/:id/add-seats` with `{ seats: 50 }` — admin only; raises `seatsAvailable` and `totalSeats`; non-positive or fractional → 400
- [x] **REFACTOR** `BookingService` with guard functions named after the rules

**Exit:** ✅ 170 tests passing, booking suite green over four consecutive runs.

> **The oversell test was verified to have teeth:** with the lock temporarily removed, twelve
> concurrent bookings against five seats all succeeded and thirty-six tickets sold against twenty.
> With it, exactly five succeed every time.

---

## Phase 6 — My bookings & cancellation ✅

**Goal:** close the booking lifecycle.

- [x] **RED/GREEN** `GET /api/bookings/me` — caller's bookings only, newest first, event details embedded, another user's bookings never leak (explicit test)
- [x] **RED/GREEN** `POST /api/bookings/:id/cancel` — marks `CANCELLED`, sets `cancelledAt`, returns the tickets to `seatsAvailable`
- [x] A different user cancelling → 403, nothing changes
- [x] Cancelling twice → 409, seats returned exactly once (explicit test)
- [x] Cancelling after the event has started → 400
- [x] Unknown booking id → 404
- [x] Cancellation runs in a transaction with the event row locked
- [x] **REFACTOR** share the locking helper between book and cancel

**Exit:** ✅ 191 tests passing over four consecutive full runs. **The backend's business rules are
complete** — Phase 7 is hardening and seed data.

> **A weak test was found and strengthened here.** The first version of the simultaneous-cancellation
> test passed even with the guard removed, because whether concurrent requests overlap is a matter of
> timing. It now repeats the scenario over several rounds and fails reliably when the guard is broken.

---

## Phase 7 — Backend hardening ✅

**Goal:** the API is finished and demonstrable without the UI.

- [x] Consistent error envelope across every endpoint (sweep test)
- [x] Unhandled errors → 500 with a generic message; real error logged, never returned
- [x] CORS configured for the frontend origin; `helmet`; JSON body size limit
- [x] `prisma/seed.ts`: one admin, one regular user, 8 demo events spanning categories, prices and dates (including one sold out and one in the past)
- [x] `npm run test:coverage` clean; figures noted in the README
- [x] Scripts settled: `dev`, `build`, `start`, `test`, `test:coverage`, `db:migrate`, `db:seed`, `db:reset`

**Exit:** ✅ **The backend is done.** 217 tests, 99.36% statements / 95.83% branches / 100% functions.
Verified end to end against the running server with seeded data: login, list, search, book, sold-out
refusal, admin guard, add-seats, my bookings, cancel, double-cancel refusal, seats returned.

> **Two real bugs found by the sweep test:** malformed JSON and oversized bodies both answered 500,
> blaming the server for the client's mistake. Now 400 `MALFORMED_JSON` and 413 `PAYLOAD_TOO_LARGE`.

---

## Phase 8 — Frontend foundation ✅

**Goal:** a styled shell with working auth plumbing — no features yet.

- [x] Vite + React + TypeScript scaffold in `frontend/`
- [x] Tailwind configured; design tokens (colour, spacing, radius) in `index.css`
- [x] `api/client.ts`: base URL, `Authorization` header, JSON handling, `ApiError` from the error envelope
- [x] `AuthContext`: token + user, rehydrate from `localStorage`, `login` / `register` / `logout` / `isAdmin`; a 401 clears state and redirects
- [x] React Router with `ProtectedRoute` and `AdminRoute`
- [x] App shell: responsive header with nav, user menu, logout
- [x] Base components: `Button`, `Input`, `Select`, `Modal`, `Badge`, `Spinner`, `EmptyState`, `ErrorState`
- [x] `useAsync` hook giving every screen the same `{ data, loading, error, reload }`

**Exit:** ✅ verified in a browser against the seeded API — admin sees the Manage link and Admin badge,
a regular user sees neither and is redirected away from `/admin/events`, and signed out every
protected route lands on `/login`. Checked in light and dark, at desktop and 375px.

> **Login was built here rather than in Phase 9**, because the auth plumbing cannot be verified
> without it. Phase 9 keeps register and the redirect-after-login polish.
>
> **No loading flag.** `localStorage` is synchronous, so the session is restored during the first
> render — removing the flash of a logged-out header on refresh and any chance of a guard
> redirecting before the session loaded.

---

## Phase 9 — Auth screens & events dashboard ✅

- [x] Register page: name, email, password, confirm; inline field errors; server errors surfaced
- [x] Login page; redirect to the originally requested route after success _(built in Phase 8)_
- [x] Events dashboard: responsive card grid — name, code, venue, category badge, date/time, price, seats left
- [x] Loading skeletons, empty state, error state with retry
- [x] Search & filter bar: text, category, date range, price range; debounced; clear-all; reflected in the URL query string so a filtered view is shareable and survives a refresh

**Exit:** ✅ verified in a browser — searching narrows the grid and updates the URL; a shared
three-filter link restores both the form and the results with the panel already expanded; no matches
shows an empty state with a clear-filters action. Checked at desktop and 375px, light and dark.

---

## Phase 10 — Booking & my bookings ✅

- [x] Book button on each card, opening a ticket-picker modal (1 … `seatsAvailable`) showing the running total price
- [x] Button disabled with a visible reason when sold out or already started
- [x] Optimistic-free flow: submit → success toast → seat count refreshes; server errors shown in the modal
- [x] "My Bookings" page: event details, tickets, total price, booked-at, status badge
- [x] Cancel button only on bookings that can still be cancelled (confirmed **and** event not started), with a confirmation step
- [x] After cancelling: status flips to Cancelled, toast confirms, list refreshes

**Exit:** ✅ the complete journey works end to end in a browser — registered, browsed, searched,
booked 3 tickets at ₹45.00 (total read ₹135.00, card dropped 86 → 83 seats), viewed it in My
Bookings, cancelled it, and watched the seats return to 86. Checked at 375px.

---

## Phase 11 — Admin UI ✅

- [x] `/admin/events`: table of all events (including past and sold out) with row actions
- [x] Create-event form in a modal: all fields, client validation, duplicate-code error surfaced from the API
- [x] Edit-event form prefilled from the record
- [x] Delete with a confirmation dialog naming the event
- [x] Add-seats control per row with inline validation
- [x] Admin nav entry visible only to admins; `/admin/*` rejects non-admins client-side **and** the API rejects it server-side (already tested in Phase 3)

**Exit:** ✅ verified in a browser — the finished Nutcracker appears; adding 50 seats took Hamlet from
sold out to 50/350; deleting an event with bookings was refused with the API's reason; a duplicate
code showed on the field; `test-gala` normalised to `TEST-GALA`; edit prefilled and saved; deleting a
booking-free event succeeded. 221 backend tests passing.

> **The Phase 4 gap is closed.** `includePast=true` drops the upcoming-only constraint, matched
> against the literal strings because `Boolean("false")` is `true`.

---

## Phase 12 — Polish, documentation & submission ✅

- [x] Responsive pass at 375 / 768 / 1280 px; keyboard focus states; `aria-label`s on icon buttons
- [x] Every screen has sensible loading, empty and error states
- [x] **README.md** — project explanation; prerequisites; backend setup (docker compose, env, migrate, seed, run); frontend setup; seeded admin and user credentials; API endpoint table; architecture summary linking to `architecture.md`
- [x] **Screenshots** of login, dashboard, search, booking modal, my bookings, admin UI — committed under `docs/screenshots/`
- [x] **Test report**: the `vitest --coverage` output in the README under "Test Report"
- [x] **"My AI Usage"** section: tools used, what each was used for, honest reflection on the workflow
- [x] **`prompts/`**: the session exported verbatim, with only the permitted redactions
- [x] Final history read-through: messages narrate the journey, AI-assisted commits carry the co-author trailer
- [ ] Submit: public GitHub repo, or `git bundle create <full-name>.bundle --all` then `git bundle verify`

**Exit:** every deliverable in the kata's list is present. Overflow measured at zero on every page
at 375px and 768px. **Submission is the one remaining step, and it is the author's to take.**

## Deliverables checklist (from the kata PDF)

Verified against the repository, not assumed:

- [ ] **Public Git repo link or verified `.bundle`** — the one remaining step, and the author's to take
- [x] **README**: explanation · local setup for backend *and* frontend · screenshots · **"My AI Usage"**
- [x] **Test report** showing suite results — 221 tests, 99.36% statements, in the README
- [x] **`prompts/`** with the AI session, unedited — 4,129 lines of JSONL, only the permitted redactions
- [x] **Red-Green-Refactor visible in the commit history** — 13 `test:` commits, each landing before the `feat:` that makes it pass
- [x] **`Co-authored-by:` trailer on every AI-assisted commit** — checked: 47 of 47
- [x] **Fresh repository**, first commit dated after the assessment was received — 2026-12-10
- [ ] *(Optional)* deployed live link — deliberately out of scope; the core was the priority

### To submit

Either push to a public GitHub repository, or produce a bundle:

```bash
git bundle create <your-full-name>.bundle --all
git bundle verify <your-full-name>.bundle
```

The brief's upload link is the literal placeholder `[upload link]`, so check the email the
assessment came with for where the bundle goes.
