// Battery pack model: OCV(SoC) curve + series R0 + one RC branch (Thevenin), per cell, scaled to S×P.
// Coefficients are lab-default estimates (confidence L) and should be refit from logged discharges.
import { CHEMISTRY } from '../data/components.js';
import { interp } from './math.js';

// Typical LiPo resting OCV vs SoC (0..1).
const SOC = [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35, 0.4, 0.45, 0.5, 0.55, 0.6, 0.65, 0.7, 0.75, 0.8, 0.85, 0.9, 0.95, 1];
const OCV_LIPO = [3.27, 3.61, 3.69, 3.71, 3.73, 3.75, 3.77, 3.79, 3.80, 3.82, 3.84, 3.85, 3.87, 3.91, 3.95, 3.98, 4.02, 4.08, 4.11, 4.15, 4.20];

export class Pack {
  constructor({ chem = 'lipo', cells = 6, capacity = 10000, packs = 1, cRating = 25, mass_g = null, r0_mohm = null }) {
    this.chem = CHEMISTRY[chem] || CHEMISTRY.lipo; this.chemKey = chem;
    this.S = cells; this.P = packs; this.capAh = capacity / 1000 * packs; this.cRating = cRating;
    this.Wh = this.S * this.chem.vNom * this.capAh;
    this.mass_g = mass_g ?? this.Wh / this.chem.whkg * 1000;
    const perPackAh = capacity / 1000;
    // Per-cell DC resistance estimate: ~2.9 mΩ for 5 Ah, ~1.05 mΩ for 22 Ah (L)
    const rCell = r0_mohm != null ? r0_mohm / 1000 : (0.0005 + 0.012 / perPackAh) * Math.sqrt(25 / cRating);
    this.R0 = this.S * rCell / this.P + 0.002;          // + connectors & wiring
    this.R1 = 0.6 * this.R0; this.tau = 30;              // RC branch (L)
    this.iMaxC = perPackAh * cRating * packs;
  }
  ocvCell(soc) {
    const v = interp(SOC, OCV_LIPO, Math.min(1, Math.max(0, soc)));
    const c = this.chem; // stretch the LiPo shape onto other chemistries' window
    return c.vCut - 0.23 + (v - 3.27) / (4.2 - 3.27) * (c.vFull - (c.vCut - 0.23));
  }
  ocv(soc) { return this.S * this.ocvCell(soc); }
  get vFull() { return this.S * this.chem.vFull; }
  get vNom() { return this.S * this.chem.vNom; }
  get vCut() { return this.S * this.chem.vCut; }

  // Terminal voltage & current for a constant electrical power demand P at state (soc, uRC).
  solve(P, soc, uRC = 0) {
    const E = this.ocv(soc) - uRC, R = this.R0;
    const disc = E * E - 4 * R * P;
    if (disc < 0) return { V: E / 2, I: E / (2 * R), collapsed: true };
    const V = 0.5 * (E + Math.sqrt(disc));
    return { V, I: P / V, collapsed: false };
  }

  // Constant-power discharge. powerFn(V) → watts (lets throttle-dependent losses enter). Returns time series.
  discharge(powerFn, { usable = 0.85, dt = 1, tMax = 7200 } = {}) {
    let soc = 1, uRC = 0, t = 0, mAh = 0, Wh = 0;
    const series = []; let endReason = 'capacity';
    let V = this.vFull;
    while (t < tMax) {
      const P = powerFn(V);
      const r = this.solve(P, soc, uRC);
      V = r.V;
      if (t % 10 === 0) series.push({ t, V, I: r.I, soc, P });
      if (r.collapsed) { endReason = 'voltage collapse'; break; }
      if (V < this.vCut) { endReason = 'cell cut-off voltage'; break; }
      if (1 - soc >= usable) break;
      uRC += dt * (r.I * this.R1 - uRC) / this.tau;
      soc -= r.I * dt / 3600 / this.capAh; mAh += r.I * dt / 3.6; Wh += P * dt / 3600; t += dt;
    }
    return { time_s: t, mAh, Wh, endReason, series, vEnd: V };
  }
}
