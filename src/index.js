// BallCourt Forge resolver + Rovo read actions.
//
// State: persisted in Forge app storage (storage:app) so passes/answers
// survive across invocations on a real site. Locally (tests/demo) the
// @forge/api import/storage call fails and we fall back to the in-memory
// seed — same handlers, same engine, no fake data either way.
//
// Rovo actions are READ-ONLY by design: the agent can read facts, it can
// never pass the ball, record an answer/impact, or close an RFI.
import {
  courtBoard, holderLeaderboard, escalationList, findPriorAnswers,
  passBall, recordAnswer, recordImpact, canClose, closeRFI,
  verifyChain, receiptsFor, exportReceiptsCsv, exportRfiMarkdown,
} from './engine.js';
import { seedCourt, SEED_NOW } from './seed.js';

const STORAGE_KEY = 'ballcourt-court-v1';
const MUTATIONS = new Set(['passBall', 'recordAnswer', 'recordImpact', 'closeRfi', 'seedDemo']);

let court = seedCourt();
let storageLoaded = false;
export const _resetForTests = () => { court = seedCourt(); storageLoaded = false; };

const now = (p) => p?.now ?? SEED_NOW;

async function loadCourt() {
  if (storageLoaded) return;
  try {
    const { storage } = await import('@forge/api');
    const saved = await storage.get(STORAGE_KEY);
    if (saved && saved.rfis && Array.isArray(saved.order) && Array.isArray(saved.receipts)) {
      court = saved;
    } else {
      court = seedCourt();
      await storage.set(STORAGE_KEY, court);
    }
    storageLoaded = true;
  } catch {
    // Local/test runtime: keep the in-memory seed. Not an error to hide —
    // on Forge, storage:app is declared in manifest.yml scopes.
  }
}

async function saveCourt() {
  try {
    const { storage } = await import('@forge/api');
    await storage.set(STORAGE_KEY, court);
    storageLoaded = true;
  } catch { /* local fallback, see loadCourt */ }
}

export const handlers = {
  getCourtBoard: (p) => ({
    now: now(p),
    board: courtBoard(court, now(p)),
    leaderboard: holderLeaderboard(court, now(p)),
    escalations: escalationList(court, now(p)),
    chain: verifyChain(court),
  }),
  getRfi: (p) => {
    const rfi = court.rfis[p.rfiId];
    if (!rfi) throw new Error(`unknown RFI: ${p.rfiId}`);
    return { rfi, gate: canClose(court, p.rfiId), receipts: receiptsFor(court, p.rfiId) };
  },
  passBall: (p) => passBall(court, p.rfiId, p),
  recordAnswer: (p) => recordAnswer(court, p.rfiId, p),
  recordImpact: (p) => recordImpact(court, p.rfiId, p),
  closeRfi: (p) => closeRFI(court, p.rfiId, p), // throws unless gate satisfied
  seedDemo: () => {
    court = seedCourt();
    return { rfis: court.order.length, receipts: court.receipts.length, chain: verifyChain(court) };
  },
  findPriorAnswers: (p) => findPriorAnswers(court, p.question, {
    topK: p.topK ?? 3, excludeId: p.excludeId ?? null,
  }),
  exportCsv: () => exportReceiptsCsv(court),
  exportMarkdown: (p) => exportRfiMarkdown(court, p.rfiId),
  // Rovo read actions (also exposed as standalone functions below).
  'get-rfi-facts': (p) => handlers.getRfi(p),
  'find-prior-answers': (p) => handlers.findPriorAnswers(p),
  'get-escalation-list': (p) => escalationList(court, now(p), p.minOverdueDays ?? 1),
};

async function dispatch(key, payload) {
  await loadCourt();
  const fn = handlers[key];
  if (!fn) throw new Error(`unknown resolver key: ${key}`);
  const result = fn(payload ?? {});
  if (MUTATIONS.has(key)) await saveCourt();
  return result;
}

// Forge resolver entry (Custom UI invoke()).
export async function handler(event) {
  // Local/test dispatch shape {key, payload} (Forge events carry `call`).
  if (event?.key && handlers[event.key] && !event.call) {
    return dispatch(event.key, event.payload ?? {});
  }
  const { default: Resolver } = await import('@forge/resolver');
  const resolver = new Resolver();
  for (const key of Object.keys(handlers)) {
    resolver.define(key, ({ payload }) => dispatch(key, payload ?? {}));
  }
  return resolver.getDefinitions()(event);
}

// Standalone Rovo action functions (manifest `action` modules point here).
// Payload = the action inputs; return facts only, never write.
export async function getRfiFacts(payload) {
  return dispatch('get-rfi-facts', payload ?? {});
}
export async function findPriorAnswersAction(payload) {
  return dispatch('find-prior-answers', payload ?? {});
}
export async function getEscalationList(payload) {
  return dispatch('get-escalation-list', payload ?? {});
}
