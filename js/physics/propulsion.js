// Propulsion model: KDE dynamometer tables where they exist, first-principles model otherwise.
//
// TABLE mode works in RPM space. A KDE sweep gives thrust, torque, electrical power and supply current
// versus RPM at the test voltage. At a fixed RPM those are (to first order) voltage independent, so for
// any battery voltage we only need the throttle→RPM map. We fit an effective motor equation
//      σ·V = a·rpm + b·I_motor(rpm)          (a ≈ 1/Kv_eff, b ≈ Rm_eff)
// to the sweep and solve it for other voltages. Air density scales thrust/torque linearly.
//
// MODEL mode (no sweep, e.g. an unsupported pairing) uses C_T/C_Q (published, fitted from any sweep
// with this prop, or Quan's empirical formula) and the DC-motor equivalent circuit (Dai, Quan et al. 2018).
import { makePchip, interp, bisect, lstsq, clamp } from './math.js';

export const RHO_TEST = 1.11;          // KDE test site, 3500 ft
const IN = 0.0254, G = 9.80665;

export function airDensity(alt_m = 0, temp_C = 15) {
  const T = 273.15 + temp_C;
  return (273.15 / T) * Math.pow(1 - 0.0065 * alt_m / T, 5.2561) * 1.293;
}

let TABLES = null;
export function setTables(json) { TABLES = json.tables; }
export function getTables() { return TABLES; }

export function findTable(motorId, propId, cells) {
  const list = TABLES?.[motorId]; if (!list) return null;
  return list.find((t) => t.prop === propId && t.cells === cells) || null;
}
export function tablesFor(motorId, propId) {
  return (TABLES?.[motorId] || []).filter((t) => t.prop === propId);
}

// C_T, C_Q from a sweep (mean of the top three rows, where the dyno is most accurate).
export function fitCoefficients(table, rho = RHO_TEST) {
  const D = table.diam_in * IN;
  const rows = table.rows.slice(-3);
  let ct = 0, cq = 0;
  for (const r of rows) {
    const n = r.rpm / 60;
    ct += (r.g / 1000 * G) / (rho * n * n * D ** 4);
    cq += r.Nm / (rho * n * n * D ** 5);
  }
  return { ct: ct / rows.length, cq: cq / rows.length };
}

// Best available coefficients for a prop: published > fitted from any sweep > Quan empirical.
export function propCoefficients(prop) {
  if (prop.ct && prop.cq) return { ct: prop.ct, cq: prop.cq, source: prop.coefConf === 'L' ? 'fitted (L)' : 'KDE curve PDF' };
  if (TABLES) {
    const fits = [];
    for (const list of Object.values(TABLES)) for (const t of list) if (t.prop === prop.id) fits.push(fitCoefficients(t));
    if (fits.length) {
      const ct = fits.reduce((s, f) => s + f.ct, 0) / fits.length, cq = fits.reduce((s, f) => s + f.cq, 0) / fits.length;
      return { ct, cq, source: `fitted from ${fits.length} KDE sweep(s)` };
    }
  }
  // Quan empirical (carbon props), B blades, φ = atan(P/(πD))
  const phi = Math.atan(prop.p / (Math.PI * prop.d)), B = prop.blades;
  // Check: CF185-DP gives C_T 0.0698 / C_Q 0.00355 vs KDE's published 0.0705 / 0.00323.
  const ct = 0.323 * B * phi;
  const cq = 0.0432 * B * B * (0.01 + 0.9 * phi * phi);
  return { ct, cq, source: 'Quan empirical (L)' };
}

// Per-motor calibration from every KDE sweep of that motor: effective motor equation
//   σ·V = a·rpm + b·I_motor          (a ≈ 1/Kv_eff, b ≈ R_eff)
// a throttle-shape correction c(σ) = rpm_table / rpm_fit (ESC command non-linearity), and a power
// factor kP = P_measured / P_model. Model-mode units (no sweep for the pairing) borrow this.
const CAL = new Map();
export function motorCalibration(motor) {
  if (CAL.has(motor.id)) return CAL.get(motor.id);
  const kt = 60 / (2 * Math.PI * motor.kv);
  const tabs = TABLES?.[motor.id] || [];
  if (!tabs.length) { CAL.set(motor.id, null); return null; }
  const A = [], b = [];
  for (const t of tabs) for (const r of t.rows) { A.push([r.rpm, r.Nm / kt + motor.i0]); b.push(r.thr * t.volt); }
  let [a, bb] = lstsq(A, b);
  if (!(a > 0)) a = 1 / motor.kv; if (!(bb > 0)) bb = motor.rm * 2;
  const raw = (sigma, V, Qfn) => {
    const f = (r) => a * r + bb * (Qfn(r) / kt + motor.i0) - sigma * V;
    return f(0) >= 0 ? 0 : bisect(f, 0, 60000, 50);
  };
  const thrGrid = tabs[0].rows.map((r) => r.thr);
  const corr = thrGrid.map(() => 0); const kPs = [];
  for (const t of tabs) {
    const xs = [0, ...t.rows.map((r) => r.rpm)], Qfn = makePchip(xs, [0, ...t.rows.map((r) => r.Nm)]);
    t.rows.forEach((r, i) => { corr[i] += r.rpm / raw(r.thr, t.volt, Qfn) / tabs.length; });
    for (const r of t.rows) if (r.thr >= 0.5) {
      const Im = r.Nm / kt + motor.i0, Pm = r.Nm * 2 * Math.PI * r.rpm / 60 + Im * Im * bb + motor.i0 * a * r.rpm;
      kPs.push(r.W / Pm);
    }
  }
  const cal = { a, b: bb, kt, thrGrid, corr, kP: kPs.reduce((s, x) => s + x, 0) / kPs.length, raw, n: tabs.length };
  CAL.set(motor.id, cal);
  return cal;
}

export class PropulsionUnit {
  constructor({ motor, prop, cells, rho = RHO_TEST, forceModel = false }) {
    this.motor = motor; this.prop = prop; this.cells = cells; this.rho = rho;
    this.D = prop.d * IN;
    this.kt = 60 / (2 * Math.PI * motor.kv);
    this.table = forceModel ? null : findTable(motor.id, prop.id, cells);
    // A sweep at another cell count for the same motor+prop is still valid in RPM space.
    if (!this.table && !forceModel) {
      const alts = tablesFor(motor.id, prop.id).sort((a, b) => Math.abs(a.cells - cells) - Math.abs(b.cells - cells));
      if (alts.length) { this.table = alts[0]; this.otherVoltage = true; }
    }
    this.coef = propCoefficients(prop);
    this.mode = this.table ? 'table' : 'model';
    this.cal = motorCalibration(motor);
    if (this.table) this._buildTable(); else this._buildModel();
  }

  get dScale() { return this.rho / RHO_TEST; }

  _buildTable() {
    const t = this.table, rows = t.rows;
    const x = [0, ...rows.map((r) => r.rpm)];
    this.rpmMaxTable = x[x.length - 1];
    this.vTest = t.volt;
    this._thrustN = makePchip(x, [0, ...rows.map((r) => r.g / 1000 * G)]);
    this._torqueT = makePchip(x, [0, ...rows.map((r) => r.Nm)]);
    this._power = makePchip(x, [this.motor.i0 * t.volt * 0.3, ...rows.map((r) => r.W)]);
    // Own-sweep motor fit + exact throttle-shape correction so the table is reproduced at its voltage.
    const A = rows.map((r) => [r.rpm, r.Nm / this.kt + this.motor.i0]);
    const [a, b] = lstsq(A, rows.map((r) => r.thr * t.volt));
    this.fitA = a > 0 ? a : (this.cal?.a ?? 1 / this.motor.kv);
    this.fitB = b > 0 ? b : (this.cal?.b ?? this.motor.rm * 2);
    this.thrGrid = rows.map((r) => r.thr);
    this.corr = rows.map((r) => r.rpm / this._rawRpm(r.thr, t.volt));
    this.fitErr = Math.max(...rows.map((r) => Math.abs(this._rpmFor(r.thr, t.volt) - r.rpm) / r.rpm));
  }

  _buildModel() {
    if (this.cal) { this.fitA = this.cal.a; this.fitB = this.cal.b; this.thrGrid = this.cal.thrGrid; this.corr = this.cal.corr; this.kP = this.cal.kP; this.calibrated = true; }
    else { this.fitA = 1 / this.motor.kv; this.fitB = this.motor.rm * 2.0; this.thrGrid = [0.25, 1]; this.corr = [1, 1]; this.kP = 1.1; this.calibrated = false; }
  }

  _torque(rpm) {
    if (this.mode === 'table' && rpm <= this.rpmMaxTable) return this._torqueT(rpm) * this.dScale;
    const n = rpm / 60; let Q = this.coef.cq * this.rho * n * n * this.D ** 5;
    if (this.mode === 'table') { // continuity at the table's end
      const n0 = this.rpmMaxTable / 60; Q *= this._torqueT(this.rpmMaxTable) * this.dScale / (this.coef.cq * this.rho * n0 * n0 * this.D ** 5);
    }
    return Q;
  }

  _rawRpm(sigma, V) {
    const f = (r) => this.fitA * r + this.fitB * (this._torque(r) / this.kt + this.motor.i0) - sigma * V;
    return f(0) >= 0 ? 0 : bisect(f, 0, 60000, 50);
  }

  _rpmFor(sigma, V) {
    const s = clamp(sigma, 0, 1);
    const c = interp(this.thrGrid, this.corr, Math.max(s, this.thrGrid[0]));
    return this._rawRpm(s, V) * c;
  }

  // Operating point at rpm. Supply current given battery voltage V.
  atRpm(rpm, V) {
    const n = rpm / 60, rho = this.rho, D = this.D;
    let T, P, extrap = false;
    const Q = this._torque(rpm);
    const Im = Q / this.kt + this.motor.i0;
    const Pmodel = Q * 2 * Math.PI * n + Im * Im * this.fitB + this.motor.i0 * this.fitA * rpm;
    if (this.mode === 'table' && rpm <= this.rpmMaxTable * 1.0001) {
      T = this._thrustN(rpm) * this.dScale;
      P = this._power(rpm) * (1 + (this.dScale - 1) * 0.9);
    } else if (this.mode === 'table') {
      extrap = true;
      const n0 = this.rpmMaxTable / 60;
      T = this._thrustN(this.rpmMaxTable) * this.dScale * (n * n) / (n0 * n0);
      const Q0 = this._torque(this.rpmMaxTable), Im0 = Q0 / this.kt + this.motor.i0;
      const P0m = Q0 * 2 * Math.PI * n0 + Im0 * Im0 * this.fitB + this.motor.i0 * this.fitA * this.rpmMaxTable;
      P = Pmodel * this._power(this.rpmMaxTable) * this.dScale / P0m;
    } else {
      T = this.coef.ct * rho * n * n * D ** 4;
      P = Pmodel * this.kP;
    }
    return { rpm, thrustN: T, thrust_g: T / G * 1000, torque: Q, power: P, current: P / V, iMotor: Im, extrap, gPerW: T / G * 1000 / Math.max(P, 1e-9) };
  }

  at(sigma, V) { const rpm = this._rpmFor(sigma, V); return { throttle: clamp(sigma, 0, 1), ...this.atRpm(rpm, V) }; }
  max(V) { return this.at(1, V); }

  // Throttle & operating point needed for a thrust (N) at voltage V.
  forThrust(Tn, V) {
    const mx = this.max(V);
    if (Tn >= mx.thrustN) return { ...mx, saturated: Tn > mx.thrustN * 1.0001 };
    if (Tn <= 0) return { ...this.at(0, V), saturated: false };
    const s = bisect((x) => this.at(x, V).thrustN - Tn, 0, 1, 40);
    return { ...this.at(s, V), saturated: false };
  }

  curve(V, steps = 20) {
    const out = [];
    for (let i = 0; i <= steps; i++) out.push(this.at(i / steps, V));
    return out;
  }

  tipMach(rpm, temp_C = 15) {
    const a = Math.sqrt(1.4 * 287.05 * (273.15 + temp_C));
    return (rpm / 60) * Math.PI * this.D / a;
  }
}

// ArduPilot MOT_THST_EXPO fit: thrust_norm = (1-e)·u + e·u², least squares on the normalised curve.
export function fitThrustExpo(unit, V) {
  const c = unit.curve(V, 20), Tmax = c[c.length - 1].thrustN;
  let num = 0, den = 0;
  for (const p of c) {
    const u = p.throttle, y = p.thrustN / Tmax, g = u * u - u;
    num += g * (y - u); den += g * g;
  }
  return clamp(num / den, -1, 1);
}

// Compare the model (coefficients + motor circuit) against a KDE table: per-row % errors.
export function validateAgainstTable(motor, prop, table) {
  const model = new PropulsionUnit({ motor, prop, cells: table.cells, forceModel: true });
  return table.rows.map((r) => {
    const m = model.atRpm(r.rpm, table.volt);
    return { thr: r.thr, rpm: r.rpm, g: r.g, gModel: m.thrust_g, errT: (m.thrust_g - r.g) / r.g, W: r.W, WModel: m.power, errP: (m.power - r.W) / r.W };
  });
}

export { interp };
