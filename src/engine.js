// BallCourt core engine — deterministic, dependency-free, zero LLM cost.
//
// One holder, one clock, one hash-chained receipt per construction RFI.
// An RFI can close ONLY when both (a) an answer and (b) a final
// cost/schedule impact disposition are on the receipt chain.
//
// Determinism contract: given the same inputs (including explicit `at`
// timestamps), every hash, ranking and score is byte-identical across runs
// and machines. No Date.now(), no Math.random() anywhere in this file —
// callers pass time in. That is what makes the receipt chain auditable.
import { createHash } from 'node:crypto';

export const GENESIS_HASH = '0'.repeat(64);
export const FINAL_IMPACT_DISPOSITIONS = ['no-impact', 'accepted', 'rejected'];
export const IMPACT_DISPOSITIONS = [...FINAL_IMPACT_DISPOSITIONS, 'pending-change-order'];
const DAY_MS = 86_400_000;

// ---------- canonicalisation + hashing ----------

/** Stable JSON: object keys sorted recursively, arrays kept in order. */
export function canonical(value) {
  if (value === null || typeof value !== 'object') return JSON.stringify(value);
  if (Array.isArray(value)) return '[' + value.map(canonical).join(',') + ']';
  const keys = Object.keys(value).sort();
  return '{' + keys.map((k) => JSON.stringify(k) + ':' + canonical(value[k])).join(',') + '}';
}

export function sha256(text) {
  return createHash('sha256').update(text, 'utf8').digest('hex');
}

function requireIso(at, field = 'at') {
  if (typeof at !== 'string' || Number.isNaN(Date.parse(at))) {
    throw new Error(`${field} must be an ISO timestamp string, got: ${at}`);
  }
  return new Date(at).toISOString();
}

function requireNonEmpty(value, field) {
  if (typeof value !== 'string' || value.trim() === '') {
    throw new Error(`${field} is required and must be non-empty`);
  }
  return value.trim();
}

function requireHolder(holder, field = 'holder') {
  if (!holder || typeof holder !== 'object') throw new Error(`${field} is required`);
  return {
    id: requireNonEmpty(holder.id, `${field}.id`),
    name: requireNonEmpty(holder.name, `${field}.name`),
    role: requireNonEmpty(holder.role, `${field}.role`),
    org: requireNonEmpty(holder.org, `${field}.org`),
  };
}

// ---------- court state ----------

/** A court is the full ledger: RFIs plus one global receipt chain. */
export function createCourt() {
  return { rfis: {}, order: [], receipts: [] };
}

function appendReceipt(court, { rfiId, type, actor, at, payload }) {
  const prevHash = court.receipts.length
    ? court.receipts[court.receipts.length - 1].hash
    : GENESIS_HASH;
  const body = {
    seq: court.receipts.length + 1,
    rfiId,
    type,
    actor: requireNonEmpty(actor, 'actor'),
    at: requireIso(at),
    payload,
    prevHash,
  };
  const receipt = { ...body, hash: sha256(canonical(body)) };
  court.receipts.push(receipt);
  return receipt;
}

function getRfi(court, rfiId) {
  const rfi = court.rfis[rfiId];
  if (!rfi) throw new Error(`unknown RFI: ${rfiId}`);
  return rfi;
}

// ---------- RFI lifecycle ----------

export function createRFI(court, input) {
  const id = requireNonEmpty(input.id, 'id');
  if (court.rfis[id]) throw new Error(`duplicate RFI id: ${id}`);
  const createdAt = requireIso(input.createdAt, 'createdAt');
  const dueAt = requireIso(input.dueAt, 'dueAt');
  if (Date.parse(dueAt) < Date.parse(createdAt)) throw new Error('dueAt must be >= createdAt');
  const rfi = {
    id,
    project: requireNonEmpty(input.project, 'project'),
    title: requireNonEmpty(input.title, 'title'),
    question: requireNonEmpty(input.question, 'question'),
    discipline: requireNonEmpty(input.discipline, 'discipline'),
    requester: requireHolder(input.requester, 'requester'),
    holder: requireHolder(input.holder),
    holderSince: createdAt,
    createdAt,
    dueAt,
    status: 'open', // open -> answered -> closed (closed only via the gate)
    answer: null,
    impact: null,
    closedAt: null,
    passes: 0,
  };
  court.rfis[id] = rfi;
  court.order.push(id);
  appendReceipt(court, {
    rfiId: id, type: 'CREATED', actor: rfi.requester.id, at: createdAt,
    payload: { title: rfi.title, discipline: rfi.discipline, holder: rfi.holder.id, dueAt },
  });
  return rfi;
}

/** Pass the ball: exactly one holder at all times, holder clock restarts. */
export function passBall(court, rfiId, { to, at, actor, reason }) {
  const rfi = getRfi(court, rfiId);
  if (rfi.status === 'closed') throw new Error(`RFI ${rfiId} is closed; the ball cannot move`);
  const next = requireHolder(to, 'to');
  if (next.id === rfi.holder.id) throw new Error(`RFI ${rfiId} is already with ${next.id}`);
  const from = rfi.holder;
  const atIso = requireIso(at);
  rfi.holder = next;
  rfi.holderSince = atIso;
  rfi.passes += 1;
  return appendReceipt(court, {
    rfiId, type: 'PASSED', actor: actor ?? from.id, at: atIso,
    payload: { from: from.id, to: next.id, reason: requireNonEmpty(reason, 'reason') },
  });
}

export function recordAnswer(court, rfiId, { answer, at, actor }) {
  const rfi = getRfi(court, rfiId);
  if (rfi.status === 'closed') throw new Error(`RFI ${rfiId} is closed; answers are frozen`);
  const text = requireNonEmpty(answer, 'answer');
  const atIso = requireIso(at);
  rfi.answer = { text, by: requireNonEmpty(actor, 'actor'), at: atIso };
  if (rfi.status === 'open') rfi.status = 'answered';
  return appendReceipt(court, {
    rfiId, type: 'ANSWERED', actor, at: atIso,
    payload: { answerHash: sha256(text) },
  });
}

/**
 * Record cost/schedule impact. `pending-change-order` is recorded but is
 * NOT a final disposition, so it does not unlock the close gate.
 */
export function recordImpact(court, rfiId, { disposition, costUsd = 0, scheduleDays = 0, note = '', at, actor }) {
  const rfi = getRfi(court, rfiId);
  if (rfi.status === 'closed') throw new Error(`RFI ${rfiId} is closed; impact is frozen`);
  if (!IMPACT_DISPOSITIONS.includes(disposition)) {
    throw new Error(`disposition must be one of ${IMPACT_DISPOSITIONS.join(', ')}`);
  }
  if (!Number.isFinite(costUsd) || !Number.isFinite(scheduleDays)) {
    throw new Error('costUsd and scheduleDays must be finite numbers');
  }
  const atIso = requireIso(at);
  rfi.impact = {
    disposition, costUsd, scheduleDays,
    note: typeof note === 'string' ? note.trim() : '',
    by: requireNonEmpty(actor, 'actor'), at: atIso,
  };
  return appendReceipt(court, {
    rfiId, type: 'IMPACT_DISPOSITION', actor, at: atIso,
    payload: { disposition, costUsd, scheduleDays },
  });
}

/** The close gate: answer AND final impact disposition, both on record. */
export function canClose(court, rfiId) {
  const rfi = getRfi(court, rfiId);
  const missing = [];
  if (rfi.status === 'closed') missing.push('already-closed');
  if (!rfi.answer) missing.push('answer');
  if (!rfi.impact) missing.push('impact-disposition');
  else if (!FINAL_IMPACT_DISPOSITIONS.includes(rfi.impact.disposition)) {
    missing.push('final-impact-disposition');
  }
  return { ok: missing.length === 0, missing };
}

export function closeRFI(court, rfiId, { at, actor }) {
  const gate = canClose(court, rfiId);
  if (!gate.ok) {
    throw new Error(`RFI ${rfiId} cannot close; missing: ${gate.missing.join(', ')}`);
  }
  const rfi = getRfi(court, rfiId);
  const atIso = requireIso(at);
  rfi.status = 'closed';
  rfi.closedAt = atIso;
  return appendReceipt(court, {
    rfiId, type: 'CLOSED', actor, at: atIso,
    payload: {
      answerHash: sha256(rfi.answer.text),
      disposition: rfi.impact.disposition,
      costUsd: rfi.impact.costUsd,
      scheduleDays: rfi.impact.scheduleDays,
    },
  });
}

// ---------- chain verification ----------

/** Recompute every hash and link. Any edited receipt breaks the chain. */
export function verifyChain(court) {
  let prevHash = GENESIS_HASH;
  for (const [i, receipt] of court.receipts.entries()) {
    const { hash, ...body } = receipt;
    if (body.seq !== i + 1) return { ok: false, atSeq: receipt.seq, reason: 'sequence gap' };
    if (body.prevHash !== prevHash) return { ok: false, atSeq: receipt.seq, reason: 'prevHash mismatch' };
    if (sha256(canonical(body)) !== hash) return { ok: false, atSeq: receipt.seq, reason: 'hash mismatch (tampered receipt)' };
    prevHash = hash;
  }
  return { ok: true, receipts: court.receipts.length, headHash: prevHash };
}

export function receiptsFor(court, rfiId) {
  getRfi(court, rfiId);
  return court.receipts.filter((r) => r.rfiId === rfiId);
}

// ---------- aging, board, leaderboard ----------

const daysBetween = (fromIso, toIso) =>
  Math.max(0, Math.floor((Date.parse(toIso) - Date.parse(fromIso)) / DAY_MS));

export function agingBucket(daysOpen) {
  if (daysOpen <= 3) return '0-3';
  if (daysOpen <= 7) return '4-7';
  if (daysOpen <= 14) return '8-14';
  return '15+';
}

/** One row per RFI with both clocks: total age and time with current holder. */
export function agingReport(court, now) {
  const nowIso = requireIso(now, 'now');
  return court.order.map((id) => {
    const rfi = court.rfis[id];
    const end = rfi.closedAt ?? nowIso;
    const daysOpen = daysBetween(rfi.createdAt, end);
    const overdueDays = rfi.status === 'closed' ? 0 : daysBetween(rfi.dueAt, nowIso);
    return {
      id, title: rfi.title, status: rfi.status, discipline: rfi.discipline,
      holder: rfi.holder, daysOpen,
      daysWithHolder: daysBetween(rfi.holderSince, end),
      overdueDays, bucket: agingBucket(daysOpen),
      gate: rfi.status === 'closed' ? { ok: true, missing: [] } : canClose(court, id),
    };
  });
}

/**
 * Court Board order: most overdue first, then oldest with current holder,
 * then id — a total order, so the board never shuffles between refreshes.
 */
export function courtBoard(court, now) {
  return agingReport(court, now)
    .filter((row) => row.status !== 'closed')
    .sort((a, b) =>
      b.overdueDays - a.overdueDays ||
      b.daysWithHolder - a.daysWithHolder ||
      b.daysOpen - a.daysOpen ||
      a.id.localeCompare(b.id));
}

/** Who is holding the ball, how much, and how late — worst first. */
export function holderLeaderboard(court, now) {
  const byHolder = new Map();
  for (const row of agingReport(court, now)) {
    if (row.status === 'closed') continue;
    const entry = byHolder.get(row.holder.id) ?? {
      holder: row.holder, open: 0, overdue: 0, totalOverdueDays: 0, oldestDaysOpen: 0,
    };
    entry.open += 1;
    if (row.overdueDays > 0) entry.overdue += 1;
    entry.totalOverdueDays += row.overdueDays;
    entry.oldestDaysOpen = Math.max(entry.oldestDaysOpen, row.daysOpen);
    byHolder.set(row.holder.id, entry);
  }
  return [...byHolder.values()].sort((a, b) =>
    b.totalOverdueDays - a.totalOverdueDays ||
    b.overdue - a.overdue ||
    b.open - a.open ||
    a.holder.id.localeCompare(b.holder.id));
}

/** Daily escalation list: open RFIs overdue by at least `minOverdueDays`. */
export function escalationList(court, now, minOverdueDays = 1) {
  return courtBoard(court, now).filter((row) => row.overdueDays >= minOverdueDays);
}

// ---------- TF-IDF prior-answer finder (deterministic, no LLM) ----------

const STOPWORDS = new Set(
  ('a an the and or of to in on for with at by from is are was were be been ' +
   'this that it as per vs we you i do does did can could should would will ' +
   'please confirm clarify advise provide need required').split(' '));

export function tokenize(text) {
  return String(text).toLowerCase().match(/[a-z0-9]+/g)?.filter(
    (t) => t.length > 2 && !STOPWORDS.has(t)) ?? [];
}

/**
 * Rank previously answered RFIs against a new question by TF-IDF cosine.
 * Only RFIs with a recorded answer are candidates — BallCourt never
 * suggests an answer nobody actually gave. Ties break by RFI id.
 */
export function findPriorAnswers(court, query, { topK = 3, excludeId = null } = {}) {
  const candidates = court.order
    .map((id) => court.rfis[id])
    .filter((rfi) => rfi.answer && rfi.id !== excludeId);
  if (!candidates.length) return [];

  const docs = candidates.map((rfi) =>
    tokenize(`${rfi.title} ${rfi.question} ${rfi.answer.text}`));
  const df = new Map();
  for (const doc of docs) for (const term of new Set(doc)) df.set(term, (df.get(term) ?? 0) + 1);
  const idf = (term) => Math.log((1 + candidates.length) / (1 + (df.get(term) ?? 0))) + 1;

  const vectorize = (tokens) => {
    const vec = new Map();
    for (const t of tokens) vec.set(t, (vec.get(t) ?? 0) + 1);
    for (const [t, tf] of vec) vec.set(t, (1 + Math.log(tf)) * idf(t));
    return vec;
  };
  const norm = (vec) => Math.sqrt([...vec.values()].reduce((s, v) => s + v * v, 0));

  const queryVec = vectorize(tokenize(query));
  const queryNorm = norm(queryVec);
  if (queryNorm === 0) return [];

  return candidates
    .map((rfi, i) => {
      const docVec = vectorize(docs[i]);
      let dot = 0;
      for (const [term, weight] of queryVec) dot += weight * (docVec.get(term) ?? 0);
      const score = dot / (queryNorm * (norm(docVec) || 1));
      return {
        id: rfi.id, title: rfi.title, status: rfi.status,
        answer: rfi.answer.text, disposition: rfi.impact?.disposition ?? null,
        score: Math.round(score * 1e6) / 1e6,
      };
    })
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score || a.id.localeCompare(b.id))
    .slice(0, topK);
}

// ---------- exports (delay-claim evidence pack) ----------

const csvCell = (value) => {
  const s = String(value ?? '');
  return /[",\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s;
};

export function exportReceiptsCsv(court) {
  const rows = [['seq', 'rfi_id', 'type', 'actor', 'at', 'prev_hash', 'hash', 'payload']];
  for (const r of court.receipts) {
    rows.push([r.seq, r.rfiId, r.type, r.actor, r.at, r.prevHash, r.hash, canonical(r.payload)]);
  }
  return rows.map((row) => row.map(csvCell).join(',')).join('\n') + '\n';
}

/** Confluence-ready markdown receipt pack for one RFI. */
export function exportRfiMarkdown(court, rfiId) {
  const rfi = getRfi(court, rfiId);
  const lines = [
    `## ${rfi.id} — ${rfi.title}`,
    '',
    `- Project: ${rfi.project} · Discipline: ${rfi.discipline} · Status: **${rfi.status}**`,
    `- Ball in court: **${rfi.holder.name}** (${rfi.holder.role}, ${rfi.holder.org}) since ${rfi.holderSince}`,
    `- Created: ${rfi.createdAt} · Due: ${rfi.dueAt}${rfi.closedAt ? ` · Closed: ${rfi.closedAt}` : ''}`,
    `- Question: ${rfi.question}`,
    `- Answer: ${rfi.answer ? rfi.answer.text : '_not answered yet_'}`,
    `- Impact: ${rfi.impact
      ? `${rfi.impact.disposition} · $${rfi.impact.costUsd} · ${rfi.impact.scheduleDays} day(s)${rfi.impact.note ? ` · ${rfi.impact.note}` : ''}`
      : '_no disposition recorded — close gate locked_'}`,
    '',
    '| # | Event | Actor | At | Receipt hash |',
    '|---|-------|-------|----|--------------|',
    ...receiptsFor(court, rfiId).map(
      (r) => `| ${r.seq} | ${r.type} | ${r.actor} | ${r.at} | \`${r.hash.slice(0, 16)}…\` |`),
    '',
  ];
  return lines.join('\n');
}
