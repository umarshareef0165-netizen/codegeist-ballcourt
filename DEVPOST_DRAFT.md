# Devpost Draft — BallCourt (Codegeist, Specialized Industries)

> DRAFT — do not submit as-is. Site umarshareef0165.atlassian.net (Free) exists;
> Rovo is not in-product there, so the Rovo agent is declared in the manifest
> but NOT live-verified — do not claim it as verified. Deadline: Dec 23, 2026,
> 1:00 AM PKT. User GO: given. No payment. No install link claimed until real.

**Project name:** BallCourt — RFI Ball-in-Court Receipt for Jira

**Tagline:** Every construction RFI has one holder, one clock, and one
hash-chained receipt. It closes only when the answer *and* the money/time
impact are both on record.

**Category:** Specialized Industries [TODO: confirm exact category + any bonus
prize checkboxes on the live form]

## Inspiration

An RFI is where construction money quietly leaks. A question sits in someone's
inbox, the answer comes back weeks later, nobody records whether it cost
anything or moved the schedule — and when a delay claim lands, the "evidence"
is forwarded email. Research across 1,362 projects found a median RFI response
of 9.7 days, roughly 22% never answered, at about $1,080 of handling cost per
RFI [TODO: re-verify Navigant source link before submitting]. Jira already
tracks the work; what it doesn't give an RFI is a single accountable holder, a
visible clock, and a tamper-evident receipt. That's BallCourt.

## What it does

- **Court Board** (Jira project page): all open RFIs ranked worst-first —
  overdue days, total age, time with the current holder — plus a holder
  leaderboard and a daily escalation list.
- **Issue Panel**: who holds the ball right now, both clocks, **Pass the Ball**
  with a recorded reason, record the answer, record the cost/schedule impact
  disposition.
- **The close gate**: an RFI cannot close on an answer alone or an impact
  number alone. Both must be on record, and a `pending-change-order` doesn't
  count as a final disposition.
- **Hash-chained receipts**: every event is a SHA-256 receipt chained to the
  previous one; editing history breaks verification at the exact receipt.
  Export as CSV or a Confluence-ready receipt pack — delay-claim evidence.
- **Prior-answer retrieval**: deterministic TF-IDF ranks previously answered
  RFIs against a new question ("same slab penetration as Level 4" finds the
  Level 4 fire-damper answer instantly). It only ever surfaces answers a human
  actually gave. *This is classic retrieval, not AI, and we label it that way.*
- **Rovo AI agent — "BallCourt Clerk"** [declared in manifest, not live-verified
  on our Free site — claim only what the video/install actually shows]:
  an Atlassian Rovo agent grounded in the receipt facts. It summarises
  where an RFI stands (citing receipt numbers), explains why a prior answer
  applies or differs and drafts a suggested answer for human approval, and
  drafts escalation messages for overdue RFIs. It has no write actions: it
  cannot close, answer, or send anything. Facts stay deterministic and
  auditable; the AI does the language work.
- **1-click seed**: 8 realistic RFIs covering every gate state, so judges see
  the full story in seconds.

## How we built it

The core is a dependency-free deterministic engine (receipt chain, close gate,
aging/leaderboard, TF-IDF retrieval, CSV/markdown export) with 20 passing
tests, including tamper-detection and byte-identical hash determinism across
runs. No `Date.now()`, no randomness — timestamps are inputs, so the chain is
reproducible anywhere. The Forge app wraps the same engine in a Custom UI project page + issue
panel (Court Board, pass-the-ball, answer/impact forms, close gate, prior
answers, receipt export), state persisted in Forge app storage, with the
Rovo agent declared over three read-only engine-backed actions.
[TODO: update with actual deploy/install notes after forge login.]

## Challenges

- Making the close gate strict without making it annoying: recording a
  `pending-change-order` is allowed and visible, it just doesn't unlock close.
- Keeping AI honest: the agent is grounded through actions, cites receipts,
  and physically cannot write — the gate stays human.
- Our Free Jira site has no in-product Rovo, so the agent could not be
  live-verified there; we kept it read-only and labelled it honestly instead
  of claiming a demo we did not run.

## Accomplishments

- A close gate that makes "answered but impact never decided" impossible to
  hide — the exact failure mode behind RFI delay claims.
- Tamper-evident receipts with deterministic, reproducible hashes.
- [TODO: live install screenshots after deploy.]

## What's next

- Confluence receipt-pack publishing and a scheduled daily escalation digest.
- MCP server exposing the same read-only facts to other agents.
- Portfolio view across projects for owners running multiple towers.

## Links

- Install link: [TODO — real Forge install link after deploy; none claimed yet]
- Demo video (<5 min, public YouTube): [TODO]
- Repository: [TODO — public repo URL]
- Screenshots: [TODO — Court Board, Issue Panel gate-locked state, Rovo agent]
