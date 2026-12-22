// 1-click seed: 8 realistic construction RFIs on a fixed timeline.
// Fixed timestamps => identical receipt hashes on every install (demo-safe).
// States covered on purpose: closed (x2, prior-answer corpus), answered but
// gate-locked (no impact / pending change order), impact recorded but no
// answer, and open/overdue across three holders for the Court Board.
import { createCourt, createRFI, passBall, recordAnswer, recordImpact, closeRFI } from './engine.js';

export const SEED_NOW = '2026-12-21T09:00:00.000Z';

const GC = { id: 'gc-pm', name: 'Sara Lindqvist', role: 'Project Manager', org: 'NorthBuild GC' };
const ARCH = { id: 'arch-lead', name: 'David Okafor', role: 'Lead Architect', org: 'Studio Meridian' };
const STRUCT = { id: 'struct-eng', name: 'Priya Nair', role: 'Structural Engineer', org: 'FrameWorks Eng' };
const MEP = { id: 'mep-eng', name: 'Tomás Rivera', role: 'MEP Engineer', org: 'Volt & Flow' };
const OWNER = { id: 'owner-rep', name: 'Grace Liu', role: 'Owner Representative', org: 'Harbor Health' };

export function seedCourt() {
  const court = createCourt();
  const project = 'Harbor Clinic — Tower B';

  // RFI-101: closed, prior-answer corpus (fire damper / slab penetration)
  createRFI(court, {
    id: 'RFI-101', project, discipline: 'Fire Protection',
    title: 'Fire damper rating at Level 4 slab penetration',
    question: 'Duct crossing the Level 4 slab penetration near grid C-7: is a 2-hour fire damper required, and which firestop system applies at the slab edge?',
    requester: GC, holder: MEP,
    createdAt: '2026-11-24T09:00:00.000Z', dueAt: '2026-12-01T09:00:00.000Z',
  });
  recordAnswer(court, 'RFI-101', {
    answer: 'Yes — 2-hour combination fire/smoke damper at the slab penetration, firestop system UL C-AJ-3090 at the slab edge. Coordinate access panel on the corridor side.',
    at: '2026-11-28T15:30:00.000Z', actor: MEP.id,
  });
  recordImpact(court, 'RFI-101', {
    disposition: 'accepted', costUsd: 4200, scheduleDays: 0,
    note: 'Damper + access panel, absorbed in MEP allowance.',
    at: '2026-11-29T10:00:00.000Z', actor: GC.id,
  });
  closeRFI(court, 'RFI-101', { at: '2026-11-29T11:00:00.000Z', actor: GC.id });

  // RFI-102: closed, prior-answer corpus (curtain wall anchor)
  createRFI(court, {
    id: 'RFI-102', project, discipline: 'Facade',
    title: 'Curtain wall anchor embed tolerance at slab edge',
    question: 'Embed plates at the Level 6 slab edge are up to 25 mm out of position. Can the curtain wall anchor bracket absorb this tolerance or must embeds be re-drilled?',
    requester: GC, holder: STRUCT,
    createdAt: '2026-11-26T09:00:00.000Z', dueAt: '2026-12-03T09:00:00.000Z',
  });
  passBall(court, 'RFI-102', {
    to: ARCH, at: '2026-11-27T09:00:00.000Z', actor: STRUCT.id,
    reason: 'Bracket is architectural scope; structure confirms slab edge capacity.',
  });
  recordAnswer(court, 'RFI-102', {
    answer: 'Slotted bracket absorbs ±30 mm; no re-drilling. Shim pack max 12 mm, torque per spec 05 12 00.',
    at: '2026-12-02T14:00:00.000Z', actor: ARCH.id,
  });
  recordImpact(court, 'RFI-102', {
    disposition: 'no-impact', costUsd: 0, scheduleDays: 0,
    at: '2026-12-02T16:00:00.000Z', actor: GC.id,
  });
  closeRFI(court, 'RFI-102', { at: '2026-12-02T16:30:00.000Z', actor: GC.id });

  // RFI-103: answered, NO impact disposition -> close gate locked (demo star)
  createRFI(court, {
    id: 'RFI-103', project, discipline: 'Fire Protection',
    title: 'Fire damper access at Level 5 riser penetration',
    question: 'Same slab penetration condition as Level 4 at the Level 5 riser: confirm fire damper rating and firestop at the slab edge, plus access panel location.',
    requester: GC, holder: MEP,
    createdAt: '2026-12-08T09:00:00.000Z', dueAt: '2026-12-15T09:00:00.000Z',
  });
  recordAnswer(court, 'RFI-103', {
    answer: 'Same as RFI-101: 2-hour combination fire/smoke damper, UL C-AJ-3090 firestop. Access from shaft side this time.',
    at: '2026-12-12T13:00:00.000Z', actor: MEP.id,
  });
  // deliberately no impact yet

  // RFI-104: answered + pending change order -> still gate-locked
  createRFI(court, {
    id: 'RFI-104', project, discipline: 'Electrical',
    title: 'Generator fuel tank relocation for ambulance bay',
    question: 'Owner request: relocate the emergency generator day tank to clear the ambulance turning radius. Confirm code separation distance and vent routing.',
    requester: OWNER, holder: MEP,
    createdAt: '2026-12-04T09:00:00.000Z', dueAt: '2026-12-11T09:00:00.000Z',
  });
  recordAnswer(court, 'RFI-104', {
    answer: 'Relocation feasible: 7.5 m separation maintained, vent rerouted via shaft S2. Structural pad redesign required.',
    at: '2026-12-09T17:00:00.000Z', actor: MEP.id,
  });
  recordImpact(court, 'RFI-104', {
    disposition: 'pending-change-order', costUsd: 38500, scheduleDays: 6,
    note: 'CO-017 drafted, awaiting owner signature.',
    at: '2026-12-10T10:00:00.000Z', actor: GC.id,
  });

  // RFI-105: impact recorded, NO answer -> gate locked the other way
  createRFI(court, {
    id: 'RFI-105', project, discipline: 'Structural',
    title: 'Transfer beam camber vs. partition head detail',
    question: 'Predicted camber on transfer beam TB-2 is 18 mm; partition head track allows 10 mm deflection. Which detail governs at the clinic corridor?',
    requester: ARCH, holder: STRUCT,
    createdAt: '2026-12-10T09:00:00.000Z', dueAt: '2026-12-17T09:00:00.000Z',
  });
  recordImpact(court, 'RFI-105', {
    disposition: 'accepted', costUsd: 9600, scheduleDays: 2,
    note: 'Slip-track upgrade priced if camber confirmed.',
    at: '2026-12-14T10:00:00.000Z', actor: GC.id,
  });

  // RFI-106: open, most overdue, passed twice (holder clock story)
  createRFI(court, {
    id: 'RFI-106', project, discipline: 'Architectural',
    title: 'MRI suite shielding door swing conflict',
    question: 'Shielding door SD-3 swings into the patient transfer path. Can the door be reversed without breaking the RF shielding continuity at the frame?',
    requester: GC, holder: ARCH,
    createdAt: '2026-11-30T09:00:00.000Z', dueAt: '2026-12-07T09:00:00.000Z',
  });
  passBall(court, 'RFI-106', {
    to: OWNER, at: '2026-12-05T09:00:00.000Z', actor: ARCH.id,
    reason: 'Clinical workflow decision needed before detail change.',
  });
  passBall(court, 'RFI-106', {
    to: ARCH, at: '2026-12-12T09:00:00.000Z', actor: OWNER.id,
    reason: 'Owner accepts reversed swing; architect to confirm shielding detail.',
  });

  // RFI-107: open, overdue, owner-held (leaderboard variety)
  createRFI(court, {
    id: 'RFI-107', project, discipline: 'Medical Equipment',
    title: 'CT scanner floor loading confirmation',
    question: 'Vendor updated CT gantry weight to 4,850 kg. Confirm Level 2 slab capacity and whether the equipment pad needs thickening.',
    requester: GC, holder: OWNER,
    createdAt: '2026-12-06T09:00:00.000Z', dueAt: '2026-12-13T09:00:00.000Z',
  });

  // RFI-108: open, not yet due (board is not all red)
  createRFI(court, {
    id: 'RFI-108', project, discipline: 'Plumbing',
    title: 'Medical gas outlet count in recovery bays',
    question: 'Drawings show 3 outlets per recovery bay, spec section 22 62 00 requires 4. Which governs for procurement?',
    requester: GC, holder: MEP,
    createdAt: '2026-12-18T09:00:00.000Z', dueAt: '2026-12-28T09:00:00.000Z',
  });

  return court;
}
