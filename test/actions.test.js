import { test } from 'node:test';
import assert from 'node:assert/strict';
import { handlers, getRfiFacts, findPriorAnswersAction, getEscalationList, _resetForTests } from '../src/index.js';

test('standalone Rovo action functions return read-only facts', async () => {
  _resetForTests();
  const facts = await getRfiFacts({ rfiId: 'RFI-106' });
  assert.equal(facts.rfi.holder.name, 'David Okafor');
  assert.ok(facts.receipts.length >= 3);
  const prior = await findPriorAnswersAction({ question: 'curtain wall anchor slab edge tolerance' });
  assert.equal(prior[0].id, 'RFI-102');
  const esc = await getEscalationList({});
  assert.equal(esc[0].id, 'RFI-106');
});

test('UI handlers: findPriorAnswers + seedDemo chain', () => {
  _resetForTests();
  const hits = handlers.findPriorAnswers({ question: 'fire damper slab penetration', excludeId: 'RFI-103' });
  assert.equal(hits[0].id, 'RFI-101');
  const seeded = handlers.seedDemo();
  assert.equal(seeded.rfis, 8);
  assert.equal(seeded.chain.ok, true);
});
