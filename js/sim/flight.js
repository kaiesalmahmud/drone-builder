// 6-DOF multirotor flight simulation driven by the same analysis the builder uses.
// World frame: x east/right, y up, z south/aft (three.js). Body frame: x right, y up, z aft (nose = -z).
// Fixed 1 kHz step (semi-implicit Euler with quaternion renormalisation). Motor speed follows a
// first-order lag toward the steady-state RPM of the KDE-derived propulsion unit at the present
// battery voltage; thrust/torque/power come from the same unit. Controller is an ArduPilot-style cascade.
import { m3, v3, clamp } from '../physics/math.js';
import { Pack } from '../physics/battery.js';

const G = 9.80665, DT = 0.001;

// quaternion helpers [w,x,y,z]
const q = {
  mul: (a, b) => [a[0] * b[0] - a[1] * b[1] - a[2] * b[2] - a[3] * b[3], a[0] * b[1] + a[1] * b[0] + a[2] * b[3] - a[3] * b[2], a[0] * b[2] - a[1] * b[3] + a[2] * b[0] + a[3] * b[1], a[0] * b[3] + a[1] * b[2] - a[2] * b[1] + a[3] * b[0]],
  conj: (a) => [a[0], -a[1], -a[2], -a[3]],
  norm: (a) => { const l = Math.hypot(...a); return a.map((x) => x / l); },
  rot: (a, v) => { const p = q.mul(q.mul(a, [0, ...v]), q.conj(a)); return [p[1], p[2], p[3]]; },
  fromAxis: (ax, ang) => { const s = Math.sin(ang / 2); return [Math.cos(ang / 2), ax[0] * s, ax[1] * s, ax[2] * s]; },
  // yaw (about +y), pitch (about +x, nose up +), roll (about -z... right wing down +)
  fromEuler: (yaw, pitch, roll) => q.mul(q.mul(q.fromAxis([0, 1, 0], yaw), q.fromAxis([1, 0, 0], pitch)), q.fromAxis([0, 0, -1], roll)),
};
export { q as quat };

export class FlightSim {
  constructor(a) {
    this.a = a;
    const { mp, unit, rotors, r, build } = a;
    this.m = mp.mass; this.J = mp.J; this.Jinv = m3.inv(mp.J);
    this.unit = unit; this.kLower = a.kLower;
    this.rotors = rotors.map((rt, i) => ({ ...rt, pos: a.rel[i].pos, k: rt.lower ? a.kLower : 1, dir: rt.spin === 'CW' ? 1 : -1 }));
    this.n = this.rotors.length;
    this.B = a.B;
    this.pack = new Pack({ ...build.battery, mass_g: build.battery.mass_g_override || null });
    this.avionicsA = a.avionicsCurrent;
    this.rho = a.rho;
    this.footY = -r.frame.gearHeight * 0.001 - 0.011 - (mp.cg[1]); // gear foot height relative to CG
    const f = r.frame;
    this.contacts = [];
    const gs = f.gearSpread / 2 * 0.001, gl = f.hubDia * 0.001 * 1.4 * 0.49;
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) this.contacts.push(v3.sub([sx * gs, -f.gearHeight * 0.001 - 0.011, sz * gl], mp.cg));
    // prop tips as crash contacts
    this.propR = r.prop.d * 0.0254 / 2;
    this.dragArea = { side: (f.hubDia * 0.001) * 0.18 + f.gearHeight * 0.001 * 0.05 + 0.02, top: Math.PI * (f.hubDia * 0.0005) ** 2 + 0.02 };
    // motor time constant from rotor inertia (L; see report: ~0.1–0.2 s for 20–30" props)
    const Jr = r.motor.rotorJ_kgcm2 * 1e-4 + r.prop.blades * r.prop.bladeMass_g / 1000 * this.propR ** 2 / 3;
    this.tauM = clamp(0.02 + 30 * Jr, 0.02, 0.18);
    this._buildLookups();
    this.reset();
    this.gains();
  }

  // Precompute fast lookups: rpm_ss(σ, V) grid and thrust/torque/power vs rpm.
  _buildLookups() {
    const u = this.unit, p = this.pack;
    this.Vgrid = []; const nV = 9;
    for (let i = 0; i < nV; i++) this.Vgrid.push(p.vCut * 0.85 + (p.vFull * 1.02 - p.vCut * 0.85) * i / (nV - 1));
    this.Sgrid = Array.from({ length: 41 }, (_, i) => i / 40);
    this.rpmSS = this.Vgrid.map((V) => this.Sgrid.map((s) => u._rpmFor(s, V)));
    const rmax = Math.max(...this.rpmSS[nV - 1]) * 1.05;
    this.rpmGrid = Array.from({ length: 201 }, (_, i) => rmax * i / 200);
    const ops = this.rpmGrid.map((r) => u.atRpm(r, p.vNom));
    this.Tg = ops.map((o) => o.thrustN); this.Qg = ops.map((o) => o.torque); this.Pg = ops.map((o) => o.power);
    this.rpmMax = rmax;
  }
  _lut(xs, ys, x) {
    const n = xs.length; const t = clamp(x / xs[n - 1], 0, 1) * (n - 1); const i = Math.min(n - 2, Math.floor(t)); const f = t - i;
    return ys[i] + (ys[i + 1] - ys[i]) * f;
  }
  _rpmSteady(sigma, V) {
    const Vg = this.Vgrid; let i = 0; while (i < Vg.length - 2 && Vg[i + 1] < V) i++;
    const fv = clamp((V - Vg[i]) / (Vg[i + 1] - Vg[i]), 0, 1);
    const s = clamp(sigma, 0, 1) * 40, j = Math.min(39, Math.floor(s)), fs = s - j;
    const a = this.rpmSS[i], b = this.rpmSS[i + 1];
    const ra = a[j] + (a[j + 1] - a[j]) * fs, rb = b[j] + (b[j + 1] - b[j]) * fs;
    return ra + (rb - ra) * fv;
  }
  // throttle for a desired thrust at voltage V (thrust linearisation, like MOT_THST_EXPO)
  _sigmaFor(Tn, V) {
    const rpmNeed = this._rpmForThrust(Tn);
    let lo = 0, hi = 1;
    for (let k = 0; k < 18; k++) { const m = (lo + hi) / 2; if (this._rpmSteady(m, V) < rpmNeed) lo = m; else hi = m; }
    return (lo + hi) / 2;
  }
  _rpmForThrust(Tn) {
    const T = this.Tg; if (Tn <= 0) return 0;
    let lo = 0, hi = T.length - 1; if (Tn >= T[hi]) return this.rpmGrid[hi];
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (T[m] < Tn) lo = m; else hi = m; }
    const f = (Tn - T[lo]) / (T[hi] - T[lo]); return this.rpmGrid[lo] + f * (this.rpmGrid[hi] - this.rpmGrid[lo]);
  }

  gains(scale = 1, tune = {}) {
    // Rate loop K/(s(τs+1)): Kτ ≈ 0.7 gives ~55° phase margin with the motor lag τ (L). Outer loops are
    // set relative to the attitude bandwidth. `scale` lets the UI tune aggressiveness (like ATC_* gains).
    const { attRatio = 2.0, velF = 0.8 } = tune;
    const kr = clamp(0.7 / this.tauM, 2, 40) * scale;
    const att = kr / attRatio, vel = Math.min(1.6, att * velF);
    this.K = { att, rate: kr, rateI: kr * 0.25, yawRate: kr * 0.8, vz: Math.min(2.0, 0.5 / this.tauM), vzI: 0.6, pos: Math.min(1, vel * 0.6), vel, velI: vel * 0.25 };
    this.maxTilt = 30 * Math.PI / 180; this.maxYawRate = 90 * Math.PI / 180; this.vzMax = 3; this.vxyMax = 10;
  }

  reset(pos = [0, 0, 0]) {
    this.pos = [pos[0], -this.footY + 0.002, pos[2]];
    this.vel = [0, 0, 0]; this.att = [1, 0, 0, 0]; this.w = [0, 0, 0];
    this.rpm = new Array(this.n).fill(0); this.sigma = new Array(this.n).fill(0);
    this.failed = new Array(this.n).fill(false); this.failT = []; this._liveKey = null;
    this.soc = 1; this.uRC = 0; this.V = this.pack.vFull; this.I = 0; this.mAh = 0; this.Wh = 0;
    this.t = 0; this.armed = false; this.crashed = false; this.landed = true; this.flightTime = 0;
    this.iRate = [0, 0, 0]; this.iVz = 0; this.iVel = [0, 0];
    this.yawDes = 0; this.holdPos = null; this.holdAlt = null;
    this.wind = [0, 0, 0]; this.gust = [0, 0, 0];
    this.sat = false; this.log = []; this.events = [];
  }

  yaw() { const f = q.rot(this.att, [0, 0, -1]); return Math.atan2(-f[0], -f[2]); }
  euler() {
    const f = q.rot(this.att, [0, 0, -1]), r = q.rot(this.att, [1, 0, 0]);
    return { yaw: Math.atan2(-f[0], -f[2]), pitch: Math.asin(clamp(f[1], -1, 1)), roll: Math.asin(clamp(-r[1], -1, 1)) };
  }

  arm(on) {
    if (on && this.crashed) return;
    this.armed = on; if (on) { this.yawDes = this.yaw(); this.iRate = [0, 0, 0]; this.iVz = 0; this.iVel = [0, 0]; this.events.push({ t: this.t, e: 'ARMED' }); }
    else this.events.push({ t: this.t, e: 'DISARMED' });
  }
  failMotor(i) { if (i >= 0 && i < this.n) { this.failed[i] = true; (this.failT ||= [])[i] = this.t; this.events.push({ t: this.t, e: `MOTOR ${this.rotors[i].n} FAILED` }); } }

  // input: { thr 0..1, roll, pitch, yaw −1..1, mode: 'stabilize'|'althold'|'loiter' }, env: { wind_ms, gust_ms, windDir }
  step(frameDt, input, env = {}) {
    const steps = Math.min(100, Math.round(frameDt / DT));
    for (let i = 0; i < steps; i++) this._step(input, env);
  }

  // run for an arbitrary duration (tests, batch analysis)
  advance(seconds, input, env = {}) { const n = Math.round(seconds / DT); for (let i = 0; i < n; i++) this._step(input, env); }

  _controller(input) {
    const { m } = this, mode = input.mode;
    const eul = this.euler(), yaw = eul.yaw;
    const hoverT = m * G;
    let collective, tiltDes = [0, 0]; // desired pitch (nose up +), roll (right +)
    const Tmax = this.Tg[this.Tg.length - 1] * this.rotors.reduce((s, r) => s + r.k, 0);
    if (mode === 'stabilize') {
      collective = clamp(input.thr, 0, 1) * Tmax * 0.95;
      tiltDes = [-input.pitch * this.maxTilt, input.roll * this.maxTilt];
      this.holdAlt = null; this.holdPos = null;
    } else {
      // altitude: climb-rate from stick with deadband
      const s = (input.thr - 0.5) * 2, db = 0.1;
      let vzDes = Math.abs(s) < db ? 0 : (s - Math.sign(s) * db) / (1 - db) * this.vzMax;
      if (vzDes === 0) { if (this.holdAlt === null) this.holdAlt = this.pos[1]; vzDes = clamp((this.holdAlt - this.pos[1]) * 1.2, -this.vzMax, this.vzMax); } else this.holdAlt = null;
      const eV = vzDes - this.vel[1];
      this.iVz = clamp(this.iVz + eV * DT * this.K.vzI, -3, 3);
      const az = this.K.vz * eV + this.iVz;
      const up = q.rot(this.att, [0, 1, 0]);
      collective = m * (G + az) / Math.max(0.5, up[1]);
      if (mode === 'loiter') {
        // stick → velocity in heading frame; hold position when centred
        const fwd = [-Math.sin(yaw), -Math.cos(yaw)], right = [Math.cos(yaw), -Math.sin(yaw)]; // (x,z)
        const sx = Math.abs(input.roll) < 0.05 ? 0 : input.roll, sf = Math.abs(input.pitch) < 0.05 ? 0 : input.pitch;
        let vDes = [(fwd[0] * sf + right[0] * sx) * this.vxyMax, (fwd[1] * sf + right[1] * sx) * this.vxyMax];
        if (sx === 0 && sf === 0) {
          if (!this.holdPos) this.holdPos = [this.pos[0], this.pos[2]];
          vDes = [clamp((this.holdPos[0] - this.pos[0]) * this.K.pos, -3, 3), clamp((this.holdPos[1] - this.pos[2]) * this.K.pos, -3, 3)];
        } else this.holdPos = null;
        const ev = [vDes[0] - this.vel[0], vDes[1] - this.vel[2]];
        this.iVel = [clamp(this.iVel[0] + ev[0] * DT * this.K.velI, -2, 2), clamp(this.iVel[1] + ev[1] * DT * this.K.velI, -2, 2)];
        const ax = this.K.vel * ev[0] + this.iVel[0], azz = this.K.vel * ev[1] + this.iVel[1];
        // world accel → heading-frame lean: forward accel needs nose down (pitch −)
        const aF = ax * fwd[0] + azz * fwd[1], aR = ax * right[0] + azz * right[1];
        tiltDes = [clamp(-Math.atan2(aF, G), -this.maxTilt, this.maxTilt), clamp(Math.atan2(aR, G), -this.maxTilt, this.maxTilt)];
      } else tiltDes = [-input.pitch * this.maxTilt, input.roll * this.maxTilt];
    }
    // yaw: rate command, heading hold when centred
    const yawIn = Math.abs(input.yaw) < 0.05 ? 0 : input.yaw;
    if (yawIn !== 0) this.yawDes = yaw - yawIn * 0.3; // lead target
    let yErr = this.yawDes - yaw; yErr = Math.atan2(Math.sin(yErr), Math.cos(yErr));
    const yawRateDes = yawIn !== 0 ? -yawIn * this.maxYawRate : clamp(yErr * 3, -this.maxYawRate, this.maxYawRate);
    // attitude target quaternion and error (body frame)
    const qDes = q.fromEuler(this.yawDes, tiltDes[0], tiltDes[1]);
    let qe = q.mul(q.conj(this.att), qDes); if (qe[0] < 0) qe = qe.map((x) => -x);
    const eAx = [2 * qe[1], 2 * qe[2], 2 * qe[3]];
    const wDes = [this.K.att * eAx[0], yawRateDes, this.K.att * eAx[2]];
    const eW = v3.sub(wDes, this.w);
    this.iRate = this.iRate.map((x, i) => ((i === 1 && this.yawSat) || (i !== 1 && this.rpSat) ? x * 0.999 : clamp(x + eW[i] * DT * this.K.rateI * (i === 1 ? 0.5 : 1), -2, 2)));
    const alpha = [this.K.rate * eW[0] + this.iRate[0], this.K.yawRate * eW[1] + this.iRate[1], this.K.rate * eW[2] + this.iRate[2]];
    const tau = v3.add(m3.mulv(this.J, alpha), v3.cross(this.w, m3.mulv(this.J, this.w)));
    return { collective, tau };
  }

  _allocate(T, tau, V) {
    // Bounded control allocation by redistributed pseudo-inverse (Bordignon): solve, clamp saturated
    // motors to their limits, re-solve the residual with the rest. Priority: thrust + roll/pitch, then yaw
    // (yaw is sacrificed first, as ArduPilot does). Like ArduPilot's motor-loss detection, a failed motor
    // is removed from the mixer ~0.25 s after it stops.
    const n = this.n, umax = this.Tg[this.Tg.length - 1];
    const live = this.failed.map((f, k) => !(f && this.t - (this.failT?.[k] ?? 0) > 0.25));
    if (this._liveKey !== live.join()) { this._liveKey = live.join(); if (live.some((x) => !x)) this.events.push({ t: this.t, e: 'MOTOR LOSS DETECTED: mixer reconfigured' }); }
    const B = this.B; // rows T, L(x), M(z), N(y)
    const w4 = [T, tau[0], tau[2], tau[1]];
    let res = rpi(B, w4, umax, live);
    this.yawSat = false;
    if (!res.ok) {
      this.yawSat = true;
      // largest feasible fraction of the yaw demand (keeps thrust + roll/pitch exact)
      const r0 = rpi(B, [w4[0], w4[1], w4[2], 0], umax, live);
      if (r0.ok) {
        let lo = 0, hi = 1; res = r0;
        for (let it = 0; it < 7; it++) { const m = (lo + hi) / 2, t = rpi(B, [w4[0], w4[1], w4[2], w4[3] * m], umax, live); if (t.ok) { res = t; lo = m; } else hi = m; }
      }
    }
    if (!res.ok) {
      // keep thrust + roll/pitch, give up yaw control entirely
      const r3 = rpi(B.slice(0, 3), w4.slice(0, 3), umax, live);
      if (r3.ok) res = r3;
      else {
        // keep roll/pitch, trade collective (thrust limit / boost)
        let lo = 0, hi = 1, best = r3;
        for (let it = 0; it < 8; it++) { const m = (lo + hi) / 2; const t = rpi(B.slice(0, 3), [T * m + (1 - m) * T * 0.5, w4[1], w4[2]], umax, live); if (t.ok) { best = t; lo = m; } else hi = m; }
        res = best;
      }
    }
    this.sat = !res.ok || this.yawSat; this.rpSat = !res.ok || res.u.some((x, k) => !this.failed[k] && (x >= umax * 0.999));
    return res.u.map((x, k) => (this.failed[k] ? 0 : this._sigmaFor(clamp(x, 0, umax), V)));
  }

  _step(input, env) {
    const { m } = this;
    // ---- wind (mean + first-order filtered gusts, Dryden-like, L)
    const wdir = (env.windDir ?? 0) * Math.PI / 180, ws = env.wind_ms ?? 0, gs = env.gust_ms ?? 0;
    const mean = [Math.sin(wdir) * ws, 0, Math.cos(wdir) * ws];
    for (let i = 0; i < 3; i++) this.gust[i] += (-this.gust[i] / 1.5) * DT + gs * Math.sqrt(2 * DT / 1.5) * gauss() * (i === 1 ? 0.4 : 1);
    this.wind = v3.add(mean, this.gust);

    // ---- control
    if (this.armed && !this.crashed) {
      const { collective, tau } = this._controller(input);
      const s = this._allocate(collective, tau, this.V);
      const idle = 0.08; // MOT_SPIN_ARM-like idle
      this.sigma = s.map((x, k) => (this.failed[k] ? 0 : Math.max(idle, x)));
      if (input.mode === 'stabilize' && input.thr < 0.02 && this.landed) this.sigma = this.sigma.map((x, k) => (this.failed[k] ? 0 : idle));
    } else this.sigma = this.sigma.map(() => 0);

    // ---- motors (first-order lag) and rotor forces in body frame
    let Fb = [0, 0, 0], Tb = [0, 0, 0], Pel = 0;
    const height = this.pos[1] + this.footY; // gear height above ground
    for (let k = 0; k < this.n; k++) {
      const r = this.rotors[k];
      const target = this.failed[k] ? 0 : this._rpmSteady(this.sigma[k], this.V);
      this.rpm[k] += (target - this.rpm[k]) * Math.min(1, DT / this.tauM);
      const rpm = Math.max(0, this.rpm[k]);
      let T = this._lut(this.rpmGrid, this.Tg, rpm) * r.k, Q = this._lut(this.rpmGrid, this.Qg, rpm), P = this._lut(this.rpmGrid, this.Pg, rpm);
      // ground effect (Cheeseman–Bennett), disc height above ground
      const zDisc = Math.max(0.05, height + (r.discY - (-this.footY)) * 0 + (r.pos[1] - this.footY));
      const ge = 1 / (1 - Math.min(0.25, (this.propR / (4 * zDisc)) ** 2));
      T *= ge;
      Fb[1] += T;
      const tq = v3.cross(r.pos, [0, T, 0]);
      Tb = v3.add(Tb, tq); Tb[1] += r.dir * Q;
      Pel += P;
    }
    // ---- aerodynamic drag (body + rotor drag), world frame
    const vAir = v3.sub(this.vel, this.wind);
    const vB = q.rot(q.conj(this.att), vAir);
    const rho = this.rho;
    const Fd_b = [
      -0.5 * rho * 1.0 * this.dragArea.side * Math.abs(vB[0]) * vB[0] - 0.25 * Fb[1] / G * vB[0] * 0.1,
      -0.5 * rho * 1.2 * this.dragArea.top * Math.abs(vB[1]) * vB[1],
      -0.5 * rho * 1.0 * this.dragArea.side * Math.abs(vB[2]) * vB[2] - 0.25 * Fb[1] / G * vB[2] * 0.1,
    ];
    Fb = v3.add(Fb, Fd_b);
    let Fw = q.rot(this.att, Fb); Fw[1] -= m * G;
    let Tw_contact = [0, 0, 0];

    // ---- ground contact (gear feet: spring-damper + friction)
    let onGround = false;
    const kS = m * G / 0.004, cS = 2 * Math.sqrt(kS * m / 4) * 0.8;
    for (const c of this.contacts) {
      const pw = v3.add(this.pos, q.rot(this.att, c));
      if (pw[1] < 0) {
        onGround = true;
        const vw = v3.add(this.vel, q.rot(this.att, v3.cross(this.w, c)));
        const Fn = Math.max(0, -kS * pw[1] / 4 - cS * vw[1]);
        const vt = [vw[0], 0, vw[2]], vtl = Math.hypot(vt[0], vt[2]);
        const Ff = vtl > 1e-4 ? v3.scale(vt, -Math.min(0.7 * Fn, m * vtl / 4 / DT * 0.02) / vtl) : [0, 0, 0];
        const F = [Ff[0], Fn, Ff[2]];
        Fw = v3.add(Fw, F);
        Tw_contact = v3.add(Tw_contact, v3.cross(q.rot(this.att, c), F));
        if (!this.crashed && (vw[1] < -3.5 || q.rot(this.att, [0, 1, 0])[1] < 0.5)) this._crash(vw[1] < -3.5 ? 'hard impact' : 'tip-over');
      }
    }
    // prop strike: any rotor disc edge below ground
    if (!this.crashed && this.armed) for (const r of this.rotors) {
      const up = q.rot(this.att, [0, 1, 0]);
      const pw = v3.add(this.pos, q.rot(this.att, r.pos));
      const dip = this.propR * Math.sqrt(Math.max(0, 1 - up[1] * up[1]));
      if (pw[1] - dip < 0.01) { this._crash('prop strike'); break; }
    }
    this.landed = onGround && Math.abs(this.vel[1]) < 0.3;

    // ---- integrate
    const acc = v3.scale(Fw, 1 / m);
    this.vel = v3.add(this.vel, v3.scale(acc, DT));
    this.pos = v3.add(this.pos, v3.scale(this.vel, DT));
    const Tb_total = v3.add(Tb, q.rot(q.conj(this.att), Tw_contact));
    const wdot = m3.mulv(this.Jinv, v3.sub(Tb_total, v3.cross(this.w, m3.mulv(this.J, this.w))));
    this.w = v3.add(this.w, v3.scale(wdot, DT));
    if (onGround) this.w = v3.scale(this.w, 0.995);
    this.att = q.norm(q.mul(this.att, [1, this.w[0] * DT / 2, this.w[1] * DT / 2, this.w[2] * DT / 2]));
    this.accBody = q.rot(q.conj(this.att), v3.scale(v3.add(acc, [0, G, 0]), 1)); // specific force (IMU)

    // ---- battery
    const Ptot = Pel + this.avionicsA * this.V;
    const sol = this.pack.solve(Ptot, this.soc, this.uRC);
    this.V = sol.V; this.I = sol.I;
    this.uRC += DT * (this.I * this.pack.R1 - this.uRC) / this.pack.tau;
    this.soc = Math.max(0, this.soc - this.I * DT / 3600 / this.pack.capAh);
    this.mAh += this.I * DT / 3.6; this.Wh += Ptot * DT / 3600;
    this.t += DT; if (this.armed && !this.landed) this.flightTime += DT;
    if (this.V < this.pack.vCut && this.armed && !this._lowV) { this._lowV = true; this.events.push({ t: this.t, e: 'BATTERY LOW' }); }

    if ((this.t * 1000 | 0) % 50 === 0) {
      const e = this.euler();
      this.log.push([this.t, ...this.pos, ...this.vel, e.roll, e.pitch, e.yaw, this.V, this.I, this.mAh, ...this.sigma]);
      if (this.log.length > 72000) this.log.shift();
    }
  }

  _crash(why) { this.crashed = true; this.armed = false; this.events.push({ t: this.t, e: `CRASH: ${why}` }); }

  logCSV() {
    const head = ['t', 'x', 'y_up', 'z', 'vx', 'vy', 'vz', 'roll', 'pitch', 'yaw', 'V', 'I', 'mAh', ...this.rotors.map((r) => `thr_m${r.n}`)];
    return [head.join(','), ...this.log.map((r) => r.map((x) => +x.toFixed(4)).join(','))].join('\n');
  }
}

function gauss() { let u = 0, v = 0; while (u === 0) u = Math.random(); while (v === 0) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }

// Redistributed pseudo-inverse. B: m×n rows, w: m, bounds [0, umax], live: n booleans.
function rpi(B, w, umax, live) {
  const m = B.length, n = B[0].length;
  const u = new Array(n).fill(0), fixed = live.map((l) => !l);
  for (let it = 0; it <= n; it++) {
    const free = []; for (let k = 0; k < n; k++) if (!fixed[k]) free.push(k);
    if (free.length < m) break;
    const r = w.map((wi, i) => wi - B[i].reduce((s, b, k) => s + (fixed[k] ? b * u[k] : 0), 0));
    const BBt = Array.from({ length: m }, (_, i) => Array.from({ length: m }, (_, j) => free.reduce((s, k) => s + B[i][k] * B[j][k], 0) + (i === j ? 1e-9 : 0)));
    const lam = matInv(BBt).map((row) => row.reduce((s, x, j) => s + x * r[j], 0));
    let worst = -1, wv = 0;
    for (const k of free) {
      u[k] = B.reduce((s, row, i) => s + row[k] * lam[i], 0);
      const v = u[k] > umax ? u[k] - umax : u[k] < 0 ? -u[k] : 0;
      if (v > wv) { wv = v; worst = k; }
    }
    if (worst < 0) return { u, ok: true };
    // clamp every violator, then re-solve
    for (const k of free) { if (u[k] > umax) { u[k] = umax; fixed[k] = true; } else if (u[k] < 0) { u[k] = 0; fixed[k] = true; } }
  }
  for (let k = 0; k < n; k++) u[k] = live[k] ? clamp(u[k], 0, umax) : 0;
  const err = w.map((wi, i) => wi - B[i].reduce((s, b, k) => s + b * u[k], 0));
  const scale = Math.max(1, Math.abs(w[0]));
  return { u, ok: Math.hypot(...err) < 1e-3 * scale };
}

function matInv(M) {
  const n = M.length, A = M.map((r, i) => [...r, ...M.map((_, j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; const pv = A[c][c] || 1e-12;
    for (let k = 0; k < 2 * n; k++) A[c][k] /= pv;
    for (let r = 0; r < n; r++) if (r !== c) { const f = A[r][c]; for (let k = 0; k < 2 * n; k++) A[r][k] -= f * A[c][k]; }
  }
  return A.map((r) => r.slice(n));
}

function invert4(M) {
  const n = 4, A = M.map((r, i) => [...r, ...[0, 1, 2, 3].map((j) => (i === j ? 1 : 0))]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]]; const pv = A[c][c] || 1e-12;
    for (let k = 0; k < 2 * n; k++) A[c][k] /= pv;
    for (let r = 0; r < n; r++) if (r !== c) { const f = A[r][c]; for (let k = 0; k < 2 * n; k++) A[r][k] -= f * A[c][k]; }
  }
  return A.map((r) => r.slice(n));
}
