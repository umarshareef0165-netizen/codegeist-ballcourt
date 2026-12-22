import { invoke } from '@forge/bridge';

const HOLDERS = [
  { id: 'gc-pm', name: 'Sara Lindqvist', role: 'Project Manager', org: 'NorthBuild GC' },
  { id: 'arch-lead', name: 'David Okafor', role: 'Lead Architect', org: 'Studio Meridian' },
  { id: 'struct-eng', name: 'Priya Nair', role: 'Structural Engineer', org: 'FrameWorks Eng' },
  { id: 'mep-eng', name: 'Tomás Rivera', role: 'MEP Engineer', org: 'Volt & Flow' },
  { id: 'owner-rep', name: 'Grace Liu', role: 'Owner Representative', org: 'Harbor Health' },
];
const ACTOR = 'gc-pm';
let selectedId = 'RFI-103';
let state = null;

const $ = (id) => document.getElementById(id);
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const nowIso = () => new Date().toISOString();

function setStatus(msg, kind = '') {
  const el = $('status');
  el.textContent = msg;
  el.className = `status ${kind}`;
}

async function call(key, payload = {}) {
  return invoke(key, payload);
}

function gatePill(gate) {
  if (!gate) return '';
  return gate.ok
    ? '<span class="pill green">ready to close</span>'
    : `<span class="pill red">locked: ${esc(gate.missing.join(', '))}</span>`;
}

function render() {
  if (!state) return;
  const badge = $('chain-badge');
  badge.textContent = state.chain.ok
    ? `✓ chain verified · ${state.chain.receipts} receipts`
    : `✗ chain broken at #${state.chain.atSeq}`;
  badge.classList.toggle('bad', !state.chain.ok);

  $('board').querySelector('tbody').innerHTML = state.board.map((r) => `
    <tr data-id="${esc(r.id)}" class="${r.id === selectedId ? 'selected' : ''}">
      <td><b>${esc(r.id)}</b></td><td>${esc(r.title)}</td>
      <td>${esc(r.holder.name)}<br><small>${esc(r.holder.org)}</small></td>
      <td>${r.overdueDays > 0 ? `<span class="pill red">${r.overdueDays}d</span>` : '<span class="pill green">0d</span>'}</td>
      <td>${r.daysOpen}d</td><td>${r.daysWithHolder}d</td><td>${gatePill(r.gate)}</td>
    </tr>`).join('');
  for (const tr of $('board').querySelectorAll('tbody tr')) {
    tr.addEventListener('click', () => { selectedId = tr.dataset.id; render(); loadDetail(); });
  }

  $('leaderboard').innerHTML = state.leaderboard.map((h) =>
    `<li><b>${esc(h.holder.name)}</b> — ${h.open} open, ${h.overdue} overdue, ${h.totalOverdueDays} total overdue days</li>`).join('')
    || '<li>No open RFIs.</li>';
  $('escalations').innerHTML = state.escalations.map((r) =>
    `<li><b>${esc(r.id)}</b> ${r.overdueDays}d overdue — with ${esc(r.holder.name)}</li>`).join('')
    || '<li>Nothing overdue. 🎉</li>';
}

async function loadDetail() {
  try {
    const { rfi, gate, receipts } = await call('getRfi', { rfiId: selectedId });
    $('detail-title').textContent = `${rfi.id} — ${rfi.title}`;
    $('detail-body').innerHTML = `
      <p class="kv"><b>Project</b> ${esc(rfi.project)} · ${esc(rfi.discipline)} · <span class="pill grey">${esc(rfi.status)}</span></p>
      <p class="kv"><b>Ball in court</b> ${esc(rfi.holder.name)} (${esc(rfi.holder.role)}, ${esc(rfi.holder.org)}) since ${esc(rfi.holderSince.slice(0, 10))}</p>
      <p class="kv"><b>Created / due</b> ${esc(rfi.createdAt.slice(0, 10))} / ${esc(rfi.dueAt.slice(0, 10))}</p>
      <p class="kv"><b>Question</b> ${esc(rfi.question)}</p>
      <p class="kv"><b>Answer</b> ${rfi.answer ? esc(rfi.answer.text) : '<em>not answered yet</em>'}</p>
      <p class="kv"><b>Impact</b> ${rfi.impact ? `${esc(rfi.impact.disposition)} · $${esc(rfi.impact.costUsd)} · ${esc(rfi.impact.scheduleDays)} day(s)` : '<em>no disposition recorded</em>'}</p>`;
    $('gate-text').innerHTML = gate.ok
      ? '<span class="pill green">Gate open: answer + final impact on record.</span>'
      : `<span class="pill red">Gate locked — missing: ${esc(gate.missing.join(', '))}</span>`;
    $('receipts').innerHTML = receipts.map((r) =>
      `<li>#${r.seq} <b>${esc(r.type)}</b> by ${esc(r.actor)} at ${esc(r.at)}<br><code>${esc(r.hash.slice(0, 24))}…</code></li>`).join('');
    if (!$('prior-q').value) $('prior-q').value = rfi.question;
  } catch (e) {
    setStatus(`Could not load ${selectedId}: ${e.message || e}`, 'err');
  }
}

async function refresh(msg) {
  state = await call('getCourtBoard', { now: nowIso() });
  if (!state.board.some((r) => r.id === selectedId) && state.board.length) selectedId = state.board[0].id;
  render();
  await loadDetail();
  if (msg) setStatus(msg, 'ok');
}

async function act(fn, okMsg) {
  try { await fn(); await refresh(okMsg); }
  catch (e) { setStatus(e.message || String(e), 'err'); }
}

$('pass-to').innerHTML = HOLDERS.map((h) => `<option value="${h.id}">${esc(h.name)} — ${esc(h.role)}, ${esc(h.org)}</option>`).join('');

$('refresh-btn').addEventListener('click', () => act(async () => {}, 'Refreshed.'));
$('seed-btn').addEventListener('click', () => act(async () => {
  selectedId = 'RFI-103';
  await call('seedDemo', {});
}, 'Demo seed reset: 8 RFIs, chain re-verified.'));

$('pass-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  const to = HOLDERS.find((h) => h.id === $('pass-to').value);
  act(() => call('passBall', { rfiId: selectedId, to, reason: $('pass-reason').value, at: nowIso(), actor: ACTOR }),
    `Ball passed on ${selectedId}; receipt written.`);
});
$('answer-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  act(() => call('recordAnswer', { rfiId: selectedId, answer: $('answer-text').value, at: nowIso(), actor: ACTOR }),
    `Answer recorded on ${selectedId}.`);
});
$('impact-form').addEventListener('submit', (ev) => {
  ev.preventDefault();
  act(() => call('recordImpact', {
    rfiId: selectedId, disposition: $('impact-disposition').value,
    costUsd: Number($('impact-cost').value || 0), scheduleDays: Number($('impact-days').value || 0),
    note: $('impact-note').value, at: nowIso(), actor: ACTOR,
  }), `Impact disposition recorded on ${selectedId}.`);
});
$('close-btn').addEventListener('click', () =>
  act(() => call('closeRfi', { rfiId: selectedId, at: nowIso(), actor: ACTOR }),
    `${selectedId} closed — answer and final impact were both on record.`));

$('prior-form').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  try {
    const hits = await call('findPriorAnswers', { question: $('prior-q').value, excludeId: selectedId });
    $('prior-results').innerHTML = hits.length ? hits.map((h) => `
      <div class="prior"><b>${esc(h.id)}</b> · score ${esc(h.score)} · ${esc(h.title)}<br>${esc(h.answer)}</div>`).join('')
      : '<p>No prior answered RFI matches. BallCourt never invents one.</p>';
  } catch (e) { setStatus(e.message || String(e), 'err'); }
});

$('export-md-btn').addEventListener('click', async () => {
  try { $('export-out').value = await call('exportMarkdown', { rfiId: selectedId }); }
  catch (e) { setStatus(e.message || String(e), 'err'); }
});
$('export-csv-btn').addEventListener('click', async () => {
  try { $('export-out').value = await call('exportCsv', {}); }
  catch (e) { setStatus(e.message || String(e), 'err'); }
});

refresh().catch((e) => setStatus(`Load failed: ${e.message || e}`, 'err'));
