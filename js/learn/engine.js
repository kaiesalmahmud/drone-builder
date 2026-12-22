// Trade-off engine: "what if I swap this part?" comparisons, one-click fixes for checks, and the
// mission-driven design assistant that searches the parts catalog.
import { FRAMES, LAYOUTS, MOTORS, PROPS, ESCS, PDBS, AVIONICS } from '../data/components.js';
import { targetsFor } from '../data/purposes.js';
import { getTables, tablesFor } from '../physics/propulsion.js';
import { fullAnalysis, metricsOf } from '../pipeline.js';
import { autoAdapter, compatibleAdapter } from '../ui/panels.js';

const clone = (b) => { const c = structuredClone({ ...b, printed: [] }); c.printed = b.printed; return c; };

// --------------------------------------------------------------- slot alternatives
export const COMPARE_SLOTS = {
  frame: { label: 'Frame', options: () => Object.values(FRAMES).filter((f) => f.id !== 'custom').map((f) => ({ key: f.id, label: f.name.replace(/\s*\(.*\)/, ''), sub: `${LAYOUTS[f.layout].name} · ${f.wheelbase} mm`, apply: (b) => { b.frameId = f.id; } })), current: (b) => b.frameId },
  motor: { label: 'Motor', options: () => Object.values(MOTORS).map((m) => ({ key: m.id, label: m.id, sub: `Kv ${m.kv} · ${m.iCont} A · ${m.mass_g} g`, apply: (b) => { b.motorId = m.id; autoAdapter(b, true); } })), current: (b) => b.motorId },
  prop: { label: 'Propeller', options: (b) => Object.values(PROPS).map((p) => ({ key: p.id, label: `${tablesFor(b.motorId, p.id).length ? '● ' : '○ '}${p.id.replace('KDE-', '')}`, sub: `${p.d}×${p.p}" ${p.blades}-blade`, apply: (x) => { x.propId = p.id; autoAdapter(x, true); } })), current: (b) => b.propId },
  esc: { label: 'ESC', options: () => Object.values(ESCS).map((e) => ({ key: e.id, label: e.id, sub: `${e.iCont} A · ${e.cells[0]}–${e.cells[1]}S · ${e.mass_g} g`, apply: (b) => { b.escId = e.id; } })), current: (b) => b.escId },
  cells: { label: 'Cell count', options: () => [3, 4, 6, 8, 10, 12].map((S) => ({ key: S, label: `${S}S`, sub: `${(S * 3.7).toFixed(1)} V nominal`, apply: (b) => { b.battery.cells = S; } })), current: (b) => b.battery.cells },
  capacity: { label: 'Capacity', options: () => [5000, 8000, 10000, 12000, 16000, 22000, 30000].map((c) => ({ key: c, label: `${c / 1000} Ah`, sub: '', apply: (b) => { b.battery.capacity = c; } })), current: (b) => b.battery.capacity },
  pdb: { label: 'Power module', options: () => Object.values(PDBS).map((p) => ({ key: p.id, label: p.name, sub: `${p.iCont} A`, apply: (b) => { b.pdb = p.id; } })), current: (b) => b.pdb },
  layout: { label: 'Layout (custom frame)', options: () => Object.entries(LAYOUTS).map(([k, l]) => ({ key: k, label: l.name, sub: `${l.motors.length} motors`, apply: (b) => { const f = FRAMES[b.frameId]; b.customFrame = { ...b.customFrame, ...(b.frameId === 'custom' ? {} : { wheelbase: f.wheelbase, armTube: f.armTube, hubDia: f.hubDia, mass_g: f.mass_g, mtow_g: f.mtow_g, gearHeight: f.gearHeight, gearSpread: f.gearSpread }), layout: k }; b.frameId = 'custom'; } })), current: (b) => (b.frameId === 'custom' ? b.customFrame.layout : FRAMES[b.frameId].layout) },
};

// Evaluate every option for a slot. Returns rows sorted as listed, with metrics and fails.
export function compareSlot(build, slot) {
  const S = COMPARE_SLOTS[slot]; if (!S) return [];
  const cur = S.current(build);
  return S.options(build).map((o) => {
    const b = clone(build); o.apply(b);
    try { const res = fullAnalysis(b); return { ...o, current: o.key === cur, m: metricsOf(res), build: b }; }
    catch (e) { return { ...o, current: o.key === cur, error: e.message }; }
  });
}

// --------------------------------------------------------------- one-click fixes
export const AUTOFIX = {
  adapter: { label: 'Use compatible adapter', when: a=>!!compatibleAdapter(a.build), run: (B) => autoAdapter(B, true) },
  esc: {
    label: 'Pick right-sized ESC',
    run: (B, a) => {
      const need = 1.2 * a.max.opFull.current, S = B.battery.cells;
      const ok = Object.values(ESCS).filter((e) => S >= e.cells[0] && S <= e.cells[1] && e.iCont >= need).sort((x, y) => x.iCont - y.iCont);
      if (ok[0]) B.escId = ok[0].id; else B.escId = Object.values(ESCS).sort((x, y) => y.iCont - x.iCont)[0].id;
    },
  },
  cells: {
    label: 'Choose a valid cell count',
    run: (B, a) => {
      const r = a.r, ranges = [r.motor.cells, r.esc.cells, r.pdb.cells]; if (B.avionics?.ubec) ranges.push(AVIONICS.ubec.cells);
      const lo = Math.max(...ranges.map((x) => x[0])), hi = Math.min(...ranges.map((x) => x[1]));
      if (lo <= hi) B.battery.cells = Math.min(hi, Math.max(lo, B.battery.cells));
    },
  },
  dod: { label: 'Set 80% usable', run: (B) => { B.usableFrac = 0.8; } },
  // lowest common C rating that keeps full-throttle current within 60% of the pack's limit
  crate: {
    label: 'Choose a high-enough C rating',
    run: (B, a) => { const need = a.max.currentFull / 0.6 / (B.battery.capacity / 1000 * (B.battery.packs || 1)); B.battery.cRating = [25, 35, 50, 75, 100].find((c) => c >= need) ?? 100; },
  },
  centre: { label: 'Centre the payload', run: (B) => { B.payload.offset[0] = 0; B.payload.offset[2] = 0; } },
  ppnnpn: { label: 'Use PPNNPN pattern', when: (a) => a.r.layoutKey === 'hexx' && a.build.hexPattern !== 'PPNNPN', run: (B) => { B.hexPattern = 'PPNNPN'; } },
  rid: { label: 'Keep CubeID only', when: (a) => a.build.avionics?.ruko, run: (B) => { B.avionics.ruko = 0; B.avionics.cubeid = 1; } },
};

// --------------------------------------------------------------- design assistant
// mission: { payload_g, endurance_min, redundancy: 'any'|'motorout', maxSize_mm }
export async function suggestBuilds(mission, base, onProgress = () => {}, rankInventory = null) {
  const goal = {...base.mission,...mission};
  const {tw:[minLift],hover:[hoverPct]}=targetsFor({mission:goal});
  const T = getTables(), combos = [];
  for (const f of Object.values(FRAMES)) {
    if (f.id === 'custom') continue;
    if (mission.maxSize_mm && f.wheelbase > mission.maxSize_mm) continue;
    const L = LAYOUTS[f.layout], maxD = Math.sin(Math.PI / L.arms) * f.wheelbase * 0.95;
    if (mission.redundancy === 'motorout' && L.motors.length < 6) continue;
    for (const list of Object.values(T)) for (const t of list) {
      const p = PROPS[t.prop], m = MOTORS[t.motor]; if (!p || !m) continue;
      if (m.kit && m.kit.frameId !== f.id) continue; // sold as a set with its frame
      if (p.d * 25.4 > maxD || p.d > m.maxPropIn || t.cells > f.maxCells) continue;
      combos.push({ f, t });
    }
  }
  const caps = [5000, 8000, 10000, 12000, 16000, 22000, 30000];
  const out = []; let n = 0, evaluated = 0;
  for (const { f, t } of combos) {
    for (const packs of [1, 2]) {
      for (const cap of caps) {
        if (packs === 2 && cap < 12000) continue;
        const b = structuredClone({ ...base, printed: [] });
        Object.assign(b, { mission:goal, frameId: f.id, motorId: t.motor, propId: t.prop, bladeScrew: PROPS[t.prop].d <= 12.5 ? 'M3' : 'M4', hexPattern: 'PNPNPN', pdb: 'kore', escId: 'KDE-UAS95HVC' });
        b.battery = { ...b.battery, chem: 'lipo', cells: t.cells, capacity: cap, packs, mass_g_override: null, cRating: 25 };
        b.payload = { ...b.payload, mass_g: mission.payload_g, offset: [0, b.payload.offset[1], 0] };
        const kit = MOTORS[t.motor].kit; if (kit) Object.assign(b, kit);
        autoAdapter(b, true);
        let res; evaluated++;
        try { res = fullAnalysis(b, { discharge: false }); } catch { break; }
        if (!kit) AUTOFIX.esc.run(b, res.a);
        // The right-sized ESC changes both current limits and mass. Screen that
        // configuration, not the placeholder used to estimate motor current.
        if (!kit && b.escId !== 'KDE-UAS95HVC') res = fullAnalysis(b, { discharge: false });
        const m = metricsOf(res);
        const blocking = m.fails;
        // heavier packs only make hover throttle, T/W and MTOW worse: stop this sweep once they fail
        if (m.tw < minLift || m.hover*100 > hoverPct || blocking.some((c) => c.id === 'mtow')) break;
        if (!blocking.length) out.push({ b, m });
      }
    }
    if (++n % 2 === 0) { onProgress(0.5 * n / combos.length); await new Promise((r) => setTimeout(r)); }
  }
  // Full checks after the ESC change, including candidates with short flight times.
  const pool = [];
  for (const [i, c] of out.entries()) {
    const res = fullAnalysis(c.b);
    c.m = metricsOf(res);
    if (!c.m.fails.length && res.wiring && c.m.tw >= minLift && c.m.hover*100 <= hoverPct
        && (mission.redundancy !== 'motorout' || c.m.survivable === c.m.n)) {
      if (rankInventory) c.stock = rankInventory(res);
      pool.push(c);
    }
    if (i % 3 === 0) { onProgress(0.5 + 0.5 * i / out.length); await new Promise(r => setTimeout(r)); }
  }
  const meets = pool.filter((c) => c.m.endurance >= mission.endurance_min);
  const picks = [];
  const add = (tag, c, why) => { if (c && !picks.some((p) => p.c === c)) picks.push({ tag, c, why }); };
  const byEnd = [...pool].sort((x, y) => y.m.endurance - x.m.endurance);
  const byCost = [...(meets.length ? meets : pool)].sort((x, y) => x.m.cost - y.m.cost);
  const byRob = [...(meets.length ? meets : pool)].filter((c) => c.m.survivable === c.m.n).sort((x, y) => y.m.endurance - x.m.endurance);
  const byMargin = [...(meets.length ? meets : pool)].sort((x, y) => y.m.tw - x.m.tw);
  add('Longest flight', byEnd[0], 'Longest simulated hover among the designs checked.');
  add(meets.length ? 'Cheapest that meets the target' : 'Cheapest viable', byCost[0], 'Lowest estimated cost among matching designs in this search.');
  add('Motor-out tolerant', byRob[0], 'Survives any single motor failure with full control. Costs extra motors, mass and money.');
  add('Most power margin', byMargin[0], 'The highest thrust-to-weight: best in wind and with heavier future payloads, at some cost in flight time.');
  onProgress(1);
  return { picks, evaluated, viable: pool.length, pool: rankInventory ? pool : undefined, meets: meets.length };
}

export function explainBuild(b, m) {
  const f = FRAMES[b.frameId], L = LAYOUTS[f.layout], p = PROPS[b.propId], mo = MOTORS[b.motorId];
  const bits = [];
  bits.push(`${L.name} on the ${f.name.replace(/\s*\(.*\)/, '')}: ${L.motors.length} motors${m.survivable === m.n ? ', survives any single motor failure' : m.n <= 4 ? ', no motor-out tolerance' : `, motor-out: ${m.survivable}/${m.n} full + ${m.yawOnly} yaw-only`}.`);
  bits.push(`${p.d}" ${p.blades}-blade props on ${mo.kv} Kv motors at ${b.battery.cells}S → ${(m.hover * 100).toFixed(0)}% hover throttle, ${m.gpw.toFixed(1)} g/W.`);
  bits.push(`${b.battery.packs > 1 ? b.battery.packs + '× ' : ''}${b.battery.capacity / 1000} Ah pack.`);
  return bits.join(' ');
}
