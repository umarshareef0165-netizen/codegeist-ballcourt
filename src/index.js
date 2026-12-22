// Forge backend for BallCourt.
//
// Persistence: Forge storage (key-value) when running on Forge; an
// in-memory court otherwise (local tests / demo). The deterministic
// engine in ./engine.js does all RFI logic; this file is only the
// storage + resolver adapter.
import { seedCourt } from './seed.js';
import {
  passBall, recordAnswer, recordImpact, closeRFI, canClose,
  courtBoard, holderLeaderboard, escalationList, verifyChain,
  receiptsFor, exportReceiptsCsv, exportRfiMarkdown, findPriorAnswers,
} from './engine.js';

const STORAGE_KEY = 'ballcourt-court-v1';
const MUTATIONS = new Set(['passBall', 'recordAnswer', 'recordImpact', 'closeRfi', 'seedDemo']);

let court = null;
let storage = null;
let storageTried = false;

async function getStorage() {
  if (storageTried) return storage;
  storageTried = true;
  try {
    const api = await import('@forge/api');
    storage = api.storage ?? api.default?.storage ?? null;
  } catch {
    storage = null; // not on Forge (tests) — in-memory only
  }
  return storage;
}

async function loadCourt() {
  if (court) return court;
  const store = await getStorage();
  if (store) {
    try {
      const saved = await store.get(STORAGE_KEY);
      if (saved && saved.rfis) { court = saved; return court; }
    } catch { /* fall through to seed */ }
  }
  court = seedCourt();
  await saveCourt();
  return court;
}

async function saveCourt() {
  const store = await getStorage();
  if (!store || !court) return;
  try { await store.set(STORAGE_KEY, court); } catch { /* keep in-memory */ }
}

function now(p) {
  // Timestamps are inputs for determinism; default to wall clock only at
  // the adapter edge when the caller does not supply one.
  return p?.now ?? new Date().toISOString();
}

const handlers = {
  getBoard: (p) => ({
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
  const mod = await import('@forge/resolver');
  const Resolver = mod.default?.default ?? mod.default;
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


handlers.getCourtBoard = handlers.getBoard;
