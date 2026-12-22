// Turns the learner's choices into a checked design. Pure logic, shared by the lessons, the build plan and the tests.
import { FRAMES, MOTORS, ESCS, PROPS, LAYOUTS, AVIONICS, PROP_SET_PRICE, avionicsFor } from '../js/data/components.js';
import { analyze } from '../js/physics/analysis.js';
import { runChecks, loadedMax } from '../js/physics/checks.js';
import { tablesFor } from '../js/physics/propulsion.js';
import { incompat } from '../js/compat.js';
import { autoAdapter } from '../js/ui/panels.js';
import { CHECK_HELP } from '../js/learn/content.js';
import { SETS, COURSE_FRAMES, BOARDS, partLabel } from './data.js';

export const JOBS = {
  learn: { name: 'Learn to fly', line: 'Light and simple. Nothing on board but the drone itself.', payload: 0, minutes: 10 },
  camera: { name: 'Take photos and video', line: 'Carries a small action camera and mount.', payload: 200, minutes: 12 },
  survey: { name: 'Map a field', line: 'Carries a mapping camera and needs time in the air.', payload: 500, minutes: 15 },
  carry: { name: 'Carry a load', line: 'Lifts a one-kilogram box. This needs a bigger drone.', payload: 1000, minutes: 12 },
};

export const evaluate = (build) => {
  const a = analyze(build);
  const op = loadedMax(a);
  const m = {
    kg: a.mp.mass, lift: a.max.tw, liftKg: a.max.thrustN / 9.80665, hover: a.hover.throttleMax, minutes: a.endurance.time_s / 60,
    motorA: op.current, totalA: op.current * a.rotors.length, hoverA: a.hover.current, cost: cost(a),
  };
  return { a, m, checks: runChecks(a).map((c) => (SOFT(c, m, a.r) ? { ...c, level: 'pass' } : LEGAL(c) ? { ...c, level: 'warn' } : c)) };
};

// The workbench also flags a motor that runs close to its rating. For a beginner, inside the rating is a pass.
const SOFT = (c, m, r) => c.id === 'motorI' && c.level === 'warn' && m.motorA <= r.motor.iCont;

// Whether Remote ID is needed depends on the country, so the lessons advise it and do not block the design.
const LEGAL = (c) => c.id === 'rid' && c.level === 'fail';

// List prices, plus an estimate for the battery (about $0.80 per watt-hour).
export function partsList(a) {
  const { r, build } = a, n = a.rotors.length, rows = [];
  const add = (slot, role, name, qty, price, src, est = false) => rows.push({ slot, role, name, qty, total: price == null ? null : price * qty, src, est });
  add('frame', 'Frame', r.frame.name, 1, r.frame.price, r.frame.src);
  add('motor', 'Motor', partLabel(r.motor.id), n, r.motor.price, r.motor.src, r.motor.unverified?.includes('price'));
  add('prop', 'Propeller pair', `${partLabel(r.prop.id)}, ${r.prop.d}-inch`, Math.ceil(n / 2), PROP_SET_PRICE[r.prop.id] ?? null, r.prop.src);
  if (r.adapter?.price) add('prop', 'Propeller adapter', r.adapter.id, n, r.adapter.price, r.adapter.src);
  add('esc', 'Speed controller', partLabel(r.esc.id), n, r.esc.price, r.esc.src, r.esc.unverified?.includes('price'));
  add('battery', 'Battery', `${r.pack.S}S ${build.battery.capacity} mAh LiPo`, r.pack.P, r.pack.Wh * 0.8 / r.pack.P, '', true);
  add('pdb', 'Power board', r.pdb.name, 1, r.pdb.price, r.pdb.src, r.pdb.unverified?.includes('price'));
  for (const [id, on] of Object.entries(build.avionics)) if (on) {
    const p = avionicsFor(build, id); if (p.price !== 0) add(id, ROLE[id] || 'Accessory', p.name, 1, p.price, p.src, p.unverified?.includes('price'));
  }
  return rows;
}
const cost = (a) => partsList(a).reduce((s, r) => s + (r.total || 0), 0);

export const ROLE = {
  frame: 'Frame', gear: 'Landing gear', motor: 'Motors', prop: 'Propellers', esc: 'Speed controllers', battery: 'Battery', pdb: 'Power board',
  cube: 'Flight controller', here4: 'GPS and compass', gpsmast: 'GPS mast', rx: 'Radio receiver', sik: 'Telemetry radio', cubeid: 'Remote ID',
  ruko: 'Remote ID', ubec: 'Voltage regulator', rail: 'Payload rail', payload: 'Payload',
};

export function withJob(build, jobId) {
  const job = JOBS[jobId], b = structuredClone(build);
  b.payload = { ...b.payload, mass_g: job.payload, size: job.payload > 600 ? [150, 90, 150] : [80, 60, 80], offset: [0, job.payload > 600 ? -122 : -107, 0] };
  b.mission = { ...b.mission, payload_g: job.payload, endurance_min: job.minutes };
  return b;
}
export const withFrame = (frameId, jobId) => withJob(SETS[frameId](), jobId);

export const hasRemoteId = (b) => !!(b.avionics.ruko || b.avionics.cubeid);

// Swap a part, then fix the small hardware that follows from it (blade screws, adapter).
export function withPart(build, kind, id) {
  const b = structuredClone(build);
  if (kind === 'prop') { b.propId = id; b.bladeScrew = id === 'T1045' ? 'lock' : PROPS[id].d <= 12.5 ? 'M3' : 'M4'; }
  if (kind === 'motor') b.motorId = id;
  if (kind === 'esc') b.escId = id;
  if (kind === 'board') { b.pdb = id; const kit = id === 'pm02', rid = hasRemoteId(b); b.avionics.ruko = kit && rid ? 1 : 0; b.avionics.cubeid = !kit && rid ? 1 : 0; }
  autoAdapter(b, true);
  return b;
}

// Largest propeller that keeps a 5% gap to its neighbour and stays off the centre plate.
const tipLimit = (f) => Math.sin(Math.PI / LAYOUTS[f.layout].arms) * f.wheelbase / 1.05 / 25.4;
const hubLimit = (f) => (f.wheelbase - f.hubDia) / 25.4;
export const maxPropIn = (frameId) => { const f = FRAMES[frameId]; return Math.min(tipLimit(f), hubLimit(f)); };

// Options for one part, each with its result on this drone and a plain reason when it does not work.
export function options(kind, build) {
  const list = {
    frame: () => COURSE_FRAMES.map((id) => FRAMES[id]),
    prop: () => Object.values(PROPS).filter((p) => p.blades === 2 && p.d < 24).sort((x, y) => x.d - y.d),
    motor: () => Object.values(MOTORS).filter((m) => (m.minPropIn || 0) < 24),
    esc: () => Object.values(ESCS).sort((x, y) => x.iCont - y.iCont),
    board: () => Object.keys(BOARDS).map((id) => ({ id, ...BOARDS[id] })),
  }[kind]();
  const all = list.map((part) => {
    if (kind === 'frame') return { id: part.id, part };
    const b = withPart(build, kind, part.id), res = evaluate(b);
    return { id: part.id, part, build: b, ...res, why: reasonAgainst(kind, part, b, res) };
  });
  return kind === 'motor' ? all.sort((x, y) => !!x.why - !!y.why) : all; // motors that work come first
}
function reasonAgainst(kind, p, b, { m, checks, a }) {
  const f = FRAMES[b.frameId], motor = MOTORS[b.motorId], prop = PROPS[b.propId], S = b.battery.cells;
  const failed = (id) => checks.some((c) => c.id === id && c.level === 'fail');
  if (kind === 'prop') {
    if (p.d > tipLimit(f)) return `The blades would hit each other. This frame takes up to ${Math.floor(maxPropIn(b.frameId) * 2) / 2} inches.`;
    if (p.d > hubLimit(f)) return 'The blades would reach over the centre plate and hit the electronics.';
    return '';
  }
  if (kind === 'motor') {
    if (prop.d > p.maxPropIn) return `Too small to turn a ${prop.d}-inch propeller. It would overheat.`;
    if (p.minPropIn && prop.d < p.minPropIn) return `Made for propellers of ${p.minPropIn} inches and up.`;
    if (!tablesFor(p.id, prop.id).length) return `There is no test data for this motor with a ${prop.d}-inch propeller, so its lift would be a guess.`;
    if (S < p.cells[0] || S > p.cells[1]) return `Needs a ${p.cells[0]}S to ${p.cells[1]}S battery. Yours is ${S}S.`;
    if (m.lift < 1.6) return `Only lifts ${m.lift.toFixed(1)} times the drone’s weight. Look for about 2.`;
    if (m.motorA > motor.iCont) return `Would draw ${m.motorA.toFixed(0)} A at full throttle. It is rated for ${motor.iCont} A.`;
  }
  if (kind === 'esc') {
    if (S < p.cells[0] || S > p.cells[1]) return `Rated for ${p.cells[0]}S to ${p.cells[1]}S. Your battery is ${S}S.`;
    if (m.motorA > p.iCont) return `Too small. Each motor can pull ${m.motorA.toFixed(0)} A and this one handles ${p.iCont} A.`;
    if (m.motorA > p.iCont * 0.85) return `No headroom. ${m.motorA.toFixed(0)} A of ${p.iCont} A leaves it running hot.`;
  }
  if (kind === 'board') {
    if (failed('pdb')) return `Too small. Your motors can draw ${m.totalA.toFixed(0)} A together and it handles ${a.r.pdb.iCont} A.`;
    if (failed('xt60')) return `Its battery plug is made for ${a.r.pdb.connectorA} A. Your drone pulls ${m.hoverA.toFixed(0)} A just to hover.`;
  }
  if ((kind === 'esc' || kind === 'board') && failed('mtow')) return `Too heavy. With this the drone weighs ${m.kg.toFixed(2)} kg and the frame takes ${+(f.mtow_g / 1000).toFixed(2)} kg.`;
  return '';
}

// Problems worth showing a beginner, in plain words.
export const PLAIN = {
  tw: 'Not enough spare lift', hover: 'The motors work too hard just to hover', mtow: 'Heavier than the frame allows', clear: 'The propellers are too close together',
  hubclear: 'The propellers reach the centre plate', volt: 'The battery voltage does not suit every part', motorI: 'The motors can draw more than their rating',
  escI: 'The speed controllers have little headroom', pdb: 'Full throttle is more than the power board’s steady rating', crate: 'The battery cannot supply enough current',
  xt60: 'The battery plug is too small', payloadfit: 'The payload does not fit under the frame', pair: 'This motor and propeller pair is untested', propsize: 'The propeller is too big for the motor',
  adapter: 'The propeller adapter does not match', cg: 'The weight is off-centre', rid: 'Remote ID is missing', eff: 'The motors are not very efficient', mach: 'The propeller tips move very fast', controller: 'The flight controller is missing',
};
const SIMPLE = {
  tw: 'Spare lift is what lets the drone climb, brake and fight a gust.', hover: 'If hovering takes most of the power, little is left to correct a wobble.',
  mtow: 'Above the maker’s limit the arms bend, and hard landings break things.',
};
const MILD = { pdb: 'Fine for short bursts. Avoid long climbs at full power.' };
const ORDER = { fail: 0, warn: 1 };
export const issues = (checks) => checks.filter((c) => c.level in ORDER && PLAIN[c.id]).sort((x, y) => ORDER[x.level] - ORDER[y.level])
  .map((c) => ({ id: c.id, level: c.level, title: PLAIN[c.id], why: (c.level === 'warn' && MILD[c.id]) || SIMPLE[c.id] || CHECK_HELP[c.id]?.why || c.detail, value: c.value }));

// Flight time and lift for a range of battery sizes on the current drone.
export const CAPACITIES = [2200, 3300, 4000, 5000, 6000, 8000, 10000, 12000, 16000, 22000];
export const batterySweep = (build) => CAPACITIES.map((capacity) => {
  const b = structuredClone(build); b.battery.capacity = capacity;
  const { m, checks } = evaluate(b);
  return { capacity, ...m, flies: m.lift > 1.05, issues: issues(checks) };
});

export { AVIONICS };
