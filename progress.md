# Progress Log — Event Ticket Booking System

A running record of **meaningful** project events: phases completed, decisions taken, problems hit and
how they were resolved, deliberate deviations from [plan.md](plan.md).

**What belongs here:** a phase finishing · a design or library decision (with the reason) · a business
rule that turned out subtler than expected · a bug worth remembering · a scope change.

**What does not:** routine commits, file-by-file diffs, "added a button", anything `git log` already says.

Newest entry at the top. Each entry: date, phase, what changed, why it matters.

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
