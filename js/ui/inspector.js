// Metric inspector: a side sheet over the results panel that explains one number in plain language,
// shows the calculation with the build's live values, says what moves it, and links to the chart,
// the control that changes it ("Fix it") and the lesson that teaches it.
import { h } from './panels.js';
import { targetsFor } from '../data/purposes.js';
import { costEstimate } from '../pipeline.js';

const G = 9.80665;
const f1 = (x) => x.toFixed(1), f2 = (x) => x.toFixed(2), f0 = (x) => x.toFixed(0);

function defs(ctx) {
  const a = ctx.analysis, m = ctx.metrics, b = ctx.state.build, tg = targetsFor(b);
  const n = a.rotors.length, pk = a.r.pack, usable = b.usableFrac ?? 0.8;
  const thrRotor = a.max.op.thrust_g / 1000, hovMaxT = Math.max(...a.hover.ops.map((o) => o.thrust_g)) / 1000;
  const groups = {};
  for (const it of a.items) groups[it.group] = (groups[it.group] || 0) + it.m;
  const top = Object.entries(groups).sort((x, y) => y[1] - x[1]).slice(0, 4);
  return {
    endurance: {
      title: 'Flight time', value: `${f1(m.endurance)} min`, lesson: 'battery', slot: 'battery', tab: 'power', chart: 'capacity',
      what: 'How long the drone can hover before reaching the battery reserve you set.',
      calc: [
        ['Usable energy', `${f0(pk.Wh)} Wh × ${f0(usable * 100)}% = ${f0(pk.Wh * usable)} Wh`],
        ['Hover power', `${f0(a.hover.power)} W, motors and electronics`],
        ['Simple estimate', `${f0(pk.Wh * usable)} Wh ÷ ${f0(a.hover.power)} W × 60 ≈ ${f1(pk.Wh * usable / a.hover.power * 60)} min`],
        ['Simulated', `${f1(m.endurance)} min, following the real voltage curve as the pack drains (a LiPo spends most of its charge above its 3.7 V nominal, so this can beat the simple estimate)`],
      ],
      moves: ['Bigger battery: more energy, but also more weight, so returns shrink.', 'Lighter build: less power needed to hover.', 'Bigger, slower props: more thrust per watt.'],
      target: b.mission?.endurance_min ? `Your mission asks for ${b.mission.endurance_min} min.` : null,
    },
    tw: {
      title: 'Thrust-to-weight', value: f2(m.tw), lesson: 'motors', slot: 'motor', tab: 'propulsion', chart: 'thrust',
      what: 'How many times its own weight the drone can lift at full throttle. The spare above 1.0 is what lets it climb, fight wind and recover.',
      calc: [
        ['Max thrust', `${n} rotors × ${f2(thrRotor)} kgf = ${f1(a.max.thrustN / G)} kgf`],
        ['Weight', `${f2(m.auw)} kg`],
        ['Thrust ÷ weight', `${f1(a.max.thrustN / G)} ÷ ${f2(m.auw)} = ${f2(m.tw)}`],
      ],
      moves: ['More powerful motor or more cells (voltage).', 'Bigger props, if the motor can turn them.', 'Less weight.'],
      target: `For ${tg.label.toLowerCase()}, aim for at least ${tg.tw[0]}.`,
    },
    hover: {
      title: 'Hover throttle', value: `${f0(m.hover * 100)}%`, lesson: 'props', slot: 'prop', tab: 'propulsion', chart: 'thrust',
      what: 'How hard the busiest motor works just to hover. Whatever is left is your reserve for manoeuvres and gusts.',
      calc: [
        ['Thrust needed per rotor', `${f2(hovMaxT)} kgf (busiest rotor; weight ÷ ${n}, adjusted for CG${a.coaxLoss ? ' and coaxial loss' : ''})`],
        ['From the thrust curve', `${f2(hovMaxT)} kgf needs ${f0(m.hover * 100)}% throttle at ${f0(a.hover.rpm)} RPM`],
        ['Data', a.unit.mode === 'table' ? `${a.r.motor.source || 'KDE'} test measurements` : 'physics model (no test data for this pairing)'],
      ],
      moves: ['Bigger props or a stronger motor lower it.', 'More weight raises it.', 'Moving the CG off-centre raises the busiest motor\'s share.'],
      target: `For ${tg.label.toLowerCase()}, aim for ${tg.hover[0]}% or less.`,
    },
    auw: {
      title: 'All-up weight', value: `${f2(m.auw)} kg`, lesson: 'balance', slot: 'frame', tab: 'airframe', chart: 'mass',
      what: 'Everything that takes off: frame, motors, props, battery, electronics, payload and wiring.',
      calc: [...top.map(([g, kg]) => [g[0].toUpperCase() + g.slice(1), `${f2(kg)} kg (${f0(kg / m.auw * 100)}%)`]), ['Total', `${f2(m.auw)} kg`]],
      moves: ['The battery is usually the biggest single item.', 'Payload adds directly.', 'Lighter frames and printed parts help a little.'],
      target: a.r.frame.mtow_g ? `The frame is rated to ${+f2(a.r.frame.mtow_g / 1000)} kg take-off weight.` : null,
    },
    gpw: {
      title: 'Efficiency', value: `${f2(m.gpw)} g/W`, lesson: 'props', slot: 'prop', tab: 'propulsion', chart: 'props',
      what: 'Grams of thrust per watt at hover. Higher means more flight time from the same battery.',
      calc: [['Hover thrust', `${f0(m.auw * 1000)} g`], ['Motor power', `${f0(m.auw * 1000 / m.gpw)} W, without the electronics`], ['Ratio', `${f0(m.auw * 1000)} ÷ ${f0(m.auw * 1000 / m.gpw)} = ${f2(m.gpw)} g/W`]],
      moves: ['Larger, slower-spinning props are more efficient (momentum theory).', 'Running motors at a light load helps.'],
    },
    maxI: {
      title: 'Max current', value: `${f0(m.maxI)} A`, lesson: 'power', slot: 'esc', tab: 'propulsion', chart: 'thrust',
      what: 'Total current from the battery at full throttle. Every wire, connector, ESC and the battery itself must handle it.',
      calc: [['Per motor', `${f1(m.motorI)} A at full throttle`], ['All motors', `${n} × ${f1(m.motorI)} A = ${f0(m.maxI)} A`], ['At hover', `${f0(a.hover.current)} A`]],
      moves: ['More cells: same power at fewer amps.', 'Smaller props or a lower-Kv motor reduce it.'],
    },
    survivable: {
      title: 'Motor-out', value: `${m.survivable}/${m.n}`, lesson: 'redundancy', slot: 'layout', tab: 'airframe', chart: 'motorout',
      what: 'How many single motor failures still leave full control (position and heading).',
      calc: [['Method', 'For each motor in turn, remove it and test whether the rest can still push and twist in every direction (ACAI controllability).'], ['Result', `${m.survivable} of ${m.n} pass${m.yawOnly ? `; ${m.yawOnly} more keep attitude but spin` : ''}`]],
      moves: ['Quads cannot survive a motor loss.', 'Hexas depend on the spin pattern.', 'Coaxial X8s usually survive any single failure.'],
    },
    cg: {
      title: 'CG offset', value: `${f1(m.cg)} mm`, lesson: 'balance', slot: 'payload', tab: 'avionics', chart: 'mass',
      what: 'How far the centre of gravity sits from the centre of thrust. Off-centre mass makes some motors work harder.',
      calc: [['Method', 'Mass-weighted average of every part\'s position'], ['Horizontal offset', `${f1(m.cg)} mm`]],
      moves: ['Centre the payload and battery.', 'Move heavy avionics towards the middle.'],
    },
    cost: {
      title: 'Hardware cost', value: `$${f0(m.cost)}`, slot: 'frame', tab: 'airframe',
      what: 'List prices of the parts plus an estimate for the battery.',
      calc: (() => { const c = costEstimate(a, ctx.printed); return [['Parts at list price', `$${f0(c.known)}${c.unknown > 0 ? ` (${c.unknown} without a price)` : ''}`], ['Battery (≈ $0.80/Wh)', `$${f0(c.battery || 0)}`], ['Total', `$${f0(c.total)}`]]; })(),
      moves: ['Batteries and motors dominate.'],
    },
  };
}

export function openInspector(ctx, key, { refresh = false } = {}) {
  const d = defs(ctx)[key]; if (!d) return;
  const host = document.querySelector('#right');
  const old = host.querySelector('.inspector'), keepScroll = refresh ? old?.querySelector('.sheet-body')?.scrollTop || 0 : 0;
  old?.remove();
  const go = (fn) => () => { closeInspector(); fn(); };
  const sheet = h('div', { class: 'sheet inspector', 'data-key': key },
    h('div', { class: 'sheet-bar' }, h('span', {}, 'About this number'), h('button', { class: 'x', 'aria-label': 'Close', title: 'Close (Esc)', onclick: () => closeInspector() }, '✕')),
    h('div', { class: 'sheet-body' },
      h('div', { class: 'ins-head' }, h('div', { class: 'ins-t' }, d.title), h('div', { class: 'ins-v' }, d.value)),
      h('p', { class: 'ins-what' }, d.what),
      d.target ? h('div', { class: 'ins-target' }, '', d.target) : null,
      h('h5', {}, 'How it\'s calculated'),
      h('table', { class: 'ins-calc' }, ...d.calc.map(([k, v]) => h('tr', {}, h('td', {}, k), h('td', {}, v)))),
      h('h5', {}, 'What changes it'),
      h('ul', { class: 'ins-moves' }, ...d.moves.map((x) => h('li', {}, x))),
      h('div', { class: 'ins-actions' },
        d.chart ? h('button', { onclick: go(() => ctx.openChart(d.chart)) }, 'Show the chart') : null,
        d.slot ? h('button', { class: 'primary', onclick: go(() => ctx.focusSlot?.(d.slot)) }, 'Change it') : null,
        d.lesson ? h('button', { class: 'ghost', onclick: go(() => ctx.goLessonById?.(d.lesson)) }, 'Lesson') : null)));
  host.append(sheet);
  if (keepScroll) sheet.querySelector('.sheet-body').scrollTop = keepScroll;
  if (!refresh) sheet.querySelector('.x')?.focus({ preventScroll: true });
  if (!refresh && d.chart && !document.body.classList.contains('drawer-min')) ctx.openChart(d.chart);
}
export function closeInspector() { const s = document.querySelector('#right .inspector'); if (!s) return false; s.remove(); return true; }
export function refreshInspector(ctx) { const s = document.querySelector('#right .inspector'); if (s && s.dataset.key) openInspector(ctx, s.dataset.key, { refresh: true }); }
