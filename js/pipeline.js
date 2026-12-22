// Shared analysis pipeline: analysis → printed parts → analysis with printed mass → checks, plus cost.
import { analyze } from './physics/analysis.js';
import { runChecks, loadedMax } from './physics/checks.js';
import { processPrinted, printedChecks } from './geometry/printed.js';
import { bomRows } from './export.js';
import { wiringPlan } from './wiring.js';

export function fullAnalysis(build, { discharge = true } = {}) {
  const a0 = analyze(build, { dischargeCurve: false });
  const printed = processPrinted(a0, build);
  const a = analyze(build, { printedItems: printed.items, dischargeCurve: discharge });
  const checks = runChecks(a, printedChecks(a, build, printed.summaries));
  let wiring = null;
  try { wiring = wiringPlan(a); checks.push(...wiring.checks); } catch (e) { console.warn('wiring plan failed', e); }
  return { a, printed, checks, wiring };
}

// Hardware cost estimate in USD. Known list prices plus an estimate for the battery (the catalog has no specific packs),
// at ~$0.80/Wh for LiPo (L).
export function costEstimate(a, printed) {
  const rows = bomRows(a, printed);
  const known = rows.reduce((s, r) => s + (r.total || 0), 0);
  const battery = a.r.pack.Wh * 0.8;
  return { total: known + battery, known, battery, unknown: rows.filter((r) => r.total == null).length - 1 };
}

// Endurance in minutes: full discharge sim when present, else the quick 0.85·C/I estimate scaled to DoD.
export const enduranceMin = (a) => (a.endurance ? a.endurance.time_s / 60 : a.quickHover_min * (a.build.usableFrac ?? 0.8) / 0.85);

export function metricsOf(res) {
  const { a, checks, printed } = res, full = loadedMax(a);
  return {
    auw: a.mp.mass, tw: a.max.tw, hover: a.hover.throttleMax, endurance: enduranceMin(a), gpw: a.hover.gPerW,
    maxI: full.total, motorI: full.current, cost: costEstimate(a, printed).total, cg: a.cgOffset_mm,
    survivable: a.ctrl.survivable, n: a.ctrl.n, yawOnly: a.ctrl.yawOnly,
    fails: checks.filter((c) => c.level === 'fail'), warns: checks.filter((c) => c.level === 'warn'),
  };
}
