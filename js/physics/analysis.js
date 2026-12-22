// Full design analysis of a build: mass properties, hover / max operating points, endurance,
// controllability, and the inputs the design-check engine and exports need.
import { resolve, rotorLayout, massItems } from './vehicle.js';
import { massProperties } from './massprops.js';
import { PropulsionUnit, airDensity, fitThrustExpo } from './propulsion.js';
import { controllability } from './acai.js';
import { v3, solve } from './math.js';
import { AVIONICS } from '../data/components.js';

const G = 9.80665;

// Minimum-norm per-rotor (upper-equivalent) thrust that produces wrench W: u = Bᵀ (B Bᵀ)⁻¹ W
function allocate(B, W) {
  const m = B.length, n = B[0].length;
  const BBt = Array.from({ length: m }, (_, i) => Array.from({ length: m }, (_, j) => B[i].reduce((s, x, k) => s + x * B[j][k], 0)));
  // regularise yaw row (can be tiny compared to thrust rows)
  for (let i = 0; i < m; i++) BBt[i][i] += 1e-12;
  const lam = solve(BBt, W);
  return Array.from({ length: n }, (_, k) => B.reduce((s, row, i) => s + row[k] * lam[i], 0));
}

/** Worst-case current: full throttle on a fresh battery, at the voltage the pack holds under that load. */
export function fullThrottle(unit, pack, n) {
  let volts = pack.vFull, op;
  for (let i = 0; i < 12; i++) { op = unit.max(volts); volts = (volts + pack.solve(op.power * n, 1).V) / 2; }
  return { ...op, volts };
}

export function analyze(build, { printedItems = [], dischargeCurve = true } = {}) {
  const r = resolve(build);
  const rotors = rotorLayout(build, r);
  const items = massItems(build, r, rotors, printedItems);
  const mp = massProperties(items);
  const W = mp.mass * G;
  const rho = airDensity(build.env?.alt_m ?? 0, build.env?.temp_C ?? 15);
  const unit = new PropulsionUnit({ motor: r.motor, prop: r.prop, cells: r.pack.S, rho });
  const kLower = build.coaxLowerFactor ?? 0.72;
  const kmu = unit.coef.cq * unit.D / unit.coef.ct; // yaw torque per unit thrust (m)

  const rel = rotors.map((q) => ({
    n: q.n, spin: q.spin, kmu, k: q.lower ? kLower : 1, kq: 1,
    pos: v3.sub([q.x, q.discY, q.z], mp.cg),
  }));
  // control matrix rows: T, L, M, N (shared with ACAI)
  const B = [rel.map((q) => q.k), rel.map((q) => -q.pos[2] * q.k), rel.map((q) => q.pos[0] * q.k), rel.map((q) => (q.spin === 'CW' ? 1 : -1) * q.kmu)];

  // ---- Hover (account for CG offset via allocation), iterate on loaded pack voltage
  const avI = Object.entries(build.avionics || {}).reduce((s, [id, on]) => s + (on ? (AVIONICS[id]?.current_A || 0) * on : 0), 0) + 0.3;
  let Vh = r.pack.ocv(0.5);
  let hover;
  const uH = allocate(B, [W, 0, 0, 0]);
  for (let it = 0; it < 4; it++) {
    const ops = uH.map((u) => unit.forThrust(Math.max(u, 0), Vh));
    const P = ops.reduce((s, o) => s + o.power, 0) + avI * Vh;
    const sol = r.pack.solve(P, 0.5);
    Vh = sol.V;
    hover = { ops, power: P, current: sol.I, V: Vh };
  }
  const hThr = hover.ops.map((o) => o.throttle);
  hover.throttleMax = Math.max(...hThr); hover.throttleAvg = hThr.reduce((a, b) => a + b, 0) / hThr.length;
  hover.saturated = hover.ops.some((o) => o.saturated);
  hover.gPerW = mp.mass * 1000 / (hover.power - avI * Vh);
  hover.rpm = hover.ops.reduce((s, o) => s + o.rpm, 0) / hover.ops.length;
  hover.motorCurrentMax = Math.max(...hover.ops.map((o) => o.current));

  // ---- Max thrust at loaded nominal voltage
  let Vm = r.pack.ocv(0.5), mx;
  for (let it = 0; it < 4; it++) {
    const op = unit.max(Vm);
    const P = op.power * rotors.length + avI * Vm;
    const sol = r.pack.solve(P, 0.5);
    Vm = sol.V; mx = { op, power: P, current: sol.I, V: Vm };
  }
  const thrustMaxN = rotors.reduce((s, q) => s + mx.op.thrustN * (q.lower ? kLower : 1), 0);
  // full-charge max (worst-case current)
  const opFull = fullThrottle(unit, r.pack, rotors.length);
  mx.opFull = opFull; mx.currentFull = opFull.current * rotors.length;
  mx.thrustN = thrustMaxN; mx.tw = thrustMaxN / W;
  mx.tipMach = unit.tipMach(opFull.rpm, build.env?.temp_C ?? 15);

  // ---- Endurance (hover) with sag-aware discharge
  let endurance = null;
  if (dischargeCurve) {
    // At fixed thrust the rotor RPM, torque and electrical power are voltage-independent (only the
    // throttle needed changes), so hover propulsion power is constant through the discharge.
    const Pprop = hover.ops.reduce((s, o) => s + o.power, 0);
    const powerFn = (V) => Pprop + avI * V;
    endurance = r.pack.discharge(powerFn, { usable: build.usableFrac ?? 0.85, dt: 2 });
  }
  const quickHover_min = 0.85 * r.pack.capAh / hover.current * 60;

  // ---- Controllability (umax in upper-equivalent thrust units)
  const umax = rotors.map(() => mx.op.thrustN);
  const ctrl = controllability(rel, umax, W);

  // ---- Coax pair loss (displayed)
  const coaxLoss = r.layoutKey === 'x8coax' ? 1 - Math.pow((1 + kLower) / 2, 1.5) : 0;

  // ---- ArduPilot-oriented numbers
  const expo = fitThrustExpo(unit, Vh);
  const thrustHoverFrac = W / thrustMaxN;

  return {
    build, r, rotors, items, mp, W, rho, unit, rel, B,
    hover, max: mx, endurance, quickHover_min, ctrl, coaxLoss, kLower,
    expo, thrustHoverFrac, avionicsCurrent: avI,
    cgOffset_mm: Math.hypot(mp.cg[0], mp.cg[2]) * 1000,
  };
}
