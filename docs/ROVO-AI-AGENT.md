# BallCourt Rovo AI Agent — spec (PLANNED, verify at login gate)

> Status: **planned, not built, not verified.** This document is the build spec
> for the Dec 22, 9:00 AM PKT login gate. Nothing here is claimed as working
> until it runs live on a provisioned Forge site with Rovo available.
> The deterministic core (receipts, close gate, aging, TF-IDF retrieval) is
> already built and tested locally — it is **not** AI and is never labelled AI.

## Why a real AI agent, and why only here

BallCourt's facts must be auditable, so they are deterministic: who holds the
ball, how long, what the gate is missing, what the receipt hash is. No model
should ever invent or alter those.

Where a real AI agent earns its place is language work a project manager does
every day on top of those facts:

1. **RFI summarisation** — "Where does RFI-106 stand?" The agent reads the
   receipt chain (created → passed → passed, reasons included) and answers in
   plain language: current holder, days overdue, what decision is blocking,
   what happens next. Every claim cites the receipt sequence number it came
   from, so the summary is checkable against the chain.
2. **Prior-answer suggestion** — when a new RFI is drafted, the deterministic
   TF-IDF retriever finds candidate precedents; the Rovo agent explains *why*
   the top precedent applies (or where it differs — e.g. "same damper rating
   as RFI-101, but access is from the shaft side here") and drafts the
   suggested answer for a human to accept, edit, or reject. The suggestion is
   never recorded as the answer by the agent itself.
3. **Escalation drafting** — from the daily escalation list, the agent drafts
   a firm-but-professional escalation message per overdue RFI, addressed to
   the current holder, quoting exact overdue days and the missing gate item.
   A human reviews and sends; the agent never sends.

## Grounding contract (anti-hallucination)

- The agent receives facts only through Forge actions backed by the
  deterministic engine (see `manifest.yml` draft): `get-rfi-facts`,
  `find-prior-answers`, `get-escalation-list`.
- System prompt rule: answer only from action results; if a fact is not in
  the receipts, say so. Cite receipt `seq` for every factual claim.
- The agent has **no write actions**: it cannot pass the ball, record an
  answer/impact, close an RFI, or send messages. Writes stay human + gate.
- Numbers (days, dollars, hashes) are copied from action output verbatim,
  never computed by the model.

## Planned manifest shape (verify exact schema with `forge lint`)

```yaml
modules:
  rovo:agent:
    - key: ballcourt-agent
      name: BallCourt Clerk
      description: Summarises RFI receipt chains, suggests prior answers, drafts escalations.
      prompt: >-
        You are the BallCourt Clerk... (grounding contract above)
      conversationStarters:
        - Where does this RFI stand and who holds the ball?
        - Has a similar RFI been answered before?
        - Draft today's escalations.
      actions:
        - get-rfi-facts
        - find-prior-answers
        - get-escalation-list
  action:
    - key: get-rfi-facts
      function: resolver
      actionVerb: GET
      inputs: { rfiId: { title: RFI id, type: string, required: true } }
    # ... find-prior-answers, get-escalation-list likewise
```

Exact module keys, input schema syntax and required scopes must be confirmed
against current Forge/Rovo docs at the login gate — this draft may drift.

## Verification checklist (login gate, Dec 22 9:00 AM PKT)

- [ ] Demo site provisioned where Rovo is actually available (free site may
      not qualify — check first, this is the known risk).
- [ ] `forge lint` clean on the final manifest; app deployed + installed.
- [ ] Agent answers "Where does RFI-106 stand?" with correct holder, 14 days
      overdue (seed timeline), and receipt citations — screenshot for Devpost.
- [ ] Prior-answer suggestion for RFI-103 cites RFI-101 and notes the access
      difference; accepting it still requires the human close gate.
- [ ] Escalation draft for the seed board is accurate and unsent until a
      human approves.
- [ ] If Rovo is unavailable on the provisioned site: ship the deterministic
      app, describe the agent in Devpost as designed-but-unverified, and do
      not claim it. No mock AI, ever.
