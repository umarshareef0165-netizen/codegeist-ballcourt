// Local demo: `npm run demo` — prints the Court Board from the seed data.
// This exercises the deterministic core only. The Rovo AI agent is a planned
// Forge feature (see docs/ROVO-AI-AGENT.md), verified at the login gate.
import {
  courtBoard, holderLeaderboard, escalationList, findPriorAnswers,
  verifyChain, canClose, exportRfiMarkdown,
} from './engine.js';
import { seedCourt, SEED_NOW } from './seed.js';

const court = seedCourt();
console.log(`BallCourt seed @ ${SEED_NOW} — ${court.order.length} RFIs, ${court.receipts.length} receipts`);
console.log('Chain:', verifyChain(court));

console.log('\n== Court Board (open, worst first) ==');
for (const row of courtBoard(court, SEED_NOW)) {
  console.log(
    `${row.id}  overdue=${row.overdueDays}d  open=${row.daysOpen}d  withHolder=${row.daysWithHolder}d` +
    `  holder=${row.holder.name} (${row.holder.org})  gate-missing=[${row.gate.missing.join(', ')}]`);
}

console.log('\n== Holder leaderboard ==');
for (const e of holderLeaderboard(court, SEED_NOW)) {
  console.log(`${e.holder.name}: open=${e.open} overdue=${e.overdue} totalOverdueDays=${e.totalOverdueDays}`);
}

console.log('\n== Escalations (>=1d overdue) ==');
console.log(escalationList(court, SEED_NOW).map((r) => r.id).join(', '));

console.log('\n== Close gate check RFI-103 (answered, no impact) ==');
console.log(canClose(court, 'RFI-103'));

console.log('\n== Prior-answer retrieval for RFI-103 question (deterministic TF-IDF, not AI) ==');
for (const hit of findPriorAnswers(court, court.rfis['RFI-103'].question, { excludeId: 'RFI-103' })) {
  console.log(`${hit.id} score=${hit.score} — ${hit.answer}`);
}

console.log('\n== Receipt pack (Confluence markdown) ==');
console.log(exportRfiMarkdown(court, 'RFI-106'));
