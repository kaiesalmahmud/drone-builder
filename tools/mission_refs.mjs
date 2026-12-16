// Builds js/data/mission_refs.json: for every mission, the scores of all reference designs from the parts
// catalog (frame × KDE-tested motor/prop/voltage × battery size) that meet the brief, plus the best
// design on each axis. Run after changing parts or missions:  node tools/mission_refs.mjs
// Only some briefs (keeps the rest of the file):              node tools/mission_refs.mjs c2027-01 trainer
import fs from 'node:fs';
import { setTables, getTables } from '../js/physics/propulsion.js';
import { defaultBuild, FRAMES, LAYOUTS, PROPS, MOTORS } from '../js/data/components.js';
import { fullAnalysis, metricsOf } from '../js/pipeline.js';
import { autoAdapter } from '../js/ui/panels.js';
import { AUTOFIX } from '../js/learn/engine.js';
import { MISSIONS, CHALLENGES, AXES, missionStatus, registerChallenges } from '../js/data/missions.js';

setTables(JSON.parse(fs.readFileSync(new URL('../js/data/kde_tables.json', import.meta.url))));
const T = getTables();
registerChallenges(JSON.parse(fs.readFileSync(new URL('../community/challenges.json', import.meta.url))).challenges);
const CAPS = [1800, 2200, 2600, 3000, 3300, 4000, 4500, 5000, 5500, 6000, 7000, 8000, 9000, 10000, 12000, 14000, 16000, 18000, 20000, 22000, 25000, 28000, 30000];
const only = process.argv.slice(2), file = new URL('../js/data/mission_refs.json', import.meta.url);
const out = { generated: new Date().toISOString().slice(0, 10), missions: only.length && fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)).missions : {} };

for (const ms of [...MISSIONS, ...CHALLENGES].filter((m) => !only.length || only.includes(m.id))) {
  const t0 = Date.now(); const rows = []; let evaluated = 0;
  for (const f of Object.values(FRAMES)) {
    if (f.id === 'custom') continue;
    const L = LAYOUTS[f.layout], maxD = Math.sin(Math.PI / L.arms) * f.wheelbase * 0.95;
    const patterns = f.layout === 'hexx' ? ['PNPNPN', 'PPNNPN'] : ['PNPNPN'];
    for (const list of Object.values(T)) for (const t of list) {
      const p = PROPS[t.prop], mo = MOTORS[t.motor]; if (!p || !mo) continue;
      if (p.d * 25.4 > maxD || p.d > mo.maxPropIn || t.cells > f.maxCells) continue;
      for (const hexPattern of patterns) for (const packs of [1, 2]) for (const cap of CAPS) {
        if (packs === 2 && cap < 8000) continue;
        const b = defaultBuild('quad');
        Object.assign(b, { name: 'reference', frameId: f.id, motorId: t.motor, propId: t.prop, bladeScrew: p.d <= 12.5 ? 'M3' : 'M4', hexPattern, pdb: 'kore' });
        b.battery = { ...b.battery, chem: 'lipo', cells: t.cells, capacity: cap, packs, cRating: 25 };
        b.payload = { ...b.payload, mass_g: ms.payload_g };
        b.mission = { ...b.mission, purpose: ms.purpose, payload_g: ms.payload_g };
        if (ms.env) b.env = { ...b.env, ...ms.env };
        autoAdapter(b, true);
        evaluated++;
        let r; try { r = fullAnalysis(b, { discharge: false }); } catch { break; }
        AUTOFIX.esc.run(b, r.a); AUTOFIX.crate.run(b, r.a); r = fullAnalysis(b, { discharge: false });
        const m = metricsOf(r);
        if (r.a.hover.saturated || m.tw < 1.2 || m.fails.some((c) => c.id === 'mtow')) break; // bigger packs only get worse
        const quick = missionStatus(ms, m, r.a);
        if (!quick.req.every((q) => q.ok || q.k === 'endurance')) continue;
        const full = fullAnalysis(b), mf = metricsOf(full), st = missionStatus(ms, mf, full.a);
        if (!st.done) continue;
        rows.push({ s: st.scores, b: { frameId: b.frameId, motorId: b.motorId, propId: b.propId, adapterId: b.adapterId, escId: b.escId, hexPattern, bladeScrew: b.bladeScrew, cells: t.cells, capacity: cap, packs, cRating: b.battery.cRating } });
      }
    }
  }
  const ref = { n: rows.length, evaluated, best: {} };
  for (const ax of AXES) {
    ref[ax.k] = rows.map((r) => +r.s[ax.k].toFixed(ax.k === 'cost' ? 0 : 2));
    const sorted = [...rows].sort((x, y) => (ax.better === 'low' ? x.s[ax.k] - y.s[ax.k] : y.s[ax.k] - x.s[ax.k]));
    if (sorted[0]) ref.best[ax.k] = sorted[0].b;
  }
  out.missions[ms.id] = ref;
  if (!rows.length) console.warn(`WARNING: no reference design meets “${ms.title}”; the brief cannot be met with the catalog's parts.`);
  console.log(`${ms.id.padEnd(9)} ${String(rows.length).padStart(4)} designs meet the brief (of ${evaluated} tried) in ${((Date.now() - t0) / 1000).toFixed(1)} s` +
    (rows.length ? ` · cost $${Math.min(...ref.cost)}–${Math.max(...ref.cost)} · time ${Math.min(...ref.endurance)}–${Math.max(...ref.endurance)} min` : ''));
}
const ids = new Set([...MISSIONS, ...CHALLENGES].map((m) => m.id)); for (const k of Object.keys(out.missions)) if (!ids.has(k)) delete out.missions[k];
fs.writeFileSync(file, JSON.stringify(out));
