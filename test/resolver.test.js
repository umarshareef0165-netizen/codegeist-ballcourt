import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handlers, handler, _resetForTests } from '../src/index.js';

test('resolver: court board + leaderboard + escalations from seed', () => {
  _resetForTests();
  const r = handlers.getCourtBoard({});
  assert.equal(r.board[0].id, 'RFI-106');
  assert.equal(r.chain.ok, true);
  assert.ok(r.leaderboard.length >= 4 && r.escalations.length >= 5);
});

test('resolver: Rovo read actions return facts, TF-IDF precedent first', () => {
  _resetForTests();
  const facts = handlers['get-rfi-facts']({ rfiId: 'RFI-103' });
  assert.deepEqual(facts.gate.missing, ['impact-disposition']);
  const prior = handlers['find-prior-answers']({
    question: 'fire smoke damper slab penetration firestop', excludeId: 'RFI-103',
  });
  assert.equal(prior[0].id, 'RFI-101');
  assert.ok(handlers['get-escalation-list']({}).every((r) => r.overdueDays >= 1));
});

test('resolver: close gate enforced through handler dispatch', async () => {
  _resetForTests();
  await assert.rejects(() => handler({ key: 'closeRfi', payload: { rfiId: 'RFI-103', at: '2026-12-21T10:00:00.000Z', actor: 'gc-pm' } }));
  handlers.recordImpact({ rfiId: 'RFI-103', disposition: 'no-impact', at: '2026-12-21T10:00:00.000Z', actor: 'gc-pm' });
  const closed = await handler({ key: 'closeRfi', payload: { rfiId: 'RFI-103', at: '2026-12-21T11:00:00.000Z', actor: 'gc-pm' } });
  assert.equal(closed.type, 'CLOSED');
});
