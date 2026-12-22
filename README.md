# BallCourt — RFI Ball-in-Court Receipt for Jira

**Every construction RFI has one holder, one clock, and one hash-chained receipt.
It closes only when the answer *and* the cost/schedule impact disposition are both on record.**

Built for Atlassian Codegeist (Specialized Industries track). Deadline: Dec 23, 2026, 1:00 AM PKT.

## The problem

On a construction project, an RFI (Request for Information) is a formal question
whose answer can move money and dates. In practice RFIs die in inboxes: nobody
can prove who held the ball, for how long, what was answered, or whether the
cost/schedule impact was ever decided. When a delay claim arrives months later,
the evidence is a pile of forwarded emails. Industry research on 1,362 projects
found a median RFI response time of 9.7 days, with about 22% of RFIs never
answered at all (Navigant study — source link to be re-verified before submission).

## What BallCourt does

- **Court Board** — every open RFI ranked worst-first: overdue days, total age,
  time with the current holder. No shuffling between refreshes (total order).
- **Pass the Ball** — exactly one holder at all times. Every pass restarts the
  holder clock and writes a receipt with the reason.
- **Close gate** — an RFI *cannot* close with only an answer, or only an impact
  number. Both an answer and a **final** impact disposition
  (`no-impact` / `accepted` / `rejected`) must be recorded. A
  `pending-change-order` is recorded but does not unlock the gate.
- **Hash-chained receipts** — every event (created, passed, answered, impact,
  closed) is a SHA-256 receipt chained to the previous one. Edit any historical
  receipt and verification fails at that exact sequence number. Export the chain
  as CSV, or a per-RFI receipt pack as Confluence-ready markdown — the
  delay-claim evidence pack.
- **Holder leaderboard + daily escalation list** — who holds the ball, how much
  of it is late, and what to escalate today.
- **Prior-answer retrieval** — deterministic TF-IDF (see labelling below) ranks
  previously *answered* RFIs against a new question, so "same slab penetration
  as Level 4" finds the Level 4 answer in one click. It never suggests an
  answer nobody actually gave.
- **1-click seed** — 8 realistic RFIs covering every gate state, on a fixed
  timeline, so a judge sees the whole story immediately.

## Honest labelling: deterministic core vs. AI

| Layer | What it is | Status |
|---|---|---|
| Core engine (`src/engine.js`) | Deterministic rules: hash chain, close gate, aging, leaderboard, escalation | ✅ Built locally, 20/20 tests pass |
| TF-IDF prior-answer retrieval | Classic information retrieval (term statistics). **This is not AI and we do not claim it is.** | ✅ Built locally, tested |
| **Rovo AI agent** | Atlassian Rovo agent declared in `manifest.yml` with 3 read-only actions (facts, prior answers, escalations) grounded in receipt facts | 🟡 **Declared, not live-verified.** Current site umarshareef0165.atlassian.net is Free plan with no in-product Rovo, so the agent cannot be verified there. Not claimed as working until verified on a Rovo-enabled site. |
| Forge UI (Issue Panel + Project Page) | Custom UI (`src/frontend/`) over the same engine; state in Forge app storage | 🟡 Built locally; deploy/install pending user API-token login (`forge login` → `forge register` → lint/deploy/install). See `docs/DEPLOY-RUNBOOK.md`. |

The split is deliberate: **facts are deterministic and auditable; language is
where the AI earns its place.** The Rovo agent reads receipts, it never writes
them — it cannot close an RFI, invent an answer, or send an escalation without
a human approving the draft.

## Run the local core

```bash
npm test    # 20 tests, node:test, zero dependencies
npm run demo
```

Node ≥ 18. No dependencies, no API keys, no LLM cost in the core.

Demo output (seed @ 2026-12-21): 8 RFIs, 21 receipts, chain verifies,
RFI-106 most overdue at 14 days, RFI-103 gate-locked on `impact-disposition`,
TF-IDF ranks RFI-101 (the fire-damper precedent) first for RFI-103's question
with score 0.528.

## How determinism works

No `Date.now()`, no `Math.random()` in the engine — callers pass timestamps in.
Receipts are hashed over canonical JSON (recursively sorted keys), so the same
event history produces byte-identical hashes on any machine. Two seed runs are
asserted identical in the test suite, and a tampered receipt is asserted to
fail verification at its exact sequence number.

## Forge deployment

Site: https://umarshareef0165.atlassian.net/ (Free; no in-product Rovo).
Full steps in [`docs/DEPLOY-RUNBOOK.md`](docs/DEPLOY-RUNBOOK.md). In short:
user creates a Forge-scoped API token and pastes it only into `forge login`,
then `forge register` (real app id), `forge lint`, `npm run build:ui`,
`forge deploy`, `forge install --site umarshareef0165.atlassian.net --product jira`.

No install link exists yet and none is claimed. No payment is involved.

## Repo layout

```
src/engine.js        deterministic core: receipts, gate, aging, TF-IDF, exports
src/seed.js          8 seeded RFIs, fixed timeline
src/demo.js          CLI demo of the Court Board
test/engine.test.js  15 tests (gate, chain, tamper, board, TF-IDF, exports)
manifest.yml         Forge manifest (app id placeholder until forge register)
docs/ROVO-AI-AGENT.md  Rovo AI agent spec (planned, not yet verified)
DEVPOST_DRAFT.md     submission draft with honest placeholders
```
src/index.js         Forge resolver + Rovo action functions, Forge-storage backed
src/frontend/        Custom UI source (built to static/main/build)
docs/DEPLOY-RUNBOOK.md deploy/verify/submit steps
test/resolver.test.js resolver + Rovo read-action + gate dispatch tests
preview.html         local Court Board preview (python3 -m http.server)
docs/BROWSER-GATE.md exact login/provision/deploy/submit steps for parent
