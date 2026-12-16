import fs from 'node:fs';
import { setTables, PropulsionUnit, findTable, propCoefficients, validateAgainstTable, fitCoefficients } from '../js/physics/propulsion.js';
import { MOTORS, PROPS, PRESETS, defaultBuild } from '../js/data/components.js';
import { acai } from '../js/physics/acai.js';
import { analyze } from '../js/physics/analysis.js';
setTables(JSON.parse(fs.readFileSync(new URL('../js/data/kde_tables.json', import.meta.url))));
let fails = 0; const ok = (c, msg) => { console.log((c ? 'PASS ' : 'FAIL ') + msg); if (!c) fails++; };

// 1. Table reproduction at test voltage
for (const [m, p, s] of [['KDE4215XF-465','KDE-CF185-DP',6],['KDE5215XF-330','KDE-CF215-TP',4],['KDE7215XF-135','KDE-CF275-DP',12],['KDE2814XF-515','KDE-CF125-TP',4]]) {
  const u = new PropulsionUnit({ motor: MOTORS[m], prop: PROPS[p], cells: s, rho: 1.11 });
  const t = findTable(m, p, s);
  let worst = 0;
  for (const r of t.rows) { const o = u.at(r.thr, t.volt); worst = Math.max(worst, Math.abs(o.thrust_g - r.g) / r.g); }
  ok(worst < 0.03, `${m}+${p}@${s}S table reproduction worst thrust err ${(worst*100).toFixed(1)}% (rpm-fit err ${(u.fitErr*100).toFixed(1)}%)`);
}
// 2. Fitted coefficients vs published
for (const p of ['KDE-CF185-DP','KDE-CF215-DP','KDE-CF275-DP','KDE-CF215-TP']) {
  const pub = PROPS[p]; const { ct, cq } = propCoefficients({ ...pub, ct: undefined, cq: undefined });
  ok(Math.abs(ct-pub.ct)/pub.ct < 0.08 && Math.abs(cq-pub.cq)/pub.cq < 0.10, `${p} fitted Ct ${ct.toFixed(4)} (pub ${pub.ct}) Cq ${cq.toFixed(5)} (pub ${pub.cq})`);
}
// 3. Model mode vs table (unsupported pairings rely on it)
{
  const t = findTable('KDE4215XF-465','KDE-CF185-DP',6);
  const v = validateAgainstTable(MOTORS['KDE4215XF-465'], PROPS['KDE-CF185-DP'], t);
  const eT = Math.max(...v.map(r=>Math.abs(r.errT))), eP = Math.max(...v.slice(2).map(r=>Math.abs(r.errP)));
  ok(eT < 0.1, `model-mode thrust at table rpm within ${(eT*100).toFixed(1)}%`); console.log('   model power err (rows>=50%)', (eP*100).toFixed(1)+'%');
}
// 4. ACAI: Du et al. hexacopter PNPNPN, d=0.275, K=6.125, kmu=0.1, m=1.535  → healthy 1.4861, failures 0
{
  const d = 0.275, K = 6.125, kmu = 0.1, W = 1.535 * 9.80;
  const ang = [0, 60, 120, 180, 240, 300].map(a => a * Math.PI / 180);
  const spin = [1, -1, 1, -1, 1, -1];
  const B = [ang.map(()=>1), ang.map(a=>-d*Math.sin(a)), ang.map(a=>d*Math.cos(a)), spin.map(s=>s*kmu)];
  const h = acai(B, ang.map(()=>K), [W,0,0,0]);
  ok(Math.abs(h - 1.4861) < 0.01, `ACAI healthy hex = ${h.toFixed(4)} (paper 1.4861)`);
  const f1 = acai(B, ang.map((_, j)=> j===0?0:K), [W,0,0,0]);
  ok(Math.abs(f1) < 1e-6, `ACAI hex PNPNPN motor-1 failure = ${f1.toExponential(2)} (paper 0)`);
  const spin2 = [1, 1, -1, -1, 1, -1];
  const B2 = [B[0], B[1], B[2], spin2.map(s=>s*kmu)];
  const surv = ang.filter((_, i) => acai(B2, ang.map((_, j)=> j===i?0:K), [W,0,0,0]) > 1e-6).length;
  ok(surv === 4, `PPNNPN survives ${surv}/6 single failures (paper 4)`);
}
// 5. Full analyses of presets
for (const key of Object.keys(PRESETS)) {
  const b = defaultBuild(key);
  const a = analyze(b);
  console.log(`\n[${key}] ${a.r.frame.name} | mode=${a.unit.mode}${a.unit.otherVoltage?' (other-V table)':''} | AUW ${(a.mp.mass).toFixed(2)} kg | T/W ${a.max.tw.toFixed(2)} | hover thr ${(a.hover.throttleMax*100).toFixed(0)}% | hover I ${a.hover.current.toFixed(1)} A @ ${a.hover.V.toFixed(1)} V | ${a.hover.gPerW.toFixed(2)} g/W`);
  console.log(`   endurance ${(a.endurance.time_s/60).toFixed(1)} min (${a.endurance.endReason}), quick ${a.quickHover_min.toFixed(1)} min | max I full ${a.max.currentFull.toFixed(0)} A | per-motor max ${a.max.opFull.current.toFixed(1)} A | tipM ${a.max.tipMach.toFixed(2)}`);
  console.log(`   ACAI healthy ${a.ctrl.healthy.toFixed(3)} | motor-out full ${a.ctrl.survivable}/${a.ctrl.n}, yaw-only ${a.ctrl.yawOnly} | expo ${a.expo.toFixed(2)} | CG off ${a.cgOffset_mm.toFixed(1)} mm | J diag ${[0,4,8].map(i=>a.mp.J[i].toFixed(3)).join(', ')}`);
  ok(a.max.tw > 1 && a.hover.current > 0 && isFinite(a.ctrl.healthy), `${key} analysis sane`);
}
process.exit(fails ? 1 : 0);
