// Flight drills, in the order FPV instructors teach them: hover, circuit, figure eight, landing.
// Pure logic (no three.js) so tests can drive a run with synthetic positions.
// Positions are world metres (x east, y up, z south; the drone starts facing north, -z).
// A drill measures the pilot and the design together: time, and the battery charge the run cost.

export const DRILLS = [
  { id: 'hover', icon: '◎', title: 'Hover box', goal: 'Hold inside the box for 8 s',
    brief: 'Take off and keep the drone inside the box (2 to 4 m up) for 8 seconds in a row.',
    teaches: 'Throttle and small corrections. Try it in Manual: there the height is all yours.' },
  { id: 'circuit', icon: '⬚', title: 'Circuit', goal: 'Four gates, then land on the pad',
    brief: 'Fly through the four gates in order, then land back on the pad.',
    teaches: 'Turns and judging distance. The result shows what one lap costs this design in battery.' },
  { id: 'eight', icon: '∞', title: 'Figure eight', goal: 'Around both poles and back to the centre',
    brief: 'Follow the markers around both poles in a figure eight and finish at the centre.',
    teaches: 'Turning both ways. A heavy or low-margin design is slow to change direction.' },
  { id: 'land', icon: '⊕', title: 'Precision landing', goal: 'Land on the inner ring under 1 m/s',
    brief: 'Start 22 m out. Fly to the pad and touch down inside the inner ring, slower than 1 m/s.',
    teaches: 'Approach and touchdown: the last metre is where ground effect and weight show.' },
];
export const drillById = (id) => DRILLS.find((d) => d.id === id);
export const HOLD_S = 8, LAND_VMAX = 1.0;

// span: rotor tip-to-tip size in metres (wheelbase + one prop diameter); gates scale so big drones fit.
export function drillLayout(id, span = 1) {
  const rg = Math.max(1.6, span * 1.4), rm = Math.max(2.2, span * 1.6), H = 3;
  const pt = (x, z, r, kind = 'gate', y = H) => ({ p: [x, y, z], r, kind });
  if (id === 'hover') return { start: [0, 0], box: { c: [0, 0], r: Math.max(1.5, span * 1.5), y0: 2, y1: 4 }, points: [] };
  if (id === 'circuit') return { start: [0, 0], points: [pt(0, -18, rg), pt(18, 0, rg), pt(0, 18, rg), pt(-18, 0, rg)], pad: { c: [0, 0], r: 3 } };
  if (id === 'eight') {
    const Z = -16;
    return { start: [0, 0], poles: [[9, Z], [-9, Z]],
      points: [pt(0, Z, rm, 'marker'), pt(9, Z - 7, rm, 'marker'), pt(16, Z, rm, 'marker'), pt(9, Z + 7, rm, 'marker'), pt(0, Z, rm, 'marker'),
        pt(-9, Z - 7, rm, 'marker'), pt(-16, Z, rm, 'marker'), pt(-9, Z + 7, rm, 'marker'), pt(0, Z, rm, 'marker')] };
  }
  if (id === 'land') return { start: [0, 22], points: [], pad: { c: [0, 0], r: Math.max(0.75, span * 0.6) } };
  throw new Error(`unknown drill ${id}`);
}

const hyp = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

export class DrillRun {
  constructor(id, span) { this.def = drillById(id); this.id = id; this.span = span; this.L = drillLayout(id, span); this.restart(); }
  restart() {
    this.i = 0; this.t0 = null; this.time = 0; this.hold = 0; this.done = false; this.failed = null;
    this.mAh0 = 0; this.Wh0 = 0; this.peakAlt = 0; this.vTouch = 0; this.wasUp = false; this.note = ''; this.result = null; this.leftAt = -1e9; this.stickyUntil = -1e9;
  }
  get startPos() { return [this.L.start[0], 0, this.L.start[1]]; }
  // f: FlightSim-like { pos, vel, t, footY, landed, crashed, mAh, Wh }. Returns 'done' once, else null.
  update(f, dt = 0) {
    if (this.done || this.failed) return null;
    const alt = f.pos[1] + f.footY, xz = [f.pos[0], f.pos[2]];
    if (f.crashed) { this.failed = 'crash'; this.note = 'Crashed. Press R to try again.'; return null; }
    if (this.t0 === null) { if (alt > 0.3) { this.t0 = f.t; this.mAh0 = f.mAh; this.Wh0 = f.Wh || 0; } else return null; }
    this.time = f.t - this.t0; this.peakAlt = Math.max(this.peakAlt, alt);
    // touchdown speed: fastest descent during the last 0.4 m before contact
    if (alt > 0.6) { this.wasUp = true; this.vTouch = 0; } else if (alt < 0.4) this.vTouch = Math.max(this.vTouch, -f.vel[1]);
    const touchdown = this.wasUp && f.landed && alt < 0.1;
    if (touchdown) this.wasUp = false;
    const L = this.L;
    if (this.id === 'hover') {
      const b = L.box, inside = hyp(xz, b.c) <= b.r && alt >= b.y0 && alt <= b.y1;
      if (inside) { this.hold += dt; this.note = `Holding ${this.hold.toFixed(1)} / ${HOLD_S} s`; }
      else if (this.hold > 0) { this.note = `Left the box after ${this.hold.toFixed(1)} s. Back in to start again.`; this.hold = 0; this.leftAt = f.t; }
      else if (!(f.t - this.leftAt < 2.5)) this.note = alt < b.y0 ? 'Climb into the box' : alt > b.y1 ? 'Too high: come down into the box' : 'Move back over the pad';
      return this.hold >= HOLD_S ? this._finish(f) : null;
    }
    if (this.i < L.points.length) {
      const P = L.points[this.i], d = Math.hypot(f.pos[0] - P.p[0], alt - P.p[1], f.pos[2] - P.p[2]);
      if (d <= P.r) { this.i++; this.note = this.i < L.points.length ? `${P.kind === 'gate' ? 'Gate' : 'Marker'} ${this.i} of ${L.points.length} ✓` : ''; }
      else this.note = `${P.kind === 'gate' ? 'Gate' : 'Marker'} ${this.i + 1} of ${L.points.length} · ${d.toFixed(0)} m`;
      if (this.i < L.points.length) return null;
      if (this.id === 'eight') return this._finish(f);
    }
    if (this.id === 'circuit' || this.id === 'land') {
      const pd = hyp(xz, L.pad.c);
      if (!touchdown) { if (f.t > this.stickyUntil && (this.id === 'land' || this.i >= L.points.length)) this.note = `Land on the ${this.id === 'land' ? 'inner ring' : 'pad'} · ${pd.toFixed(1)} m`; return null; }
      const miss = (msg) => { this.note = msg; this.stickyUntil = f.t + 3; return null; };
      if (pd > L.pad.r) return miss(`Touched down ${pd.toFixed(1)} m from the centre. Take off and try again.`);
      if (this.id === 'land' && this.vTouch > LAND_VMAX) return miss(`On target, but too hard: ${this.vTouch.toFixed(1)} m/s. Slow the last metre.`);
      this.landErr = pd; return this._finish(f);
    }
    return null;
  }
  _finish(f) {
    this.done = true; this.note = 'Done ✓';
    this.result = { id: this.id, time: this.time, mAh: f.mAh - this.mAh0, Wh: (f.Wh || 0) - this.Wh0, vTouch: this.id === 'land' ? this.vTouch : null, landErr: this.landErr ?? null };
    return 'done';
  }
  progress() { return this.id === 'hover' ? Math.min(1, this.hold / HOLD_S) : this.L.points.length ? this.i / this.L.points.length : 0; }
}
