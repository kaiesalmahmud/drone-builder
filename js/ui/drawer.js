// Bottom drawer: engineering and teaching charts. Charts are computed from the live build.
import { LineChart, BarChart, PALETTE } from './charts.js';
import { h } from './panels.js';
import { findTable, validateAgainstTable, PropulsionUnit, tablesFor } from '../physics/propulsion.js';
import { PROPS } from '../data/components.js';
import { fullAnalysis, enduranceMin } from '../pipeline.js';
import { systemDiagram, slotRole } from '../learn/diagram.js';
import { renderWiringPreview } from './wiring.js';

const $ = (s) => document.querySelector(s);
export const CHART_TABS = [
  { id: 'anatomy', label: 'System diagram', learn: true }, { id: 'wiring', label: 'Wiring', learn: true }, { id: 'thrust', label: 'Thrust & current' }, { id: 'props', label: 'Prop comparison' },
  { id: 'momentum', label: 'Prop size physics', learn: true }, { id: 'capacity', label: 'Battery size', learn: true }, { id: 'discharge', label: 'Discharge' },
  { id: 'mass', label: 'Mass breakdown' }, { id: 'motorout', label: 'Motor failure' }, { id: 'validate', label: 'Model vs dyno' }, { id: 'tradeoff', label: 'Sweep trade-off', sweep: true },
];
const fmtMin = (s) => `${Math.floor(s / 60)}:${String(Math.round(s % 60)).padStart(2, '0')}`;

export class Drawer {
  constructor(ctx) { this.ctx = ctx; this.cache = new Map(); }
  tabs() {
    const t = $('#chartTabs'), st = this.ctx.state; t.innerHTML = '';
    for (const c of CHART_TABS) {
      if (c.sweep && !this.ctx.sweep) continue;
      t.append(h('button', { class: `${st.chartTab === c.id ? 'active' : ''} ${c.learn ? 'learn' : ''}`, onclick: () => { st.chartTab = c.id; if (document.body.classList.contains('drawer-min')) this.ctx.toggleDrawer(true); else { this.tabs(); this.render(); } } }, c.label));
    }
    t.append(h('button', { class: 'drawer-tog', title: 'Collapse / expand charts', onclick: () => this.ctx.toggleDrawer() }, document.body.classList.contains('drawer-min') ? '▲' : '▼'));
  }
  side(rows, title, note) {
    const s = $('#chartSide'); s.innerHTML = '';
    if (title) s.append(h('div', { class: 'side-title' }, title));
    s.append(h('table', {}, ...rows.map(([k, v]) => h('tr', {}, h('td', {}, k), h('td', {}, v)))));
    if (note) s.append(h('div', { class: 'side-note', html: note }));
  }
  line() { const c = $('#chart'); if (!this.lc || this.lc.c !== c) this.lc = new LineChart(c); return this.lc; }
  bar() { const c = $('#chart'); if (!this.bc || this.bc.c !== c) this.bc = new BarChart(c); return this.bc; }
  keyOf(extra) { return extra + JSON.stringify(this.ctx.state.build, (k, v) => (k === '_stlGeometry' ? undefined : v)); }

  render() {
    const ctx = this.ctx, a = ctx.analysis, st = ctx.state; if (!a || st.mode === 'fly') return;
    const id = st.chartTab, html = $('#chartHtml'), canvas = $('#chart');
    const isHtml = id === 'anatomy' || id === 'wiring';
    html.classList.toggle('hidden', !isHtml); canvas.classList.toggle('hidden', isHtml); $('#chartBody').classList.toggle('noside', isHtml);
    if (['mass', 'motorout'].includes(id)) { this.lc = null; } else { this.bc = null; }
    // charts share one canvas: reset by recreating handlers when switching type
    const fresh = () => { const old = $('#chart'); const c = old.cloneNode(); old.replaceWith(c); this.lc = this.bc = null; };
    if (this._type !== (['mass', 'motorout'].includes(id) ? 'bar' : 'line')) { fresh(); this._type = ['mass', 'motorout'].includes(id) ? 'bar' : 'line'; }
    const u = a.unit, V = a.hover.V;
    if (id === 'wiring') {
      renderWiringPreview(ctx, html);
    } else if (id === 'anatomy') {
      html.innerHTML = systemDiagram(a);
      html.querySelectorAll('.blk').forEach((b) => {
        b.addEventListener('mouseenter', () => { ctx.highlight([b.dataset.slot]); ctx.showTip(slotRole(b.dataset.slot), b.getBoundingClientRect()); });
        b.addEventListener('mouseleave', () => { ctx.highlight(ctx.lessonSlots()); ctx.showTip(null); });
        b.addEventListener('click', () => ctx.openGuide(b.dataset.slot));
      });
      this.side([['Rotors', a.rotors.length], ['Battery', `${a.r.pack.S}S · ${a.r.pack.Wh.toFixed(0)} Wh`], ['Hover power', `${a.hover.power.toFixed(0)} W`], ['Hover current', `${a.hover.current.toFixed(1)} A`]], 'Your build in numbers', 'Click a block to open its guide.');
    } else if (id === 'thrust') {
      const c = u.curve(V, 40), tbl = u.table;
      const series = [
        { name: `Thrust per rotor (kgf) @ ${V.toFixed(1)} V`, points: c.map((p) => [p.throttle * 100, p.thrust_g / 1000]), color: PALETTE[0] },
        { name: 'Current per motor (A)', points: c.map((p) => [p.throttle * 100, p.current]), axis: 'right', color: PALETTE[1] },
      ];
      if (tbl) series.push({ name: `KDE dyno points @ ${tbl.volt} V`, points: tbl.rows.map((r) => [r.thr * 100, r.g / 1000 * a.rho / 1.11]), color: '#ffffff', scatter: true });
      this.line().set({ series, xLabel: 'Throttle %', yLabel: 'Thrust kgf', y2Label: 'Current A', xMin: 0, xMax: 100, yLeft: null, yRight: null,
        markers: [{ x: a.hover.throttleMax * 100, label: 'hover', color: '#3ecf8e' }, { y: a.r.motor.iCont, axis: 'right', label: `motor limit ${a.r.motor.iCont} A`, color: '#ff5c6c' }, { y: a.r.esc.iCont, axis: 'right', label: `ESC ${a.r.esc.iCont} A`, color: '#ffb020' }] });
      this.side([['Data', u.mode === 'table' ? 'KDE dyno table' : 'physics model'], ['Max thrust / rotor', `${(a.max.op.thrust_g / 1000).toFixed(2)} kgf`], ['Max RPM (full pack)', a.max.opFull.rpm.toFixed(0)], ['Tip Mach', a.max.tipMach.toFixed(2)], ['Ct / Cq', `${u.coef.ct.toFixed(4)} / ${u.coef.cq.toFixed(5)}`], ['MOT_THST_EXPO', a.expo.toFixed(2)]], `${a.r.motor.id} + ${a.r.prop.id}`,
        'Hover (green) should sit at 40–60% throttle. Full-throttle current must stay under the motor (red) and ESC (amber) limits.');
    } else if (id === 'props') {
      const motor = a.r.motor, S = a.r.pack.S, series = [], rows = [];
      const tested = Object.values(PROPS).filter((p) => tablesFor(motor.id, p.id).length);
      tested.forEach((p, i) => {
        const unit = new PropulsionUnit({ motor, prop: p, cells: S, rho: a.rho });
        const c = unit.curve(V, 30).filter((q) => q.throttle > 0.12);
        const cur = p.id === a.r.prop.id;
        series.push({ name: `${p.d}" ${p.blades}b${cur ? ' (yours)' : ''}`, points: c.map((q) => [q.thrust_g / 1000, q.gPerW]), color: PALETTE[i % PALETTE.length], width: cur ? 3.5 : 1.6, dash: cur ? [] : [5, 3] });
        rows.push([`${p.id.replace('KDE-', '')}`, `${(c[c.length - 1].thrust_g / 1000).toFixed(1)} kgf max`]);
      });
      const hoverT = Math.max(...a.hover.ops.map((o) => o.thrust_g)) / 1000;
      this.line().set({ series, xLabel: 'Thrust per rotor kgf', yLabel: 'Efficiency g/W', y2Label: '', xMin: 0, xMax: undefined, yLeft: null, markers: [{ x: hoverT, label: `your hover thrust ${hoverT.toFixed(2)} kgf`, color: '#3ecf8e' }] });
      this.side(rows, `Props tested on ${motor.id} at ${S}S`, 'Read up from <b>your hover thrust</b>: the highest curve there is the most efficient prop for this weight. Bigger props win at hover but give less top-end thrust per amp.');
    } else if (id === 'momentum') {
      const n = a.rotors.length, W = a.mp.mass * 9.80665, T = W / n, rho = a.rho, FM = 0.65, eta = 0.8;
      const P = (din) => { const A = Math.PI * (din * 0.0254 / 2) ** 2; return n * T ** 1.5 / Math.sqrt(2 * rho * A); };
      const pts = []; for (let d = 8; d <= 32; d += 0.5) pts.push([d, P(d) / FM / eta]);
      const ideal = []; for (let d = 8; d <= 32; d += 0.5) ideal.push([d, P(d)]);
      const dcur = a.r.prop.d, Pact = a.hover.power - a.avionicsCurrent * a.hover.V;
      this.line().set({ series: [{ name: 'Estimated electrical hover power (FM 0.65, 80% drive)', points: pts, color: PALETTE[0] }, { name: 'Ideal (momentum theory)', points: ideal, color: '#8b97a9', dash: [4, 4], width: 1.4 }, { name: 'Your build (computed)', points: [[dcur, Pact]], color: '#3ecf8e', scatter: true, r: 6 }],
        xLabel: 'Prop diameter (inches)', yLabel: 'Hover power W', y2Label: '', xMin: 8, xMax: 32, yLeft: [0, Math.min(pts[0][1], Pact * 4)], markers: [{ x: dcur, label: `${dcur}"`, color: '#3ecf8e' }] });
      const A = Math.PI * (dcur * 0.0254 / 2) ** 2;
      this.side([['Weight', `${a.mp.mass.toFixed(2)} kg on ${n} rotors`], ['Disc loading', `${(T / A).toFixed(0)} N/m²`], ['Ideal power', `${P(dcur).toFixed(0)} W`], ['Your hover power', `${Pact.toFixed(0)} W`], ['Implied overall eff.', `${(P(dcur) / Pact * 100).toFixed(0)}%`]], 'P = T^1.5 / √(2ρA)',
        'Doubling disc area cuts ideal hover power by about 30%. The real limits are frame size (tip clearance), the motor\'s rated prop range, and slower response with bigger props.');
    } else if (id === 'capacity') {
      const key = this.keyOf('cap'); let pts = this.cache.get(key);
      if (!pts) {
        pts = []; const b0 = ctx.state.build;
        for (let c = 2000; c <= 40000; c += 2000) {
          const b = structuredClone({ ...b0, printed: [] }); b.printed = b0.printed; b.battery = { ...b.battery, capacity: c, mass_g_override: null };
          try { const r = fullAnalysis(b); pts.push({ c, e: enduranceMin(r.a), hov: r.a.hover.saturated ? 100 : r.a.hover.throttleMax * 100, auw: r.a.mp.mass, heavy: r.checks.some((x) => x.level === 'fail' && (x.id === 'mtow' || x.id === 'tw')), weakC: r.checks.some((x) => x.level === 'fail' && x.id === 'crate') }); } catch { /* skip */ }
        }
        this.cache.set(key, pts); if (this.cache.size > 20) this.cache.delete(this.cache.keys().next().value);
      }
      const best = pts.reduce((m, p) => (p.e > m.e && p.hov <= 65 && !p.heavy && !p.weakC ? p : m), { e: 0 });
      const firstHeavy = pts.find((p) => p.heavy), lastWeak = [...pts].reverse().find((p) => p.weakC && (!firstHeavy || p.c < firstHeavy.c));
      this.line().set({ series: [{ name: 'Flight time (min)', points: pts.map((p) => [p.c / 1000, p.e]), color: PALETTE[2], width: 2.5 }, { name: 'Hover throttle (%)', points: pts.map((p) => [p.c / 1000, p.hov]), axis: 'right', color: PALETTE[1] }],
        xLabel: `Capacity per pack (Ah), ${ctx.state.build.battery.cells}S × ${ctx.state.build.battery.packs || 1}`, yLabel: 'Flight time min', y2Label: 'Hover throttle %', xMin: 0, xMax: 40, yLeft: null, yRight: [0, 100],
        markers: [{ x: ctx.state.build.battery.capacity / 1000, label: 'yours', color: '#4ea1ff' }, { y: 65, axis: 'right', label: '65% hover limit', color: '#ff5c6c' }, ...(best.c ? [{ x: best.c / 1000, label: `best: ${(best.c / 1000).toFixed(0)} Ah`, color: '#3ecf8e' }] : []), ...(firstHeavy ? [{ x: firstHeavy.c / 1000, label: 'too heavy (MTOW / T/W) →', color: '#ff5c6c' }] : []), ...(lastWeak ? [{ x: lastWeak.c / 1000, label: '← C-rating too low', color: '#ffb020' }] : [])] });
      this.side([['Your pack', `${(ctx.state.build.battery.packs || 1) > 1 ? ctx.state.build.battery.packs + ' × ' : ''}${(ctx.state.build.battery.capacity / 1000).toFixed(0)} Ah → ${ctx.metrics.endurance.toFixed(1)} min`], ['Longest within limits', best.c ? `${(best.c / 1000).toFixed(0)} Ah → ${best.e.toFixed(1)} min` : '—'], ['Doubling 8→16 Ah', (() => { const p8 = pts.find((p) => p.c === 8000), p16 = pts.find((p) => p.c === 16000); return p8 && p16 ? `+${((p16.e / p8.e - 1) * 100).toFixed(0)}% time` : '—'; })()]], 'Diminishing returns',
        'Each extra amp-hour adds weight, which raises hover power. The curve flattens and hover throttle climbs. Pick a pack before the knee, with throttle comfortably under 65% and the drone within the frame\'s MTOW and the pack\'s C rating.');
    } else if (id === 'discharge') {
      const e = a.endurance; if (!e) return;
      this.line().set({ series: [{ name: 'Pack voltage (V)', points: e.series.map((p) => [p.t / 60, p.V]), color: PALETTE[0] }, { name: 'Current (A)', points: e.series.map((p) => [p.t / 60, p.I]), axis: 'right', color: PALETTE[1] }],
        xLabel: 'Time min', yLabel: 'Voltage V', y2Label: 'Current A', xMin: 0, xMax: undefined, yLeft: [a.r.pack.vCut * 0.95, a.r.pack.vFull], yRight: null, markers: [{ y: a.r.pack.vCut, label: 'cut-off', color: '#ff5c6c' }] });
      this.side([['Hover time', `${(e.time_s / 60).toFixed(1)} min (${fmtMin(e.time_s)})`], ['Ends on', e.endReason], ['Used', `${e.mAh.toFixed(0)} mAh · ${e.Wh.toFixed(0)} Wh`], ['Pack R (est.)', `${(a.r.pack.R0 * 1000).toFixed(1)} mΩ`], ['End voltage', `${(e.vEnd / a.r.pack.S).toFixed(2)} V/cell`]], 'Battery through a hover flight',
        'As voltage sags, current rises to keep the same power. Resting voltage recovers after landing.');
    } else if (id === 'mass') {
      const groups = {}; for (const i of a.items) groups[i.group] = (groups[i.group] || 0) + i.m * 1000;
      const top = [...a.items].sort((x, y) => y.m - x.m).slice(0, 5);
      const colors = { frame: PALETTE[0], propulsion: PALETTE[1], battery: PALETTE[2], avionics: PALETTE[4], payload: PALETTE[3], printed: '#ff9f43', misc: '#7c8799' };
      this.bar().set({ bars: [...Object.entries(groups).sort((x, y) => y[1] - x[1]).map(([g, v]) => ({ label: g.toUpperCase(), value: v, color: colors[g], sub: `${v.toFixed(0)} g · ${(v / a.mp.mass / 10).toFixed(1)}%` })), ...top.map((i) => ({ label: i.name.slice(0, 28), value: i.m * 1000, color: (colors[i.group] || '#888') + '99', sub: `${(i.m * 1000).toFixed(0)} g` }))], max: undefined, refLine: null, labelWidth: 190 });
      const batFrac = (groups.battery || 0) / a.mp.mass / 10;
      this.side([['Total', `${(a.mp.mass * 1000).toFixed(0)} g`], ['Battery share', `${batFrac.toFixed(0)}%`], ['CG (x, y, z)', a.mp.cg.map((v) => (v * 1000).toFixed(0)).join(', ') + ' mm'], ['Jxx / Jyy / Jzz', `${a.mp.J[0].toFixed(3)} / ${a.mp.J[4].toFixed(3)} / ${a.mp.J[8].toFixed(3)}`]], 'Where the mass goes',
        `Battery is typically 30–45% of all-up weight. Yours is ${batFrac.toFixed(0)}%${batFrac > 50 ? ': heavy, likely past the endurance sweet spot' : batFrac < 25 ? ': light, so more capacity may add flight time' : ''}.`);
    } else if (id === 'motorout') {
      const f = a.ctrl.failures, r3max = Math.max(1e-9, ...f.map((x) => x.rho3 || 0));
      this.bar().set({ bars: f.map((x) => ({ label: `Motor ${x.n} fails`, value: x.full ? Math.max(0, x.rho4) / a.ctrl.healthy : x.yawSacrifice ? 0.5 * (x.rho3 || 0) / r3max : 0, color: x.full ? PALETTE[2] : x.yawSacrifice ? PALETTE[1] : PALETTE[3], sub: x.full ? 'full control' : x.yawSacrifice ? 'lands, but spins (yaw lost)' : 'uncontrollable: crash' })), max: 1, refLine: 0.05, labelWidth: 120 });
      this.side([['Full control', `${a.ctrl.survivable}/${a.ctrl.n}`], ['Yaw sacrificed', `${a.ctrl.yawOnly}`], ['Healthy ACAI', a.ctrl.healthy.toFixed(4)]], 'If one motor fails…',
        'Green = still fully controllable. Amber = holds attitude and altitude but spins. Red = crash. Try it in Fly mode: hover and press <kbd>F</kbd>.');
    } else if (id === 'validate') {
      const tbl = findTable(a.r.motor.id, a.r.prop.id, a.r.pack.S) || u.table;
      if (!tbl) { this.line().set({ series: [] }); this.side([['Status', 'No KDE sweep for this pairing']], 'Model vs dyno', 'This motor and prop combination has no measured data, so every number is a physics-model estimate. Test it on a thrust stand.'); return; }
      const v = validateAgainstTable(a.r.motor, a.r.prop, tbl);
      this.line().set({ series: [{ name: 'KDE measured W', points: v.map((r) => [r.thr * 100, r.W]), color: '#fff', scatter: true }, { name: 'Model W', points: v.map((r) => [r.thr * 100, r.WModel]), color: PALETTE[0] }, { name: 'KDE thrust', points: v.map((r) => [r.thr * 100, r.g / 1000]), axis: 'right', color: '#ffd28a', scatter: true }, { name: 'Model thrust kgf', points: v.map((r) => [r.thr * 100, r.gModel / 1000]), axis: 'right', color: PALETTE[1] }],
        xLabel: 'Throttle %', yLabel: 'Power W', y2Label: 'Thrust kgf', xMin: 0, xMax: 100, yLeft: null, yRight: null, markers: [] });
      const mT = Math.max(...v.map((r) => Math.abs(r.errT))), mP = Math.max(...v.filter((r) => r.thr >= 0.5).map((r) => Math.abs(r.errP)));
      this.side([['Sweep', `${tbl.cells}S`], ['Max thrust error', `${(mT * 100).toFixed(1)}%`], ['Max power error', `${(mP * 100).toFixed(1)}%`]], 'Physics model vs measurement', 'How far to trust the model on <i>untested</i> pairings: it is checked here against a pairing KDE did measure.');
    } else if (id === 'tradeoff') {
      const sw = ctx.sweep || [];
      const ok = sw.filter((r) => !r.fails), bad = sw.filter((r) => r.fails);
      // Pareto front: max endurance for a given T/W
      const sorted = [...ok].sort((x, y) => y.tw - x.tw); const front = []; let bestE = -1; for (const r of sorted) if (r.endurance > bestE) { front.push(r); bestE = r.endurance; }
      this.line().set({ series: [{ name: 'Passes all checks', points: ok.map((r) => [r.tw, r.endurance]), color: PALETTE[0], scatter: true }, { name: 'Has failing checks', points: bad.map((r) => [r.tw, r.endurance]), color: '#ff5c6c88', scatter: true, r: 2.5 }, { name: 'Best trade-off frontier', points: front.map((r) => [r.tw, r.endurance]).sort((x, y) => x[0] - y[0]), color: PALETTE[2], width: 2 }, { name: 'Current', points: [[ctx.metrics.tw, ctx.metrics.endurance]], color: '#fff', scatter: true, r: 6 }],
        xLabel: 'Thrust-to-weight', yLabel: 'Flight time min', y2Label: '', xMin: undefined, xMax: undefined, yLeft: null, markers: [{ x: 1.8, label: 'T/W 1.8', color: '#ffb020' }] });
      this.side([['Builds', sw.length], ['Passing', ok.length], ['On frontier', front.length]], 'Endurance vs power margin', 'Every dot is one motor, prop and battery combination. You cannot get both maximum flight time and maximum power. The frontier shows the best achievable trade-offs.');
    }
  }
}
