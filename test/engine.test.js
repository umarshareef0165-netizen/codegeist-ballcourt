import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  createCourt, createRFI, passBall, recordAnswer, recordImpact, closeRFI,
  canClose, verifyChain, receiptsFor, agingReport, courtBoard,
  holderLeaderboard, escalationList, findPriorAnswers, tokenize,
  exportReceiptsCsv, exportRfiMarkdown, canonical,
} from '../src/engine.js';
import { seedCourt, SEED_NOW } from '../src/seed.js';

const GC = { id: 'gc', name: 'GC PM', role: 'PM', org: 'GC' };
const ENG = { id: 'eng', name: 'Engineer', role: 'Engineer', org: 'Eng Co' };
const ARCH = { id: 'arch', name: 'Architect', role: 'Architect', org: 'Studio' };

function freshRfi(court, overrides = {}) {
  return createRFI(court, {
    id: 'RFI-1', project: 'P', title: 'T', question: 'Q?', discipline: 'Structural',
    requester: GC, holder: ENG,
    createdAt: '2026-12-01T09:00:00.000Z', dueAt: '2026-12-08T09:00:00.000Z',
    ...overrides,
  });
}

test('seed loads 8 RFIs and the chain verifies', () => {
  const court = seedCourt();
  assert.equal(court.order.length, 8);
  const result = verifyChain(court);
  assert.equal(result.ok, true);
  assert.equal(result.receipts, court.receipts.length);
  assert.match(result.headHash, /^[0-9a-f]{64}$/);
});

test('determinism: two seed runs produce identical receipt hashes', () => {
  const a = seedCourt().receipts.map((r) => r.hash);
  const b = seedCourt().receipts.map((r) => r.hash);
  assert.deepEqual(a, b);
});

test('tampering with a receipt breaks verification', () => {
  const court = seedCourt();
  court.receipts[3].payload = { ...court.receipts[3].payload, costUsd: 1 };
  const result = verifyChain(court);
  assert.equal(result.ok, false);
  assert.equal(result.atSeq, 4);
});

test('close gate: answer alone cannot close (RFI-103 pattern)', () => {
  const court = createCourt();
  freshRfi(court);
  recordAnswer(court, 'RFI-1', { answer: 'Do X.', at: '2026-12-03T09:00:00.000Z', actor: 'eng' });
  assert.deepEqual(canClose(court, 'RFI-1'), { ok: false, missing: ['impact-disposition'] });
  assert.throws(
    () => closeRFI(court, 'RFI-1', { at: '2026-12-03T10:00:00.000Z', actor: 'gc' }),
    /missing: impact-disposition/);
});

test('close gate: impact alone cannot close (RFI-105 pattern)', () => {
  const court = createCourt();
  freshRfi(court);
  recordImpact(court, 'RFI-1', {
    disposition: 'accepted', costUsd: 100, scheduleDays: 1,
    at: '2026-12-03T09:00:00.000Z', actor: 'gc',
  });
  assert.deepEqual(canClose(court, 'RFI-1'), { ok: false, missing: ['answer'] });
});

test('close gate: pending-change-order is not a final disposition', () => {
  const court = seedCourt();
  assert.deepEqual(canClose(court, 'RFI-104'),
    { ok: false, missing: ['final-impact-disposition'] });
});

test('close gate: answer + final disposition closes and freezes the RFI', () => {
  const court = createCourt();
  freshRfi(court);
  recordAnswer(court, 'RFI-1', { answer: 'Do X.', at: '2026-12-03T09:00:00.000Z', actor: 'eng' });
  recordImpact(court, 'RFI-1', {
    disposition: 'no-impact', at: '2026-12-03T10:00:00.000Z', actor: 'gc',
  });
  assert.equal(canClose(court, 'RFI-1').ok, true);
  closeRFI(court, 'RFI-1', { at: '2026-12-03T11:00:00.000Z', actor: 'gc' });
  assert.equal(court.rfis['RFI-1'].status, 'closed');
  assert.throws(() => passBall(court, 'RFI-1',
    { to: ARCH, at: '2026-12-04T09:00:00.000Z', reason: 'late' }), /closed/);
  assert.throws(() => recordAnswer(court, 'RFI-1',
    { answer: 'changed', at: '2026-12-04T09:00:00.000Z', actor: 'eng' }), /closed/);
  assert.equal(verifyChain(court).ok, true);
});

test('passBall moves the single holder and restarts the holder clock', () => {
  const court = createCourt();
  freshRfi(court);
  passBall(court, 'RFI-1', { to: ARCH, at: '2026-12-06T09:00:00.000Z', reason: 'design call' });
  const [row] = agingReport(court, '2026-12-09T09:00:00.000Z');
  assert.equal(row.holder.id, 'arch');
  assert.equal(row.daysOpen, 8);
  assert.equal(row.daysWithHolder, 3);
  assert.equal(row.overdueDays, 1);
  assert.equal(row.bucket, '8-14');
  assert.throws(() => passBall(court, 'RFI-1',
    { to: ARCH, at: '2026-12-09T10:00:00.000Z', reason: 'again' }), /already with/);
});

test('court board: worst overdue first, closed excluded, stable order', () => {
  const court = seedCourt();
  const board = courtBoard(court, SEED_NOW);
  assert.equal(board.length, 6); // 8 seeded - 2 closed
  assert.equal(board[0].id, 'RFI-106'); // due Dec 7, most overdue at Dec 21
  assert.equal(board[0].overdueDays, 14);
  assert.equal(board.at(-1).id, 'RFI-108'); // not yet due
  assert.deepEqual(board.map((r) => r.id), courtBoard(court, SEED_NOW).map((r) => r.id));
});

test('holder leaderboard aggregates open/overdue per holder', () => {
  const court = seedCourt();
  const board = holderLeaderboard(court, SEED_NOW);
  const mep = board.find((e) => e.holder.id === 'mep-eng');
  assert.equal(mep.open, 3); // RFI-103, 104, 108
  assert.equal(mep.overdue, 2);
  // worst first: MEP holds RFI-104 (10d) + RFI-103 (6d) = 16 total overdue days
  assert.equal(board[0].holder.id, 'mep-eng');
  assert.equal(board[0].totalOverdueDays, 16);
});

test('escalation list only includes overdue open RFIs', () => {
  const court = seedCourt();
  const ids = escalationList(court, SEED_NOW).map((r) => r.id);
  assert.deepEqual(ids, ['RFI-106', 'RFI-104', 'RFI-107', 'RFI-103', 'RFI-105']);
});

test('TF-IDF prior-answer retrieval finds the fire damper precedent', () => {
  const court = seedCourt();
  const hits = findPriorAnswers(court, court.rfis['RFI-103'].question, { excludeId: 'RFI-103' });
  assert.ok(hits.length >= 1);
  assert.equal(hits[0].id, 'RFI-101');
  assert.ok(hits[0].score > 0);
  assert.match(hits[0].answer, /2-hour/);
  // deterministic: same query, same ranking and scores
  assert.deepEqual(hits, findPriorAnswers(court, court.rfis['RFI-103'].question, { excludeId: 'RFI-103' }));
});

test('TF-IDF never suggests unanswered RFIs and handles empty queries', () => {
  const court = seedCourt();
  const hits = findPriorAnswers(court, 'medical gas outlet recovery bay procurement');
  assert.ok(hits.every((h) => h.id !== 'RFI-108')); // RFI-108 has no answer
  assert.deepEqual(findPriorAnswers(court, 'the and or'), []);
  assert.deepEqual(tokenize('Fire-damper, slab!'), ['fire', 'damper', 'slab']);
});

test('exports: CSV escapes commas/quotes, markdown shows gate state', () => {
  const court = seedCourt();
  const csv = exportReceiptsCsv(court);
  assert.match(csv, /^seq,rfi_id,type,actor,at,prev_hash,hash,payload\n/);
  assert.equal(csv.trim().split('\n').length, court.receipts.length + 1);
  const md = exportRfiMarkdown(court, 'RFI-103');
  assert.match(md, /RFI-103/);
  assert.match(md, /close gate locked/);
  assert.equal(receiptsFor(court, 'RFI-106').filter((r) => r.type === 'PASSED').length, 2);
});

test('validation: duplicates, bad dates, bad disposition rejected', () => {
  const court = createCourt();
  freshRfi(court);
  assert.throws(() => freshRfi(court), /duplicate/);
  assert.throws(() => freshRfi(court, { id: 'RFI-2', dueAt: 'not-a-date' }), /ISO/);
  assert.throws(() => recordImpact(court, 'RFI-1',
    { disposition: 'whatever', at: '2026-12-03T09:00:00.000Z', actor: 'gc' }), /disposition/);
  assert.equal(canonical({ b: 1, a: { d: 2, c: 3 } }), '{"a":{"c":3,"d":2},"b":1}');
});
