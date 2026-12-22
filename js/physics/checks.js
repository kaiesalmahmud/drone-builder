// Design-check rule engine. Each rule returns { id, cat, level: pass|warn|fail|info, title, value, detail, src }.
// Thresholds follow the research report (eCalc traffic lights, KDE ratings, CubePilot/Holybro docs,
// Du et al. controllability). Items marked (L) are engineering judgement, not published limits.
import { tablesFor, findTable } from './propulsion.js';
import { AVIONICS } from '../data/components.js';
import { targetsFor } from '../data/purposes.js';

// Vertical gaps in mm. Offset Y moves in 5 mm increments.
export function payloadClearance(p, gearHeight) {
  const mount = -70 - p.offset[1] - p.size[1]/2;
  const ground = gearHeight + p.offset[1] - p.size[1]/2;
  const down = Math.ceil(-mount/5)*5;
  const up = (Math.floor(-ground/5)+1)*5;
  const fix = down+up>0 ? 'Use a shorter payload or taller gear.' :
    mount<0 ? 'Lower the payload by '+down+' mm.' :
    ground<=0 ? 'Raise the payload by '+up+' mm.' : '';
  // Leave a little adjustment room where the available travel permits it.
  const y=p.offset[1];
  const low=Math.max(-400,y+up), high=Math.min(100,y-down);
  const fitY=!fix || low>high ? null :
    mount<0 ? Math.max(low,high-10) : Math.min(high,low+5);
  return {mount,ground,fix,fitY};
}

const ECALC = 'https://ecalc.ch/calcinclude/help/xcoptercalchelp.htm';
const pct = (x) => `${(x * 100).toFixed(0)}%`;

/** Worst-case current (see fullThrottle in analysis.js): the one figure every check, export and screen uses. */
export const loadedMax = ({ max: { opFull, currentFull } }) => ({ current: opFull.current, power: opFull.power, total: currentFull, volts: opFull.volts });

/** Every part with a voltage window, as cells in series. `plain` is the wording the lessons use. */
export function voltageLimits({ r: { motor, esc, pdb, frame }, build }) {
  const list = [{ name: `Motor ${motor.id}`, plain: 'motors take', cells: motor.cells }, { name: `ESC ${esc.id}`, plain: 'speed controllers take', cells: esc.cells }, { name: pdb.name, plain: 'power board takes', cells: pdb.cells }];
  if (frame.maxCells && frame.id !== 'custom') list.push({ name: `Frame ${frame.name}`, plain: 'frame is meant for', cells: [1, frame.maxCells] });
  if (build.avionics?.ubec) list.push({ name: 'KDE-UBECUVC', plain: 'voltage regulator takes', cells: AVIONICS.ubec.cells });
  return list;
}

export function runChecks(a, printedReport = []) {
  const out = [];
  const add = (c) => out.push(c);
  const { r, hover, max, build } = a;
  const { motor, esc, prop, adapter, pdb, pack, frame } = r;
  const nR = a.rotors.length;

  if (!build.avionics?.cube) add({ id: 'controller', cat: 'Avionics', level: 'fail',
    title: 'Missing flight controller', value: 'No controller selected',
    detail: 'The simulator assumes a controller coordinating the motors. Select the flight controller in Avionics before using this design.' });

  // ---------- Performance
  const tw = max.tw, tg = targetsFor(build);
  add({ id: 'tw', cat: 'Performance', level: tw >= tg.tw[0] ? 'pass' : tw >= tg.tw[1] ? 'warn' : 'fail', title: 'Thrust-to-weight', value: tw.toFixed(2),
    detail: `Max thrust ${(max.thrustN / 9.80665).toFixed(1)} kgf vs AUW ${a.mp.mass.toFixed(2)} kg at loaded nominal voltage. Target for ${tg.label.toLowerCase()}: ≥ ${tg.tw[0]} (caution below ${tg.tw[0]}, fail below ${tg.tw[1]}).`, src: ECALC });
  const ht = hover.throttleMax;
  add({ id: 'hover', cat: 'Performance', level: hover.saturated ? 'fail' : ht * 100 <= tg.hover[0] ? 'pass' : ht * 100 <= tg.hover[1] ? 'warn' : 'fail', title: 'Hover throttle (ESC command)', value: pct(ht),
    detail: hover.saturated ? 'Cannot hover: required thrust exceeds maximum.' : `Highest rotor needs ${pct(ht)}. Target for ${tg.label.toLowerCase()}: ≤ ${tg.hover[0]}% to keep headroom for manoeuvres and wind.${ht < 0.3 ? ' Very low hover throttle: over-propped or over-volted, efficiency suffers.' : ''}`, src: ECALC });
  const gw = hover.gPerW;
  add({ id: 'eff', cat: 'Performance', level: gw >= 6 ? 'pass' : gw >= 4 ? 'warn' : 'fail', title: 'Specific thrust at hover', value: `${gw.toFixed(2)} g/W`, detail: 'Propulsion efficiency at the hover point (excludes avionics).', src: ECALC });
  if (r.frame.mtow_g) {
    const mt = a.mp.mass * 1000 / r.frame.mtow_g;
    add({ id: 'mtow', cat: 'Structure', level: mt <= 0.9 ? 'pass' : mt <= 1 ? 'warn' : 'fail', title: 'Frame MTOW', value: `${a.mp.mass.toFixed(2)} / ${+(r.frame.mtow_g / 1000).toFixed(2)} kg`, detail: `Manufacturer max take-off weight (${r.frame.conf === 'H' ? 'manufacturer' : 'reseller'} figure).`, src: r.frame.src });
  }

  // ---------- Propulsion compatibility
  const exact = findTable(motor.id, prop.id, pack.S), anyT = tablesFor(motor.id, prop.id);
  if (exact) add({ id: 'pair', cat: 'Compatibility', level: 'pass', title: `Motor + prop + voltage tested by ${exact.source || 'KDE'}`, value: `${pack.S}S`, detail: `Operating points come straight from the ${exact.source ? exact.source + ' test table' : 'KDE dynamometer sweep'}.`, src: motor.src });
  else if (anyT.length) add({ id: 'pair', cat: 'Compatibility', level: 'warn', title: 'Voltage not tested with this prop', value: `${pack.S}S`, detail: `${motor.source || 'KDE'} tested ${motor.id} + ${prop.id} only at ${anyT.map((t) => t.cells + 'S').join(', ')}. Results are extrapolated from that sweep.`, src: motor.src });
  else add({ id: 'pair', cat: 'Compatibility', level: 'fail', title: 'Unsupported motor + prop pairing', value: motor.source ? 'no test data' : 'no KDE data',
    detail: `${motor.source || 'KDE'} publishes no test data for ${motor.id} + ${prop.id}. Results use the calibrated physics model (confidence L).${motor.minPropIn && prop.d < motor.minPropIn ? ` ${motor.id} is specified for ${motor.minPropIn}–${motor.maxPropIn}" props.` : ''}`, src: motor.src });
  if (prop.d > motor.maxPropIn) add({ id: 'propsize', cat: 'Compatibility', level: 'fail', title: 'Prop larger than motor maximum', value: `${prop.d}" > ${motor.maxPropIn}"`, detail: 'Exceeds the prop range the motor maker recommends; overheating risk.', src: motor.src });

  if (adapter) {
    const problems = [];
    if (adapter.blades !== prop.blades) problems.push(`${adapter.blades}-blade adapter on a ${prop.blades}-blade prop`);
    if (adapter.screw !== build.bladeScrew) problems.push(`adapter is for ${adapter.screw} blade screws but blades use ${build.bladeScrew}`);
    if (prop.d < adapter.propRange[0] || prop.d > adapter.propRange[1]) problems.push(`prop ${prop.d}" outside adapter range ${adapter.propRange.join('–')}"`);
    if (adapter.motors && !adapter.motors.includes(motor.id)) problems.push(`not listed for ${motor.id}`);
    add({ id: 'adapter', cat: 'Compatibility', level: problems.length ? 'fail' : 'pass', title: `Prop adapter ${adapter.id}`, value: problems.length ? 'mismatch' : 'ok',
      detail: problems.length ? problems.join('; ') + (/^KDE/.test(prop.id) ? '. KDE moved 15.5–21.5" blades from M3 to M4 screws; check the physical blades.' : '.') : 'Blade count, screw size, prop range and motor all match.', src: adapter.src });
  } else add({ id: 'adapter', cat: 'Compatibility', level: 'fail', title: 'No prop adapter selected', value: '—', detail: 'The blades need a matching adapter.', src: '' });

  // ---------- Electrical
  const limits = voltageLimits(a), bad = limits.filter(({ cells: [lo, hi] }) => pack.S < lo || pack.S > hi), range = ([lo, hi]) => (lo > 1 ? `${lo}–${hi}S` : `up to ${hi}S`);
  add({ id: 'volt', cat: 'Electrical', level: bad.length ? 'fail' : 'pass', title: 'Voltage window', value: `${pack.S}S`,
    detail: bad.length ? bad.map((x) => `${x.name}: ${range(x.cells)}`).join('; ') : limits.map((x) => `${x.name.startsWith('Frame ') ? 'Frame' : x.name.split(' ').slice(-1)[0]} ${range(x.cells)}`).join(' · '), src: '' });
  if (pdb.id === 'pm07') add({ id: 'pm07label', cat: 'Electrical', level: 'info', title: 'PM07 voltage range', value: '2–12S', detail: 'Holybro documents the PM07 for 2–12S packs. Check the label on your unit, since listings sometimes differ.', src: pdb.src });

  const loaded = loadedMax(a), iMaxMotor = loaded.current, iHoverMotor = hover.motorCurrentMax;
  const mRatio = iMaxMotor / motor.iCont;
  add({ id: 'motorI', cat: 'Electrical', level: mRatio < 0.7 ? 'pass' : mRatio <= 1 ? 'warn' : 'fail', title: 'Motor current at full throttle', value: `${iMaxMotor.toFixed(1)} / ${motor.iCont} A`,
    detail: `Fresh battery at 100% throttle, ${loaded.volts.toFixed(1)} V under that load, vs ${motor.id} continuous rating (180 s, ≥5 mph airflow). Power ${loaded.power.toFixed(0)} W vs ${motor.pCont} W.${mRatio > 1 ? ' Limit with MOT_SPIN_MAX / lower voltage, or accept bursts < 2 s only.' : ''}`, src: motor.src });
  const eRatio = iMaxMotor / esc.iCont;
  add({ id: 'escI', cat: 'Electrical', level: eRatio <= 0.85 ? 'pass' : eRatio <= 1 ? 'warn' : 'fail', title: 'ESC current at full throttle', value: `${iMaxMotor.toFixed(1)} / ${esc.iCont} A`,
    detail: `eCalc warns above 85% of continuous; recommend ESC continuous ≥ 1.2× max motor current (${(1.2 * iMaxMotor).toFixed(0)} A). Peak ${esc.iPeak} A for 5 s.`, src: esc.src });
  const iTot = loaded.total, iHov = hover.current;
  const pdbLvl = iTot <= pdb.iCont ? 'pass' : iHov <= pdb.iCont * 0.8 && iTot <= pdb.iSurge ? 'warn' : 'fail';
  add({ id: 'pdb', cat: 'Electrical', level: pdbLvl, title: `${pdb.short || pdb.name} current`, value: `${iTot.toFixed(0)} A max / ${iHov.toFixed(0)} A hover`,
    detail: `Rated ${pdb.iCont} A continuous, ${pdb.iSurge} A surge. Full throttle is ${(iTot / pdb.iCont).toFixed(1)}× continuous.${pdb.id === 'kore' ? ' Confirm whether ESC current actually routes through the Kore sense path.' : ''}`, src: pdb.src });
  if (pdb.connectorA) add({ id: 'xt60', cat: 'Electrical', level: iHov <= pdb.connectorA ? (iTot <= pdb.connectorA ? 'pass' : 'warn') : 'fail', title: 'PM07 pre-soldered XT60', value: `${pdb.connectorA} A cont.`, detail: `Hover ${iHov.toFixed(0)} A, max ${iTot.toFixed(0)} A. Replace with XT90/AS150 for this build.`, src: pdb.src });
  const cr = iTot / pack.iMaxC;
  add({ id: 'crate', cat: 'Electrical', level: cr <= 0.6 ? 'pass' : cr <= 1 ? 'warn' : 'fail', title: 'Battery C-rating', value: `${iTot.toFixed(0)} / ${pack.iMaxC.toFixed(0)} A`, detail: `${pack.P}× ${pack.S}S ${Math.round(pack.capAh / pack.P * 1000)} mAh ${pack.cRating}C. Real-world C ratings are optimistic; keep max draw ≤ 60%.`, src: '' });
  const dod = build.usableFrac ?? 0.85;
  add({ id: 'dod', cat: 'Electrical', level: dod <= 0.8 ? 'pass' : dod <= 0.9 ? 'warn' : 'fail', title: 'Battery depth of discharge', value: pct(dod), detail: 'Usable fraction for endurance. ≤ 80% extends pack life.', src: ECALC });
  if (a.endurance) {
    const er = a.endurance.endReason;
    add({ id: 'sag', cat: 'Electrical', level: er === 'capacity' ? 'pass' : 'warn', title: 'Voltage sag at end of flight', value: `${(a.endurance.vEnd / pack.S).toFixed(2)} V/cell`, detail: er === 'capacity' ? 'Flight ends on capacity, not on cut-off voltage.' : `Flight ends early on ${er}.`, src: '' });
  }
  add({ id: 'escproto', cat: 'Electrical', level: 'info', title: 'ESC protocol', value: 'PWM', detail: esc.id === 'BLS-20A' ? 'BLHeli_S also accepts DShot. The plan uses normal PWM on the main outputs (MOT_PWM_TYPE=0) because it works on every board.' : 'KDE documents no DShot or telemetry: set MOT_PWM_TYPE=0, use a throttle-based harmonic notch (no RPM telemetry).', src: esc.src });

  // ---------- Geometry
  const wb = frame.wheelbase, Dmm = prop.d * 25.4;
  const nArms = r.layout.arms;
  const limit = Math.sin(Math.PI / nArms) * wb; // tip-to-tip zero clearance (coax counts arms)
  const gap = limit - Dmm;
  add({ id: 'clear', cat: 'Geometry', level: gap >= 0.08 * Dmm ? 'pass' : gap >= 0.02 * Dmm ? 'warn' : 'fail', title: 'Prop tip clearance', value: `${gap.toFixed(0)} mm`,
    detail: `Max prop ≈ sin(180°/${nArms})·${wb} mm = ${limit.toFixed(0)} mm; prop ${Dmm.toFixed(0)} mm. Aim for 5–10% of D. Measure the real wheelbase.`, src: ECALC });
  if (build.payload?.mass_g > 0) {
    const {mount,ground,fix} = payloadClearance(build.payload,frame.gearHeight);
    if (fix) add({
      id: 'payloadfit', cat: 'Geometry', level:'warn', title:'Payload position',
      value: 'Mount '+mount+' mm · Ground '+ground+' mm',
      detail:fix+' Use the height slider in Avionics. Negative gaps indicate overlap.' });
  }
  const hubGap = (wb / 2 - frame.hubDia / 2) - Dmm / 2;
  if (hubGap < 10) add({ id: 'hubclear', cat: 'Geometry', level: hubGap < 0 ? 'fail' : 'warn', title: 'Prop to hub clearance', value: `${hubGap.toFixed(0)} mm`, detail: 'Prop disc reaches the centre plate/avionics.', src: '' });
  const tm = max.tipMach;
  add({ id: 'mach', cat: 'Geometry', level: tm < 0.5 ? 'pass' : tm < 0.6 ? 'warn' : 'fail', title: 'Prop tip Mach (full throttle)', value: tm.toFixed(2), detail: 'Above ~0.5–0.6 noise and losses rise sharply (L, rule of thumb).', src: '' });
  const cgo = a.cgOffset_mm, span = wb / 2;
  add({ id: 'cg', cat: 'Geometry', level: cgo <= 0.02 * span ? 'pass' : cgo <= 0.06 * span ? 'warn' : 'fail', title: 'CG horizontal offset', value: `${cgo.toFixed(1)} mm`,
    detail: `Offset from the thrust centre (${(cgo / span * 100).toFixed(1)}% of arm radius). Uneven per-motor load: worst rotor at ${pct(hover.throttleMax)} vs mean ${pct(hover.throttleAvg)}.`, src: '' });

  // ---------- Controllability (Du et al.)
  const c = a.ctrl;
  add({ id: 'acai', cat: 'Controllability', level: c.healthy > 0 ? 'pass' : 'fail', title: 'Hover controllability (ACAI)', value: c.healthy.toFixed(3), detail: 'Signed distance of the gravity wrench inside the attainable-wrench polytope, normalised by weight.', src: 'https://ar5iv.labs.arxiv.org/html/1403.5986' });
  const mo = c.survivable === c.n ? 'pass' : c.survivable + c.yawOnly === c.n ? 'warn' : nR <= 4 ? 'info' : 'fail';
  add({ id: 'motorout', cat: 'Controllability', level: mo, title: 'Single motor-out tolerance', value: `${c.survivable}/${c.n} full, ${c.yawOnly} yaw-only`,
    detail: c.survivable === c.n ? 'Every single-rotor failure leaves full 4-DOF control.' : nR <= 4 ? 'Quadrotors cannot hold full control after a motor loss (expected).'
      : `${c.n - c.survivable} failure case(s) lose yaw authority${c.yawOnly ? '; altitude/attitude can still be held while yawing' : ''}.${r.layoutKey === 'hexx' && build.hexPattern !== 'PPNNPN' ? ' Try the PPNNPN spin pattern (Du et al.: 4/6 survivable).' : ''}`, src: 'https://ar5iv.labs.arxiv.org/html/1403.5986' });

  // ---------- Regulatory / misc
  if (build.avionics?.cubeid && build.avionics?.ruko) add({ id: 'rid', cat: 'Compliance', level: 'info', title: 'Redundant Remote ID', value: 'CubeID + Ruko', detail: 'CubeID already provides FAA Standard Remote ID; the Ruko broadcast module is redundant (and its DoC status is unconfirmed).', src: AVIONICS.cubeid.src });
  if (!build.avionics?.cubeid && !build.avionics?.ruko && a.mp.mass > 0.25) add({ id: 'rid', cat: 'Compliance', level: 'fail', title: 'No Remote ID', value: '—', detail: 'FAA Part 89 requires Remote ID above 250 g.', src: '' });
  if (frame.id === 'd130x8' && r.layoutKey === 'x8coax') add({ id: 'coaxmount', cat: 'Compatibility', level: 'info', title: 'Coaxial motor mount for 30 mm arms', value: 'verify', detail: 'No Tarot coaxial mount for 30 mm tubes was found (Tarot makes 16/25 mm). A printed clamp template is available.', src: '' });

  // ---------- Data confidence
  const unv = [];
  for (const [label, rec] of [['Frame', frame], ['Motor', motor], ['ESC', esc], ['Prop', prop], ['Adapter', adapter], ['Power module', pdb]]) {
    if (!rec) continue;
    if (rec.conf === 'L' || rec.conf === 'GAP') unv.push(`${label} record (${rec.conf})`);
    for (const f of rec.unverified || []) unv.push(`${label}.${f}`);
  }
  if (a.unit.mode === 'model') unv.push('propulsion operating points (model mode)');
  add({ id: 'data', cat: 'Data', level: unv.length ? 'info' : 'pass', title: 'Unverified inputs', value: `${unv.length}`, detail: unv.length ? unv.join(', ') + '. Weigh / measure to upgrade confidence.' : 'All inputs from manufacturer data.', src: '' });

  for (const p of printedReport) out.push(...p);
  return out;
}

export function summarize(checks) {
  const s = { pass: 0, warn: 0, fail: 0, info: 0 };
  for (const c of checks) s[c.level]++;
  return s;
}
