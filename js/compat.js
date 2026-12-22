// Compatibility screening for part pickers (PCPartPicker-style): returns the reasons a part would break
// the current build, so dropdowns can hide or grey it out before any check has to complain.
import { FRAMES, MOTORS, PROPS, ESCS, ADAPTERS, LAYOUTS } from './data/components.js';

function maxPropMm(frame) {
  const L = LAYOUTS[frame.layout]; if (!L) return Infinity;
  return Math.sin(Math.PI / L.arms) * frame.wheelbase * 0.98; // tip-to-tip touching, small margin
}

/** Reasons (short strings) why `id` of `kind` does not fit build b. Empty array = compatible. */
export function incompat(kind, id, b) {
  const f = FRAMES[b.frameId], m = MOTORS[b.motorId], p = PROPS[b.propId], S = b.battery?.cells;
  const out = [];
  if (kind === 'frame') {
    const x = FRAMES[id]; if (!x || x.id === 'custom') return out;
    if (p && p.d * 25.4 > maxPropMm(x)) out.push(`your ${p.d}" props don't fit`);
    if (x.maxCells && S > x.maxCells) out.push(`max ${x.maxCells}S`);
  } else if (kind === 'motor') {
    const x = MOTORS[id]; if (!x) return out;
    if (p && p.d > x.maxPropIn) out.push(`max ${x.maxPropIn}" prop`);
    if (p && x.minPropIn && p.d < x.minPropIn) out.push(`needs ≥ ${x.minPropIn}" prop`);
    if (x.cells && S && (S < x.cells[0] || S > x.cells[1])) out.push(`${x.cells[0]}–${x.cells[1]}S only`);
  } else if (kind === 'prop') {
    const x = PROPS[id]; if (!x) return out;
    if (f && f.id !== 'custom' && x.d * 25.4 > maxPropMm(f)) out.push('too big for this frame');
    if (m && x.d > m.maxPropIn) out.push(`over the motor's ${m.maxPropIn}" max`);
    if (m && m.minPropIn && x.d < m.minPropIn) out.push(`under the motor's ${m.minPropIn}" min`);
  } else if (kind === 'esc') {
    const x = ESCS[id]; if (!x) return out;
    if (S && (S < x.cells[0] || S > x.cells[1])) out.push(`${x.cells[0]}–${x.cells[1]}S only`);
    if (m && x.iCont < m.iCont * 0.6) out.push(`${x.iCont} A is small for this motor`);
  } else if (kind === 'adapter') {
    const x = ADAPTERS[id]; if (!x) return out;
    if (p && x.blades !== p.blades) out.push(`${x.blades}-blade`);
    if (p && (p.d < x.propRange[0] || p.d > x.propRange[1])) out.push(`${x.propRange[0]}–${x.propRange[1]}" props`);
    if (m && x.motors && !x.motors.includes(m.id)) out.push('other motors');
    if (b.bladeScrew && x.screw !== b.bladeScrew) out.push(`${x.screw} screws`);
  }
  return out;
}

/**
 * Options for a picker: compatible parts first; incompatible ones hidden unless showAll (then disabled in Simple view
 * with the reason). The current choice always stays, flagged if incompatible.
 */
export function pickerOptions(kind, list, b, current, label, showAll, simple = true) {
  const opts = [];
  let hidden = 0;
  for (const x of list) {
    const why = incompat(kind, x.id, b), cur = x.id === current;
    if (why.length && !cur && !showAll && kind !== 'frame' && kind !== 'motor') { hidden++; continue; }
    opts.push({ value: x.id, disabled: simple && !cur && why.length > 0, conflict: why.length > 0, label: `${label(x)}${why.length ? ` (${why.join(', ')})` : ''}` });
  }
  opts.sort((a,b)=>Number(a.disabled)-Number(b.disabled));
  return { opts, hidden };
}
