# Browser gate — parent ke exact steps (login/provision)
Deadline: Dec 23, 2026, 1:00 AM PKT. Freeze target Dec 22, 8 PM PKT, submit 10:30 PM–12 AM PKT buffer. Payment: NAHI — koi card/trial purchase nahi; paid prompt aaye to ruk kar report.

## Gate 1 — Account/site (Dec 22, 9 AM PKT)
1. Atlassian developer account check karo (umarshareef0165@gmail.com se existing hai ya nahi pehle verify; na ho to email/OTP se free create).
2. Forge CLI auth ke liye API token: id.atlassian.com → Security → API tokens → create (label: ballcourt-codegeist). Token chat/file mein NAHI — sirf `forge login` prompt / Secure Vault route.
3. Demo Jira site provision: developer.atlassian.com cloud dev site (free). Site URL note karo.
4. **Rovo availability verify karo us site par** (plan section 3 risk: Rovo free site par nahi mil sakta). Rovo na mile to: (a) Codegeist-provided site/pool check karo, (b) phir bhi na mile to AI claim drop — TF-IDF ko AI NAHI kehna, Devpost mein Rovo "planned" hi rahega, core deterministic pitch par submit.

## Gate 2 — Forge deploy
5. Local: `npm i -g @forge/cli`, `forge login` (email + API token).
6. `forge create` (app name BallCourt) ya `forge register` existing folder mein; manifest.yml mein placeholder app id replace; icon URL real hosted se replace (example.invalid hatao).
7. `npm i @forge/resolver @forge/api` — src/index.js guarded import live ho jayega; court state in-memory seed se Forge storage (storage:app) par le jao agar time ho, warna demo seed-only declare karo.
8. `forge lint` — module keys (jira:projectPage, jira:issuePanel, rovo:agent, action), scopes (read/write:jira-work, storage:app), runtime nodejs22.x verify/fix. Lint errors verbatim report.
9. UI Kit frontend: static/main build banana hai (manifest resource path) — Court Board table + Issue Panel (holder, Pass-the-Ball form, answer/impact, gate state) resolver keys: getCourtBoard, getRfi, passBall, recordAnswer, recordImpact, closeRfi, seedDemo.
10. `forge deploy` + `forge install --site <site> --product jira`; install link save karo (Marketplace listing NAHI — install link band ho jayega, plan risk).

## Gate 3 — Verify live (private window / fresh session)
11. Seed 8 RFIs load, Court Board RFI-106 top (14d overdue), RFI-103 close attempt gate-block, pass-ball receipt banta hai, chain verify ok — screenshots.
12. Rovo agent "BallCourt Clerk" test: 3 conversation starters, jawab receipt seq cite kare, write refuse kare. Screenshot/video proof; fail ho to claim hatao.
13. TWG (Teamwork Graph) consume attempt sirf agar scope/time mile — optional bonus, core block nahi.

## Gate 4 — Submit
14. Public YouTube video <5 min (script: problem 30s → Court Board → Pass-the-Ball → close gate block → receipt export → prior-answer TF-IDF (label: deterministic) → Rovo agent agar live).
15. Devpost: Specialized Industries, install link + setup steps, screenshots, repo link, bonus category check, confirmation screenshot. Submit GO user ka already hai (build+submit approved) — final form bhar kar confirmation zaroor capture.
