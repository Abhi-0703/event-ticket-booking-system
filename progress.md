# Progress Log — Event Ticket Booking System

A running record of **meaningful** project events: phases completed, decisions taken, problems hit and
how they were resolved, deliberate deviations from [plan.md](plan.md).

**What belongs here:** a phase finishing · a design or library decision (with the reason) · a business
rule that turned out subtler than expected · a bug worth remembering · a scope change.

**What does not:** routine commits, file-by-file diffs, "added a button", anything `git log` already says.

Newest entry at the top. Each entry: date, phase, what changed, why it matters.

---

## 2026-12-12 — Removed the assessment brief from the repository

The exported chat history had the assessment PDF embedded in it, so it was public even though the
file itself was git-ignored. The attachment was removed from every commit (no conversation text
changed), along with the app's internal `metadata.json`. Commit dates and messages are unchanged;
commit IDs from the chat-history commit onward are new.

---

## 2026-12-12 — Fix: a fresh clone could not run

A copy of the repository failed 11 of 14 test files with `Cannot find module
'.prisma/client/default'`. Prisma 7 no longer generates the client during `migrate`, and the
README never ran `prisma generate`; it only worked here because this machine already had the
client. The README now runs it after copying `.env` (generation needs `DATABASE_URL`).

---

## 2026-12-12 — After submission: frontend restyle

**Status:** done and pushed. 221 backend tests still pass; frontend build and lint clean.

The author asked for the frontend to follow a reference design (a flat, editorial look), keeping
both light and dark modes. Presentation only: no behaviour or API changed.

**Decisions**

- **Hard 1px rules, square panels, pill buttons, uppercase monospace labels.** Space Grotesk for
  headings, JetBrains Mono for labels, Inter for running text; red as the accent, steel blue for
  category tags.
- **Theming rebuilt on semantic tokens.** Values live in `:root` and are swapped in one media query;
  `@theme inline` points Tailwind at them, so no component needs a `dark:` variant.

**Problems hit**

- **The dialog backdrop was inverted in dark mode.** `bg-ink/55` is near-white there, so opening a
  dialog washed the page out. A scrim is now black in both themes.
- **The header overflowed again at 375px**, by 103px, hiding "Sign out". Shortening the wordmark
  left 11px clipped; tightening nav padding closed it. Zero overflow measured at 375 and 768px.

---

## 2026-12-12 — Phase 12: polish, documentation & submission

**Status:** done, except the submission itself, which is the author's to make.

**What landed**

- **Responsive pass measured, not eyeballed.** Every page checked at 375px, 768px and 1280px by
  comparing `scrollWidth` to `clientWidth`: zero overflow everywhere.
- **Seven screenshots** under `docs/screenshots/`, 188 KB in total, taken against freshly seeded
  data so they match what a reviewer sees.
- **README rewritten** as the front door: what it does, the business-rule table, setup for both
  halves, demo credentials, the API table, the test report and "My AI Usage".
- **`prompts/`** holds the session exported verbatim through the app's own Export action — 4,129
  lines of JSONL — plus a note on the format and the redactions.

**Decisions**

- **The transcript was checked for secrets before being committed.** The first line carries a
  `credential` key, which turned out to be the literal string `'login'` — an auth-method label, not
  a token. A scan for `sk-ant-` patterns found nothing.
- **Only the two permitted redactions were applied**: the author's email (6 occurrences) and macOS
  username in file paths and the project directory name (6,309). Verified at zero afterwards, and
  the file still parses as valid JSONL. Nothing was summarised, edited or converted — the brief
  warns that doing so risks immediate rejection.
- **Screenshots were retaken after a mis-click.** While capturing the booking dialog I clicked
  Confirm instead of Cancel and created a real booking, so the database was re-seeded and the
  affected screenshots retaken rather than shipping an inconsistent state.

**Noticed in passing**

Re-seeding mid-session invalidated the browser's token, and the app logged itself out and redirected
to `/login` — an unplanned confirmation that the 401 handler from Phase 8 behaves as designed
against a genuinely stale session.

**Submitted:** pushed to <https://github.com/Abhi-0703/event-ticket-booking-system>, public,
48 commits with history intact.

Two notes from the push itself. `gh` was configured for SSH but no key was loaded, so the first
attempt created the repository and then failed to push; switching the remote to HTTPS with
`gh auth setup-git` fixed it. And GitHub lists **two contributors** on the repository, because it
reads the `Co-authored-by:` trailers — which is a pleasant confirmation that the kata's
AI-attribution requirement was met in a form a reviewer can see at a glance.

The brief's upload link is the literal placeholder `[upload link]`, so if a bundle is ever wanted
instead, check the email the assessment came with.

---

## 2026-12-11 — Phase 11: admin UI

**Status:** done. 3 commits, 221 backend tests, build and lint clean. **Every feature the kata asks
for is now built.**

**Decisions**

- **The Phase 4 gap is closed with `includePast`.** The flag drops the `startsAt > now` constraint;
  every other filter still applies on top. Matched against the literal strings `'true'` and
  `'false'`, because `Boolean("false")` is `true` and coercion would silently invert it — there is a
  test for exactly that. Not restricted to admins: a past event is no more sensitive than an
  upcoming one, and the customer screens never ask for them.
- **`buildUpcomingEventFilter` is now `buildEventFilter`**, since upcoming is its default rather than
  its definition.
- **Seats have their own dialog, not a field in the edit form.** Capacity is an amount to add, not a
  value to overwrite — setting `totalSeats` directly could leave it inconsistent with tickets already
  sold. This matches the Phase 3 decision to keep seats out of `PUT`.
- **Server rules surface where they can be acted on.** A duplicate code appears under the code field
  with the form intact; the refusal to delete an event with bookings appears in the dialog, because
  it is a reason to do something else rather than a notice to dismiss.
- **Table on wide screens, cards on narrow ones.** A table at 375px needs horizontal scrolling to
  read a single row.

**Problems hit**

- **Two real clipping bugs at 375px, found by measuring rather than eyeballing.** The screenshot
  looked slightly off, so I compared `scrollWidth` to `clientWidth`: the header overflowed by 17px
  and the admin row actions by 49px — "Sign out" and "Delete" were genuinely cut off. My first
  attempt, adding `whitespace-nowrap`, made it worse by forcing content past the edge. The real fix
  was a shorter nav label on small screens and letting the actions wrap to their own line. All three
  containers now measure zero overflow. **Lesson: for layout, measure; a screenshot shows what fits
  on screen, not what was pushed off it.**

**Next:** Phase 12 — polish, screenshots, README and submission.

---

## 2026-12-11 — Phase 10: booking & my bookings

**Status:** done. 1 commit, build and lint clean. **The whole user journey now works end to end.**

**Decisions**

- **The running total is multiplied in whole paise.** `249.99 * 3` in floating point is
  `749.9699999999999`; showing a total that disagrees with what the server charges would be alarming
  even by a hundredth.
- **The ticket count is clamped, not rejected.** Typing 99 lands on the maximum rather than leaving
  the field in a state the server will refuse.
- **A disabled button always says why** — "Sold out", "Event has started". A dead control with no
  explanation is worse than no control. The API refuses both cases regardless, so this is a
  convenience rather than a guard.
- **Errors go in the dialog; confirmations go in a toast.** A booking error belongs beside the choice
  that caused it, where the user is still looking; a toast would vanish. Confirmations are the
  opposite: the action is done and the user has moved on.
- **Where a booking cannot be cancelled, the row states the reason instead of showing a disabled
  button.** There is nothing to click, so it is phrased as a fact.
- **My Bookings includes cancelled bookings.** It is a history, not a list of live tickets.
- **The booking dialog is keyed on the event id**, so opening a different event remounts it with a
  fresh count. That replaced a reset effect — and the lint warning that came with it — with the
  idiomatic React answer.

**Verified in a browser:** booked 3 tickets at ₹45.00, saw the total read ₹135.00, the toast confirm,
and the card drop from 86 to 83 seats; cancelled it and watched the row strike through, the reason
replace the button, and the seats return to 86. Checked at 375px. Database re-seeded afterwards.

**Next:** Phase 11 — the admin UI.

---

## 2026-12-11 — Phase 9: register page & events dashboard

**Status:** done. 1 commit, build and lint clean, verified in a browser.

**Decisions**

- **Server errors land on the field they belong to.** A duplicate email shows under the email input
  rather than in a banner, so the person can act on it without working out which field was at fault.
  The password confirmation is checked in the browser, since the server never sees it typed twice.
- **Filters are mirrored into the URL one way, with `replace`.** State lives in the component and is
  written to the URL, not read back on every render. Typing stays responsive, and because the entry
  is replaced rather than pushed, the back button leaves the page instead of walking back through
  every keystroke. The URL is read once on mount, which is what makes a shared link work.
- **The advanced filter panel opens expanded when a link sets one of those filters**, so a shared
  URL does not hide the reason the list looks narrow.
- **Skeletons only on the first load.** Re-filtering dims the existing grid instead of replacing it,
  so the page does not jump about while a search is being refined.
- **Zero price reads "Free"**, not a currency amount of nothing. Currency is a presentation choice
  and sits in one constant in `lib/format.ts` — the API returns a bare decimal string.
- **Seat counts are coloured by how worrying they are** — sold out red, ten or fewer amber — so the
  state is readable at a glance rather than by comparing two numbers.

**Problems hit**

- `Required<{...}>` over the API's search type widened `category` from `Category | ''` to `string`.
  Writing the filter type out explicitly fixed it and reads better anyway.
- The filter module exported constants and helpers beside a component, which breaks React Fast
  Refresh. Split into `event-filters.ts` (types, constants, URL mapping) and `EventFilters.tsx` (the
  component) — the same split already used for the auth context.

**Next:** Phase 10 — booking flow and the My Bookings page.

---

## 2026-12-11 — Phase 8: frontend foundation

**Status:** done. 1 commit, build and lint clean, verified in a browser.

Vite + React 19 + TypeScript + Tailwind 4, with the API client, session handling, route guards,
shell and UI primitives every later screen builds on.

**Decisions**

- **No loading flag on the session.** `localStorage` is synchronous, so the stored session is restored
  during the first render rather than in an effect. That removes the flash of a logged-out header on
  every refresh, and any window in which a guard could redirect a signed-in user because their
  session had not loaded yet. It also silenced a lint warning honestly instead of suppressing it.
- **`api/client.ts` is the only place the app calls `fetch`.** It owns the base URL, the bearer
  token, JSON handling, and translating the error envelope into an `ApiError` whose `fieldError()`
  puts a validation message beside the input it belongs to.
- **A 401 from any request clears the session**, through a handler the auth provider registers — so an
  expired token logs the user out wherever they are. Login and register opt out: a 401 there means
  "wrong password", not "session expired", and logging someone out mid-login would be nonsense.
- **`useAsync` discards superseded results**, so changing a filter while a search is in flight cannot
  let the stale response overwrite the newer one.
- **`Modal` is built on the native `<dialog>`**, which provides focus trapping, Escape and the top
  layer — all things a hand-rolled overlay gets subtly wrong.
- **Login was built in this phase, not Phase 9.** The auth plumbing is the point of the phase and
  cannot be verified without a way to sign in. Phase 9 keeps register.
- **`.claude/` is git-ignored.** Editor tooling config is not part of the deliverable.

**Problems hit**

- The Vite template enables `erasableSyntaxOnly`, which rejects constructor parameter properties, so
  `ApiError` declares its fields explicitly. The same strictness meant `EventSearchParams` had to be
  a type alias rather than an interface to carry an implicit index signature.

**Verified in a browser** against the seeded API: admin sees the Manage link and Admin badge; a
regular user sees neither and a direct visit to `/admin/events` redirects to the dashboard; signed
out, protected routes land on `/login`. Checked in light and dark, at desktop and 375px.

**Next:** Phase 9 — register page and the events dashboard with search.

---

## 2026-12-10 — Phase 7: backend hardening

**Status:** done. 4 commits, 217 tests passing, 99.36% statements / 95.83% branches / 100% functions.
**The backend is complete.**

**Bugs found**

- **Malformed JSON and oversized bodies both answered 500.** Express's body parser raises plain
  `Error`s, which fell through to the unexpected-error branch — so a client sending broken JSON was
  told the *server* had failed. The parser labels them with a `type` property; they are now
  translated into 400 `MALFORMED_JSON` and 413 `PAYLOAD_TOO_LARGE` and rendered through the same
  envelope as everything else. Found by writing one sweep test over the whole error surface instead
  of trusting that each phase had covered its own failures.

**Decisions**

- **Coverage gaps were read as a question, not a score.** The uncovered lines were the
  unique-constraint race backstops — an ordinary duplicate is always caught by the pre-check, so the
  catch block never ran. Winning a race on purpose is not a test, so instead a fake client is passed
  to the services (which take their database by constructor injection) and made to fail the way
  Postgres would. This is the clearest payoff from the DI design and worth raising in the interview.
- **`requireAdmin` is tested standalone**, without `authenticate` in front, to prove it fails closed.
  In the real routes that branch is unreachable; it exists so a future route that forgets
  `authenticate` returns 401 rather than treating an anonymous caller as an administrator.
- **The seed covers the awkward UI states deliberately** — sold out, already finished, free, nearly
  full — so the frontend can be built against data that exercises every branch. It clears the
  database first and refuses to run with `NODE_ENV=production`.

**Verified end to end**

Ran the full lifecycle against the real server with seeded data, not just through Supertest: login,
list (the past event correctly absent), search, book, sold-out refusal, non-admin 403, admin
add-seats, my bookings, cancel, double-cancel refusal, and the seat count returning to its original
value.

**Next:** Phase 8 — frontend foundation.

---

## 2026-12-10 — Phase 6: my bookings & cancellation

**Status:** done. 2 commits, 191 tests passing, typecheck and lint clean. **All of the kata's backend
business rules are now implemented.**

**Decisions**

- **`lockEvent` moved to its own module and is shared by booking and cancellation.** Taking the same
  lock means the two serialise against each other, not just against themselves — a cancellation
  returning seats cannot interleave with a booking taking them.
- **`cancel()` reads the booking twice on purpose.** The first read is unlocked and only establishes
  which event to lock and whether the caller owns it (ownership never changes). The second happens
  with the lock held, and *that* is what prevents a double refund: simultaneous cancellations queue
  on the event row and the loser sees `CANCELLED`.
- **Ownership is the rule, not a role.** An administrator cancelling someone else's booking is
  refused exactly like any other stranger, because the kata says only the user who made it may cancel.
- **Cancelling is a status change plus `cancelledAt`, never a delete.** Bookings are an audit trail.
- **`GET /api/bookings/me` includes cancelled bookings** — it is a history, not a list of live
  tickets — and embeds the event so the page renders without a request per row.

**Problems hit**

- **A concurrency test that could not fail.** The first simultaneous-cancellation test passed even
  with the post-lock re-read replaced by the stale one. A diagnostic run showed the bug was real —
  two cancellations succeeded and the event gained 8 seats instead of 4 — but whether concurrent
  requests actually overlap is a matter of timing, so one round passed by luck roughly half the time.
  The test now repeats the scenario over five rounds with eight simultaneous attempts, and fails on
  every run when the guard is broken. **Lesson: for a concurrency test, "it passes" is not evidence;
  only "it fails when the guard is removed" is.**

**Next:** Phase 7 — backend hardening, seed data and coverage.

---

## 2026-12-10 — Phase 5: booking & seat capacity

**Status:** done. 2 commits, 170 tests passing, typecheck and lint clean.

The kata's central rules: booking decrements seats, every invalid request leaves the count untouched,
past events cannot be booked, and concurrent bookings cannot oversell.

**Decisions**

- **Booking is one transaction that opens with `SELECT … FOR UPDATE` on the event row.** Checking a
  seat count and then decrementing it is only safe if nothing can intervene between the two.
- **The lock is raw SQL selecting only the id.** Prisma's query API cannot express a row lock. The
  typed row is read back through Prisma inside the same transaction, which sees the latest committed
  data once the lock is held. A missing event locks nothing and reads null, so it is a 404 rather
  than a hang.
- **Every guard runs before any write**, so a rejected booking provably leaves `seatsAvailable`
  untouched — and every invalid-input test asserts the seat count, not just the status code. A rule
  that returns 400 but still moves the counter would pass a status-only test.
- **`addSeats` needs no lock.** Its increments compile to `SET x = x + n`, which is atomic, and
  unlike booking there is no prior read whose result could go stale.
- **`totalPrice` uses `Prisma.Decimal`, never floats**, and is stored on the booking. One test
  reprices the event afterwards and confirms the stored total does not follow.
- **Booking schemas use strict `z.number()`, not `z.coerce.number()`.** The body is JSON, which
  carries real numbers, so `"2"` is a client bug worth reporting. Coercion would also accept `true`
  as 1.
- **The user comes from `req.user`, never the body**, so nobody can book on someone else's behalf.

**Verification worth repeating**

A passing concurrency test proves nothing on its own — it may simply never have raced. I removed the
`FOR UPDATE` line and reran: twelve concurrent bookings against five seats *all* succeeded, and
thirty-six tickets sold against twenty seats. Restored, the suite gives exactly five every time over
four consecutive runs. Any future change to the locking strategy should be checked the same way.

**Next:** Phase 6 — my bookings and cancellation.

---

## 2026-12-10 — Phase 4: event search

**Status:** done. 2 commits, 136 tests passing, typecheck and lint clean.

One search endpoint taking any combination of name, venue, category, date range and price range.

**Decisions**

- **`buildUpcomingEventFilter()` is the only place a query becomes a `where` clause**, and
  `listUpcoming()` is that function with nothing supplied. Listing and searching therefore cannot
  drift apart over what counts as an upcoming event.
- **Blank parameters are ignored.** `?name=` means "no name filter", not "match the empty name", so a
  search form can submit every field without pruning the ones the user left alone. Tested.
- **`startsAt > now` applies unconditionally**, even when a date range is given. This is a catalogue
  of events people can still book. The consequence is that past events are unreachable through
  search — Phase 11's admin table, which the plan says should show finished events, will need its
  own route or an admin-only flag. Flagged rather than guessed at now.
- **`validateQuery` writes to `req.validatedQuery`, not `req.query`.** Express 5 exposes `req.query`
  through a getter with no setter, so it cannot be overwritten. Handlers read real `Date` and
  `number` values instead of the strings a URL carries.
- **The search route is registered before the `/:id` routes.** Express matches in order, so a
  parameter route declared first would treat `search` as an event id. There is a test for it, since
  reordering the file would otherwise break it silently.

**Next:** Phase 5 — booking and seats, including the concurrency rule.

---

## 2026-12-10 — Phase 3: event catalogue

**Status:** done. 2 commits, 111 tests passing, typecheck and lint clean.

Create, list, update and delete for events, following the layering Phase 2 established. One large
red-green pair: 39 expectations written first, then the schema, service, controller and routes.

**Decisions**

- **Event codes are upper-cased before validation**, mirroring the email decision. `conf-2026` and
  `CONF-2026` name one event; treating them as different would let two events share a code in
  everything but capitalisation.
- **Seat counts are absent from the update schema.** They move through booking, cancellation and
  add-seats, each of which keeps `seatsAvailable` consistent with the bookings that exist. Allowing
  `PUT` to set them directly would make it trivial to put the two out of step. An update that
  includes them succeeds and silently ignores them, because the schema strips undeclared keys.
- **Deleting an event with confirmed bookings is refused (409 `EVENT_HAS_BOOKINGS`).** The foreign
  key cascades, so the delete would silently destroy booking records. An admin who means it can
  cancel the bookings first, leaving customer history intact. Beyond the brief, which says only
  "Delete an event (Admin only)" — worth raising in the interview.
- **Ticket prices serialise as fixed two-decimal strings** (`"149.50"`). Exact through JSON, where a
  float can drift. Clients parse when they need arithmetic; the server does the arithmetic that
  matters.
- **An event may be created with a date in the past.** Only *booking* a past event is forbidden by the
  kata, and the seed data needs a finished event. `GET /api/events` excludes them anyway.
- **Every admin guard is asserted three ways** — admin succeeds, regular user 403, anonymous 401 —
  and each check also confirms the data is unchanged, not merely the status code.

**Next:** Phase 4 — event search, with combinable filters.

---

## 2026-12-10 — Phase 2: authentication

**Status:** done. 8 commits, 70 tests passing, typecheck and lint clean.

Registration, login and the two route guards, in three red-green pairs. This phase also set the
layering every later endpoint will follow: `route → validate(schema) → controller → service → prisma`,
with services free of `req`/`res` so business rules stay testable without HTTP.

**Decisions**

- **The role is read from the database on every request, not from the token.** One primary-key lookup
  buys correctness: a deleted account loses access immediately, and a demoted admin stops being an
  admin at once rather than when their token expires. Two tests pin this down.
- **`req.user` is a `PublicUser`, not the database row.** A handler that echoes it cannot leak a
  password hash, because the hash was never attached.
- **Login's two failure modes are byte-identical.** Wrong password and unknown email return the same
  status and body, so the endpoint cannot be used to enumerate registered addresses. Tested by
  comparing the two responses directly.
- **Emails are normalised to lower case before validation.** Otherwise `Ada@example.com` and
  `ada@example.com` would be two accounts, and a login would miss an existing one.
- **`bcryptjs` over native `bcrypt`.** Pure JavaScript, so no node-gyp build step — and npm's
  install-scripts gating is already skipping postinstall scripts in this project.
- **Validation errors carry a `details` array** naming every offending field, so a form shows all its
  messages in one round trip.
- **`toPublicUser` is an allow-list, not a spread with the hash deleted.** A column added later stays
  out of API responses until somebody chooses to expose it.

**Problems hit**

- **The Phase 1 test harness was quietly broken.** Adding a second database-backed test file produced
  two failures that passed when their files ran alone — one of them a Phase 1 test that had been green
  since it was written. Cause: Vitest parallelises test *files* across workers, but all workers share
  one Postgres database, so one file's `resetDb()` truncated tables mid-test in another. Fixed with
  `fileParallelism: false` and verified by running the suite repeatedly. Worth remembering: a green
  suite is not proof of isolation until more than one file touches the database.

**Next:** Phase 3 — events CRUD with the unique event code rule and admin guards.

---

## 2026-12-10 — Phase 1: domain data model

**Status:** done. 6 commits, 22 tests passing, typecheck and lint clean.

The schema, a fail-fast config module and a test harness that guarantees isolation. Two red-green
pairs: environment validation, then database isolation and schema guarantees.

**Decisions**

- **Prisma pinned to 7.10.1.** npm's `latest` tag for the Prisma CLI currently points at
  `8.0.0-rc.42`, so a plain `npm install prisma` paired a pre-release CLI with a stable 7.x client.
  Both are now pinned to the same version.
- **Unique constraints live in the database.** `Event.code` and `User.email` are unique in Postgres,
  so duplicates are impossible even if two requests race past a service-layer check. The service
  check exists to return a friendly 409; the constraint is the backstop. Tested directly.
- **`.env.test` is committed.** It holds local credentials only, and committing it means `npm test`
  works on a fresh clone. Vitest loads it and forwards it to the workers, so the suite always hits
  `ticketing_test` whatever the developer's `.env` says.
- **`resetDb()` reads table names from the catalogue** instead of hard-coding them, so it will not rot
  as the schema grows.
- **`parseEnv()` is pure, `loadEnv()` memoises.** The rules are unit-testable without touching
  `process.env`, while the application still fails fast at boot.

**Problems hit**

- **Prisma 7 is a bigger break than expected.** `datasource { url = env(...) }` is rejected outright:
  the URL moved to `prisma.config.ts` for the CLI, and the runtime client now needs a driver adapter
  (`@prisma/adapter-pg` over `pg`). Read the shipped type definitions to get the config shape right
  rather than guessing from memory.
- **`.env.example` advertised a `TEST_DATABASE_URL`** that the chosen `.env.test` approach never
  reads. Removed before it could mislead anyone following the README.

**Next:** Phase 2 — authentication: register, login, JWT middleware and the admin guard.

---

## 2026-12-10 — Phase 0: repository & tooling foundation

**Status:** done. 3 commits, suite green (2 tests), typecheck and lint clean.

Monorepo scaffolded and the first red-green cycle committed. `GET /api/health` and the 404 envelope
were specified as failing tests first, then implemented — the commit history shows the `test:` commit
landing before the `feat:` commit that makes it pass.

**Decisions**

- **Native Postgres instead of Docker locally.** Docker was not installed on this machine, so
  Postgres 17 went in via Homebrew. `docker-compose.yml` is still committed and documented as the
  reviewer's path; both set up the same `ticketing` role and the `ticketing_dev` / `ticketing_test`
  databases, so one `.env.example` covers both.
- **Error envelope tested from commit one.** The 404 test fixes `{ error: { code, message } }` as the
  shape of every failure now, rather than retrofitting consistency once endpoints exist.
- **`createApp()` factory, separate from `server.ts`.** The factory never binds a port, so Supertest
  drives the real app and each test gets an isolated instance.
- **Assessment PDF git-ignored.** It is Incubyte's document, not ours to redistribute in a public repo.

**Problems hit**

- Homebrew's Postgres cluster only creates a superuser named after the OS user → created an explicit
  `ticketing` role so the committed connection string works unchanged on any machine.
- npm 11 did not run esbuild's postinstall (install-scripts gating) → harmless in practice; Vitest
  resolved its binary and the suite runs.

**Next:** Phase 1 — Prisma schema, migrations and the test-database reset harness.

---

## 2026-12-10 — Phase −1: planning

**Status:** planning complete, no code yet.

Read the kata PDF and settled the stack.

**Decisions**

| Decision | Chosen | Reason |
| --- | --- | --- |
| Backend | Node + TypeScript (Express) | One language across the stack; minimal framework keeps *our* layering visible for the SOLID review. |
| Database | PostgreSQL 16 + Prisma | Kata forbids in-memory. Postgres gives real row locks, which the seat-booking rule needs. |
| Local infra | Docker Compose | Makes README setup a single command. |
| Repo layout | Monorepo — `backend/` + `frontend/` | One commit history telling the whole TDD story. |
| Out of scope (for now) | Live deployment, CI, frontend component tests | Core kata first; revisit deployment as brownie points once Phase 12 is done. |

**Open questions**

- Bundle upload link in the PDF is the literal placeholder `[upload link]` — check the assessment email before submitting, or default to a public GitHub repo.
- Decide the deployment target only after the core is green.

**Next:** Phase 0 — repository and tooling foundation.

---

<!--
Template for new entries:

## YYYY-MM-DD — Phase N: <name>

**Status:** <done / in progress / blocked>

<What changed and why it matters. Two or three sentences.>

**Decisions**
- <decision> — <reason>

**Problems hit**
- <problem> → <resolution>

**Next:** <the following phase>
-->
