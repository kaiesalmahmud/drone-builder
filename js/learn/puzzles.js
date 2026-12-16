// Lesson puzzles (PhET-style constrained live builds): each starts from a broken or weak build and unlocks
// exactly one control. The goal is tested live against the real analysis; solving it explains the physics.
// Solutions were checked against the KDE data (see tests/checks.test.js for the underlying behaviour).
import { h, select, range, field, autoAdapter } from '../ui/panels.js';
import { defaultBuild, PROPS, MOTORS, ESCS } from '../data/components.js';

const KEY = 'ldb.puzzles.v1';
const solved = () => { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } };
const lvl = (ctx, id) => ctx.checks.find((c) => c.id === id)?.level;
const failing = (ctx, ...ids) => ids.some((id) => lvl(ctx, id) === 'fail');

export const PUZZLES = {
  props: {
    goal: 'This quad has 12.5-inch props and strains at about 80% throttle just to hover. Change only the propeller until hover throttle is 55% or less, without overloading the motor.',
    start: () => { const b = defaultBuild('quad'); b.propId = 'KDE-CF125-DP'; autoAdapter(b, true); return b; },
    control: (ctx, set) => field('Propeller', select(ctx.state.build.propId, Object.values(PROPS).map((p) => ({ value: p.id, label: `${p.id.replace('KDE-', '')} · ${p.d}″ ${p.blades}-blade` })), (v) => set((B) => { B.propId = v; autoAdapter(B, true); }))),
    status: (ctx) => `Hover throttle ${(ctx.metrics.hover * 100).toFixed(0)}%${failing(ctx, 'propsize', 'pair') ? ' · this prop is outside what the motor supports' : ''}`,
    test: (ctx) => ctx.metrics.hover <= 0.55 && !failing(ctx, 'propsize', 'pair', 'hover'),
    why: 'A bigger prop moves more air, more slowly, which makes more thrust per watt, so each motor works less hard. Past the motor\'s maximum (18.5 inches here) it would overheat: bigger is better only up to the motor\'s limit.',
  },
  motors: {
    goal: 'This hexacopter has big low-Kv motors meant for 27-inch props. With 18.5-inch props it cannot even take off. Change only the motor until thrust-to-weight is 2.5 or more with a KDE-tested pairing.',
    start: () => { const b = defaultBuild('hex'); b.motorId = 'KDE7215XF-135'; return b; },
    control: (ctx, set) => field('Motor', select(ctx.state.build.motorId, Object.values(MOTORS).map((m) => ({ value: m.id, label: `${m.id} (Kv ${m.kv})` })), (v) => set((B) => { B.motorId = v; }))),
    status: (ctx) => `Thrust-to-weight ${ctx.metrics.tw.toFixed(2)}${failing(ctx, 'pair', 'propsize') ? ' · KDE never tested this motor with these props' : ''}`,
    test: (ctx) => ctx.metrics.tw >= 2.5 && !failing(ctx, 'pair', 'propsize'),
    why: 'Kv is how fast the motor spins per volt. A low-Kv motor needs a big prop to make thrust; on a small prop it never spins fast enough. Match the motor\'s Kv to the prop size it was designed for.',
  },
  battery: {
    goal: 'Change only the battery capacity to get at least 25 minutes of flight, without going over the frame\'s take-off weight limit.',
    start: () => { const b = defaultBuild('quad'); b.battery.capacity = 4000; return b; },
    control: (ctx, set) => field('Capacity', range(ctx.state.build.battery.capacity, { min: 2000, max: 32000, step: 1000, fmt: (v) => `${(v / 1000).toFixed(0)} Ah` }, (v) => set((B) => { B.battery.capacity = v; }, { live: true }), () => set(() => {}))),
    status: (ctx) => `Flight time ${ctx.metrics.endurance.toFixed(1)} min · weight ${ctx.metrics.auw.toFixed(2)} kg${failing(ctx, 'mtow') ? ' · over the frame limit' : ''}`,
    test: (ctx) => ctx.metrics.endurance >= 25 && !failing(ctx, 'mtow'),
    why: 'Each extra amp-hour adds weight, and the drone spends energy carrying it, so flight time grows more slowly than battery size. Eventually the frame\'s weight limit stops you: that is the diminishing-returns curve in the Battery size chart.',
  },
  power: {
    goal: 'At full throttle these ESCs would carry more current than they are rated for. Change only the ESC so the ESC current check passes.',
    start: () => defaultBuild('quad'),
    control: (ctx, set) => field('ESC', select(ctx.state.build.escId, Object.values(ESCS).map((e) => ({ value: e.id, label: `${e.id} (${e.iCont} A continuous)` })), (v) => set((B) => { B.escId = v; }))),
    status: (ctx) => { const c = ctx.checks.find((x) => x.id === 'escI'); return c ? `ESC current ${c.value} (${c.level})` : ''; },
    test: (ctx) => ['pass', 'warn'].includes(lvl(ctx, 'escI')),
    why: 'Size an ESC by the motor\'s full-throttle current, not its hover current, with about 20% to spare. A bigger ESC weighs a little more, which is why the flight time dropped slightly.',
  },
  balance: {
    goal: 'A 600 g camera has been mounted 140 mm to the right. Slide it back until the centre of gravity is within 10 mm of the centre.',
    start: () => { const b = defaultBuild('small'); b.payload.mass_g = 600; b.payload.offset = [140, -120, 0]; return b; },
    control: (ctx, set) => field('Payload left/right', range(ctx.state.build.payload.offset[0], { min: -200, max: 200, step: 5, fmt: (v) => `${v} mm` }, (v) => set((B) => { B.payload.offset[0] = v; }, { live: true }), () => set(() => {}))),
    status: (ctx) => `CG offset ${ctx.metrics.cg.toFixed(1)} mm · busiest motor at ${(ctx.metrics.hover * 100).toFixed(0)}%`,
    test: (ctx) => ctx.metrics.cg <= 10,
    why: 'With the CG off-centre, the motors on that side carry more of the weight. The busiest motor sets the hover throttle, so balance buys back control margin and flight time.',
  },
  redundancy: {
    goal: 'Make this hexacopter survive at least 4 of the 6 possible single motor failures. You may change only the order of spin directions.',
    start: () => defaultBuild('hex'),
    control: (ctx, set) => field('Spin pattern', select(ctx.state.build.hexPattern, [{ value: 'PNPNPN', label: 'PNPNPN (alternating)' }, { value: 'PPNNPN', label: 'PPNNPN' }], (v) => set((B) => { B.hexPattern = v; }))),
    status: (ctx) => `Survives ${ctx.metrics.survivable} of ${ctx.metrics.n} motor failures`,
    test: (ctx) => ctx.metrics.survivable >= 4,
    why: 'With alternating spins, losing one motor leaves an unbalanced torque the others cannot cancel while still lifting evenly. Du et al. showed PPNNPN keeps full control for 4 of the 6 failures. Same parts, different order. Stock ArduPilot needs a custom motor matrix for it.',
  },
};

export function puzzleBox(ctx, lessonId) {
  const P = PUZZLES[lessonId]; if (!P) return null;
  const active = ctx.puzzle?.id === lessonId, done = solved()[lessonId];
  const set = (fn, opts) => ctx.set(fn, opts);
  const box = h('div', { class: `puzzle ${active ? 'on' : ''}` }, h('h5', {}, '🧩 Try it', done ? h('span', { class: 'pz-done' }, ' ✓ solved before') : null), h('p', {}, P.goal));
  if (!active) {
    box.append(h('button', { class: 'primary', onclick: () => {
      ctx.puzzle = { id: lessonId, saved: JSON.stringify(ctx.state.build) };
      ctx.applyBuild(P.start(), 'Puzzle start');
    } }, 'Start the puzzle'), h('div', { class: 'pz-note' }, 'Loads a starting build. Your own build comes back when you finish.'));
    return box;
  }
  const ok = P.test(ctx);
  if (ok && !solved()[lessonId]) { const s = solved(); s[lessonId] = Date.now(); localStorage.setItem(KEY, JSON.stringify(s)); }
  box.append(P.control(ctx, set), h('div', { class: `pz-status ${ok ? 'ok' : ''}` }, ok ? '✓ ' : '◌ ', P.status(ctx)));
  if (ok) box.append(h('div', { class: 'pz-why' }, h('b', {}, 'Solved. Why it works: '), P.why));
  box.append(h('div', { class: 'row', style: 'margin-top:8px' },
    h('button', { onclick: () => ctx.applyBuild(P.start(), 'Puzzle restarted') }, 'Restart'),
    h('button', { class: ok ? 'primary' : 'ghost', onclick: () => { const saved = JSON.parse(ctx.puzzle.saved); ctx.puzzle = null; ctx.applyBuild(saved, 'your build'); } }, ok ? 'Done: back to my build' : 'Give up: back to my build')));
  return box;
}
