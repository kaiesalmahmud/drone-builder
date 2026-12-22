// Mission cards: a brief with hard requirements, then free scoring on four axes against the spread of
// reference designs built from the parts catalog (js/data/mission_refs.json, made by tools/mission_refs.mjs).
// Any design that meets the brief completes the mission; the histograms show where it sits.

// Checks a separate PDB or an info note can resolve do not block a mission (same rule as the assistant).
export const NON_BLOCKING = new Set(['pdb', 'xt60', 'data', 'coaxmount']);

export const MISSIONS = [
  { id: 'trainer', icon: '🛫', title: 'First trainer', level: 1, purpose: 'general', payload_g: 0,
    brief: 'A light, forgiving quad for learning to fly: under 3 kg, at least 10 minutes in the air, no problems.',
    req: [['auw', '<=', 3, 'Weighs 3 kg or less'], ['endurance', '>=', 10, 'Flies 10 min or more'], ['checks', '==', 0, 'No blocking problems']] },
  { id: 'backpack', icon: '🎒', title: 'Backpack mapper', level: 2, purpose: 'mapping', payload_g: 300,
    brief: 'A field team needs a mapper that fits in a backpack (frame 600 mm or less) and flies 15 minutes with a 300 g camera.',
    req: [['size', '<=', 600, 'Frame 600 mm or smaller'], ['endurance', '>=', 15, 'Flies 15 min or more'], ['checks', '==', 0, 'No blocking problems']] },
  { id: 'camera', icon: '🎥', title: 'Cinema platform', level: 2, purpose: 'camera', payload_g: 1500,
    brief: 'Carry a 1.5 kg camera and gimbal smoothly for 20 minutes, with power held in reserve for wind.',
    req: [['endurance', '>=', 20, 'Flies 20 min or more'], ['hover', '<=', 60, 'Hover throttle 60% or less'], ['checks', '==', 0, 'No blocking problems']] },
  { id: 'survey', icon: '⌖', title: 'Long-range survey', level: 3, purpose: 'mapping', payload_g: 500,
    brief: 'Map a large site in one flight: 30 minutes or more with a 500 g sensor.',
    req: [['endurance', '>=', 30, 'Flies 30 min or more'], ['checks', '==', 0, 'No blocking problems']] },
  { id: 'delivery', icon: '📦', title: 'Fail-safe delivery', level: 3, purpose: 'heavy', payload_g: 5000,
    brief: 'Deliver a 5 kg medical box over people: 15 minutes, and it must stay controllable if any motor fails.',
    req: [['endurance', '>=', 15, 'Flies 15 min or more'], ['motorout', '==', 1, 'Survives any single motor failure'], ['checks', '==', 0, 'No blocking problems']] },
  { id: 'sport', icon: '⚡', title: 'Sport quad', level: 2, purpose: 'agile', payload_g: 0,
    brief: 'Something punchy: thrust-to-weight of 3 or more, under 4 kg, and at least 8 minutes of fun.',
    req: [['tw', '>=', 3, 'Thrust-to-weight 3 or more'], ['auw', '<=', 4, 'Weighs 4 kg or less'], ['endurance', '>=', 8, 'Flies 8 min or more'], ['checks', '==', 0, 'No blocking problems']] },
];
// Monthly challenges: same shape as a mission plus `month` (YYYY-MM) and optional `env` (alt_m, temp_C),
// loaded from community/challenges.json. The file is the site owner's, but it is still validated so a typo
// cannot break the app.
export const CHALLENGES = [];
const METRICS = new Set(['auw', 'endurance', 'tw', 'hover', 'size', 'motorout', 'checks', 'cost']), OPS = new Set(['<=', '>=', '==']);
const PURPOSE_IDS = new Set(['general', 'camera', 'mapping', 'heavy', 'agile']);
const str = (v, n = 300) => (typeof v === 'string' ? v.slice(0, n) : '');
export function cleanChallenge(c) {
  if (!c || typeof c !== 'object' || !/^\d{4}-\d{2}$/.test(c.month) || !/^[\w-]{1,40}$/.test(c.id)) return null;
  const req = (Array.isArray(c.req) ? c.req : []).filter((r) => Array.isArray(r) && METRICS.has(r[0]) && OPS.has(r[1]) && Number.isFinite(r[2])).map((r) => [r[0], r[1], r[2], str(r[3], 80) || `${r[0]} ${r[1]} ${r[2]}`]).slice(0, 6);
  if (!req.length) return null;
  const env = {}; if (Number.isFinite(c.env?.alt_m)) env.alt_m = Math.max(0, Math.min(4500, c.env.alt_m)); if (Number.isFinite(c.env?.temp_C)) env.temp_C = Math.max(-20, Math.min(50, c.env.temp_C));
  return { id: c.id, month: c.month, icon: str(c.icon, 4) || '★', title: str(c.title, 60) || 'Challenge', level: Math.max(1, Math.min(3, c.level | 0 || 2)), purpose: PURPOSE_IDS.has(c.purpose) ? c.purpose : 'general',
    payload_g: Math.max(0, Math.min(20000, +c.payload_g || 0)), brief: str(c.brief), env, req, challenge: true };
}
export function registerChallenges(list) { CHALLENGES.length = 0; for (const c of list || []) { const k = cleanChallenge(c); if (k && !MISSIONS.some((m) => m.id === k.id)) CHALLENGES.push(k); } CHALLENGES.sort((a, b) => a.month.localeCompare(b.month)); }
// this month's challenge, or the most recent past one
export function currentChallenge(now = new Date()) {
  const ym = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const past = CHALLENGES.filter((c) => c.month <= ym);
  const c = past[past.length - 1]; return c ? { ...c, isCurrent: c.month === ym } : null;
}
export const monthName = (ym) => new Date(`${ym}-15T12:00:00`).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
export const missionById = (id) => MISSIONS.find((m) => m.id === id) || CHALLENGES.find((m) => m.id === id);

// A full build from a stored reference design (mission_refs.json), set up for the brief it was found for.
export function refBuild(m, r, base) {
  const b = structuredClone(base);
  Object.assign(b, { frameId: r.frameId, motorId: r.motorId, propId: r.propId, adapterId: r.adapterId, escId: r.escId, hexPattern: r.hexPattern, bladeScrew: r.bladeScrew });
  b.battery = { ...b.battery, chem: 'lipo', cells: r.cells, capacity: r.capacity, packs: r.packs, cRating: r.cRating || 25, mass_g_override: null };
  b.payload = { ...b.payload, mass_g: m.payload_g };
  b.mission = { ...(b.mission || {}), purpose: m.purpose, payload_g: m.payload_g };
  // the stored designs were found on the Cube and Kore set, so bring it along when the base uses another one
  if (b.pdb !== 'kore') { b.pdb = 'kore'; b.avionics = { ...b.avionics, cubeid: 1, ruko: 0, ubec: 1 }; }
  if (m.env) b.env = { ...b.env, ...m.env };
  return b;
}

// Score axes: lower is better for cost and weight, higher for flight time and power margin.
export const AXES = [
  { k: 'cost', label: 'Cost', unit: '$', better: 'low', fmt: (v) => `$${Math.round(v)}` },
  { k: 'auw', label: 'Weight', unit: 'kg', better: 'low', fmt: (v) => `${v.toFixed(2)} kg` },
  { k: 'endurance', label: 'Flight time', unit: 'min', better: 'high', fmt: (v) => `${v.toFixed(1)} min` },
  { k: 'tw', label: 'Power margin (T/W)', unit: '', better: 'high', fmt: (v) => v.toFixed(2) },
];

// m: metricsOf() result; a: analysis. Returns per-requirement status and the scored values.
export function missionStatus(mission, m, a) {
  const blocking = m.fails.filter((c) => !NON_BLOCKING.has(c.id));
  const val = { auw: m.auw, endurance: m.endurance, tw: m.tw, hover: m.hover * 100, size: a.r.frame.wheelbase, motorout: m.survivable === m.n ? 1 : 0, checks: blocking.length, cost: m.cost };
  const cmp = { '<=': (x, y) => x <= y + 1e-9, '>=': (x, y) => x >= y - 1e-9, '==': (x, y) => x === y };
  const req = mission.req.map(([k, op, v, label]) => ({ k, label, ok: cmp[op](val[k], v), value: val[k], target: v, blocking: k === 'checks' ? blocking : null }));
  return { req, done: req.every((r) => r.ok), scores: { cost: m.cost, auw: m.auw, endurance: m.endurance, tw: m.tw } };
}

// Fraction of reference designs this value beats (0..1), respecting the axis direction.
export function beats(axis, v, refs) {
  if (!refs?.length) return null;
  const n = refs.filter((r) => (axis.better === 'low' ? v < r : v > r)).length;
  return n / refs.length;
}
