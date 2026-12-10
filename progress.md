# Progress Log — Event Ticket Booking System

A running record of **meaningful** project events: phases completed, decisions taken, problems hit and
how they were resolved, deliberate deviations from [plan.md](plan.md).

**What belongs here:** a phase finishing · a design or library decision (with the reason) · a business
rule that turned out subtler than expected · a bug worth remembering · a scope change.

**What does not:** routine commits, file-by-file diffs, "added a button", anything `git log` already says.

Newest entry at the top. Each entry: date, phase, what changed, why it matters.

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
