# BallCourt deploy runbook — Dec 22, 2026 (deadline Dec 23, 1:00 AM PKT)

Site: https://umarshareef0165.atlassian.net/ (Free plan; Rovo not in-product there).
API token is the user's step only — never in chat, never in a file.

## Done locally (verified)
- Core engine + resolver: `npm test` (see README for current count).
- Custom UI source in `src/frontend/`, built to `static/main/build/` via `npm run build:ui`.
- Manifest: Jira project page + issue panel (Custom UI), Rovo agent + 3 read-only
  actions declared, scopes `read:jira-work`, `storage:app`, `read:chat:rovo`.
- State persists in Forge app storage (`storage:app`), seed fallback on first run.

## User step (only blocker)
1. https://id.atlassian.com/manage-profile/security/api-tokens
2. Create API token with scopes → app: Forge → label `ballcourt-codegeist`.
3. Token sirf terminal prompt mein paste hoga (`forge login`), chat/file mein nahi.

## Then (agent, in this folder)
```bash
./node_modules/.bin/forge login        # email umarshareef0165@gmail.com + token (user pastes)
./node_modules/.bin/forge register     # writes real app id into manifest.yml
./node_modules/.bin/forge lint         # fix verbatim errors if any
npm run build:ui
./node_modules/.bin/forge deploy
./node_modules/.bin/forge install --site umarshareef0165.atlassian.net --product jira
```
- Scopes changed on re-install: add `--upgrade`.
- Sharing/install link for judges: Developer Console → app → Distribution →
  start sharing, copy install link. (Verify exact console labels live; do not
  claim a link until it exists.)

## Verify live (screenshots for Devpost/video)
1. Jira project → BallCourt Court Board tab loads; seed shows RFI-106 worst-first.
2. Select RFI-103 → gate locked (`impact-disposition`); Try to close → error shown.
3. Record impact `no-impact` → gate opens → close succeeds; chain still verified.
4. Reset demo seed → back to 8 RFIs. Prior-answer search finds RFI-101.
5. Issue panel on any Jira issue shows the same UI.
6. Rovo: NOT verifiable on Free site — do not claim live; agent is declared in
   manifest for Rovo-enabled sites. Enter Best Agents bonus only if form allows
   declared-but-unverified, otherwise skip bonus and say so.

## Submit
- Video <5 min public YouTube: problem → Court Board → RFI-103 gate block →
  record impact → close → receipt export → prior answers (label TF-IDF not AI).
- Devpost: Apps for Specialized Industries, install link + judge instructions
  (install, open project page, Reset demo seed), repo link, screenshots.
- Confirmation screenshot capture. No payment anywhere.
