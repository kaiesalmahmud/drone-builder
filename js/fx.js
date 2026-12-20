// "Juice" that points at the physics: every effect is driven by a number the sim already computes.
// PropWash: downwash particles at the rotor's induced velocity v = √(T / 2ρA); they turn into dust
//   when they reach the ground, so ground effect becomes visible below about two prop diameters.
// MotorSound: one voice per motor at the blade-pass frequency (rpm/60 × blades); a failed motor
//   goes silent and big slow props hum lower. Muted by default.
// Heat: a glow on motors and ESCs that run above their continuous current rating (checks in Build,
//   a slow thermal estimate from the live current in Fly).
// All of it is skipped under prefers-reduced-motion except the static heat colour.
import * as THREE from 'three';

export const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// ---------------------------------------------------------------- prop wash
const MIST = new THREE.Color(0xe8f1f8), DUST = new THREE.Color(0xb59a72);
export class PropWash {
  constructor(scene, max = 1400) {
    this.max = max; this.n = 0;
    this.p = new Float32Array(max * 3); this.v = new Float32Array(max * 3); this.age = new Float32Array(max); this.life = new Float32Array(max); this.dust = new Uint8Array(max);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('alpha', new THREE.BufferAttribute(new Float32Array(max), 1).setUsage(THREE.DynamicDrawUsage));
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(max * 3), 3).setUsage(THREE.DynamicDrawUsage));
    g.setDrawRange(0, 0);
    this.mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false, vertexColors: true,
      uniforms: { size: { value: 0.12 }, scale: { value: 500 } },
      vertexShader: 'attribute float alpha; varying float vA; varying vec3 vC; uniform float size, scale; void main(){ vA = alpha; vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.); gl_PointSize = clamp(size * scale / -mv.z, 1., 48.); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'varying float vA; varying vec3 vC; void main(){ vec2 d = gl_PointCoord - .5; float r = dot(d, d) * 4.; if (r > 1.) discard; gl_FragColor = vec4(vC, vA * (1. - r)); }',
    });
    this.points = new THREE.Points(g, this.mat); this.points.frustumCulled = false; scene.add(this.points);
    this.acc = []; this._v = new THREE.Vector3(); this._up = new THREE.Vector3(); this._ax = new THREE.Vector3(); this._az = new THREE.Vector3();
  }
  dispose() { this.points.parent?.remove(this.points); this.points.geometry.dispose(); this.mat.dispose(); }
  clear() { this.n = 0; this.points.geometry.setDrawRange(0, 0); }
  // f: FlightSim; rotorObjs: [{ mesh }] of the flying model; holderQ: drone attitude (THREE.Quaternion)
  update(dt, f, rotorObjs, holderQ, camH) {
    if (reducedMotion()) { this.clear(); return; }
    this.mat.uniforms.scale.value = camH / 2 / Math.tan(Math.PI * 40 / 360); // px per metre at 1 m for the 40° camera
    const R = f.propR, A = Math.PI * R * R, rho = f.rho || 1.2;
    this.mat.uniforms.size.value = Math.max(0.06, R * 0.45);
    this._up.set(0, 1, 0).applyQuaternion(holderQ); this._ax.set(1, 0, 0).applyQuaternion(holderQ); this._az.set(0, 0, 1).applyQuaternion(holderQ);
    // emit
    rotorObjs.forEach(({ mesh }, i) => {
      const rpm = Math.max(0, f.rpm[i]); if (rpm < 200 || f.failed[i]) return;
      const T = f._lut(f.rpmGrid, f.Tg, rpm) * (f.rotors[i].k || 1), vi = Math.sqrt(Math.max(0, T) / (2 * rho * A));
      const tw = T / Math.max(1e-6, f.m * 9.81 / f.n); // thrust relative to a hover share
      this.acc[i] = (this.acc[i] || 0) + dt * 90 * Math.min(2.2, tw);
      mesh.getWorldPosition(this._v);
      const sign = f.rotors[i].lower ? 1 : 1;
      while (this.acc[i] >= 1) {
        this.acc[i] -= 1; if (this.n >= this.max) break;
        const k = this.n++, a = Math.random() * Math.PI * 2, rr = R * (0.35 + 0.6 * Math.sqrt(Math.random()));
        const ox = Math.cos(a) * rr, oz = Math.sin(a) * rr, j = 0.75 + Math.random() * 0.5;
        for (let c = 0; c < 3; c++) {
          const ax = c === 0 ? this._ax.x : c === 1 ? this._ax.y : this._ax.z, az = c === 0 ? this._az.x : c === 1 ? this._az.y : this._az.z, up = c === 0 ? this._up.x : c === 1 ? this._up.y : this._up.z;
          this.p[k * 3 + c] = (c === 0 ? this._v.x : c === 1 ? this._v.y : this._v.z) + ax * ox + az * oz - up * 0.02 * sign;
          this.v[k * 3 + c] = -up * vi * j + f.vel[c] * 0.6 + (Math.random() - 0.5) * 0.6;
        }
        this.age[k] = 0; this.life[k] = 0.45 + Math.random() * 0.35; this.dust[k] = 0;
      }
    });
    // integrate, fade, recycle
    const P = this.points.geometry.attributes.position.array, AL = this.points.geometry.attributes.alpha.array, CO = this.points.geometry.attributes.color.array;
    const drag = Math.exp(-dt * 2.2), wind = f.wind || [0, 0, 0], cx = f.pos[0], cz = f.pos[2];
    for (let k = 0; k < this.n; k++) {
      this.age[k] += dt;
      if (this.age[k] >= this.life[k]) { this._kill(k); k--; continue; }
      for (let c = 0; c < 3; c++) { this.v[k * 3 + c] = this.v[k * 3 + c] * drag + wind[c] * (1 - drag); this.p[k * 3 + c] += this.v[k * 3 + c] * dt; }
      if (this.p[k * 3 + 1] < 0.04 && !this.dust[k]) { // hits the ground: spread out as dust
        const vy = Math.abs(this.v[k * 3 + 1]), dx = this.p[k * 3] - cx, dz = this.p[k * 3 + 2] - cz, l = Math.hypot(dx, dz) || 1;
        this.p[k * 3 + 1] = 0.04; this.v[k * 3 + 1] = vy * 0.08; this.v[k * 3] += dx / l * vy * 0.7; this.v[k * 3 + 2] += dz / l * vy * 0.7;
        this.dust[k] = 1; this.life[k] = this.age[k] + 0.6 + Math.random() * 0.5;
      }
      if (this.p[k * 3 + 1] < 0.02) this.p[k * 3 + 1] = 0.02;
    }
    for (let k = 0; k < this.n; k++) {
      P[k * 3] = this.p[k * 3]; P[k * 3 + 1] = this.p[k * 3 + 1]; P[k * 3 + 2] = this.p[k * 3 + 2];
      const t = this.age[k] / this.life[k], col = this.dust[k] ? DUST : MIST;
      AL[k] = (this.dust[k] ? 0.55 : 0.32) * (1 - t) * Math.min(1, this.age[k] * 12);
      CO[k * 3] = col.r; CO[k * 3 + 1] = col.g; CO[k * 3 + 2] = col.b;
    }
    const g = this.points.geometry; g.setDrawRange(0, this.n);
    g.attributes.position.needsUpdate = g.attributes.alpha.needsUpdate = g.attributes.color.needsUpdate = true;
  }
  _kill(k) { // swap with the last live particle
    const l = --this.n; if (k === l) return;
    for (let c = 0; c < 3; c++) { this.p[k * 3 + c] = this.p[l * 3 + c]; this.v[k * 3 + c] = this.v[l * 3 + c]; }
    this.age[k] = this.age[l]; this.life[k] = this.life[l]; this.dust[k] = this.dust[l];
  }
}

// ---------------------------------------------------------------- motor sound
export class MotorSound {
  constructor() { this.ac = null; this.on = false; this.voices = []; }
  setOn(on, f) {
    this.on = on;
    if (!on) { if (this.ac) { this.master.gain.setTargetAtTime(0, this.ac.currentTime, 0.05); setTimeout(() => this.ac?.state === 'running' && !this.on && this.ac.suspend(), 300); } return; }
    if (!this.ac) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const ac = this.ac = new AC();
      this.master = ac.createGain(); this.master.gain.value = 0;
      const comp = ac.createDynamicsCompressor(); this.master.connect(comp).connect(ac.destination);
      this.lp = ac.createBiquadFilter(); this.lp.type = 'lowpass'; this.lp.frequency.value = 1400; this.lp.Q.value = 0.8; this.lp.connect(this.master);
      const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const noise = ac.createBufferSource(); noise.buffer = buf; noise.loop = true;
      this.bp = ac.createBiquadFilter(); this.bp.type = 'bandpass'; this.bp.frequency.value = 600; this.bp.Q.value = 0.6;
      this.noiseG = ac.createGain(); this.noiseG.gain.value = 0; noise.connect(this.bp).connect(this.noiseG).connect(this.master); noise.start();
    }
    this.ac.resume(); this.master.gain.setTargetAtTime(0.5, this.ac.currentTime, 0.1);
    if (f) this.bind(f);
  }
  bind(f) { // one sawtooth voice per motor
    if (!this.ac) return;
    for (const v of this.voices) { v.o.stop(); v.o.disconnect(); v.g.disconnect(); }
    this.voices = f.rotors.map(() => { const o = this.ac.createOscillator(), g = this.ac.createGain(); o.type = 'sawtooth'; o.frequency.value = 40; g.gain.value = 0; o.connect(g).connect(this.lp); o.start(); return { o, g }; });
    this.f = f;
  }
  update(f) {
    if (!this.on || !this.ac) return;
    if (this.f !== f) this.bind(f);
    const t = this.ac.currentTime, blades = f.a?.r?.prop?.blades || 2;
    let s = 0;
    f.rotors.forEach((r, i) => {
      const v = this.voices[i]; if (!v) return;
      const rpm = Math.max(0, f.rpm[i]), hz = Math.max(20, rpm / 60 * blades * (1 + (i % 3 - 1) * 0.004));
      v.o.frequency.setTargetAtTime(hz, t, 0.03);
      v.g.gain.setTargetAtTime(f.failed[i] || rpm < 50 ? 0 : (0.05 + 0.25 * f.sigma[i] ** 1.5) / Math.sqrt(f.n), t, 0.05);
      s += f.sigma[i];
    });
    this.noiseG.gain.setTargetAtTime(f.armed ? 0.04 + 0.18 * s / f.n : 0, t, 0.08);
    this.bp.frequency.setTargetAtTime(300 + 900 * s / f.n, t, 0.1);
  }
  silence() { if (!this.ac) return; const t = this.ac.currentTime; for (const v of this.voices) v.g.gain.setTargetAtTime(0, t, 0.05); this.noiseG.gain.setTargetAtTime(0, t, 0.05); }
}

// ---------------------------------------------------------------- heat glow
let glowTex = null;
function glowTexture() {
  if (glowTex) return glowTex;
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d');
  const grd = g.createRadialGradient(64, 64, 0, 64, 64, 64); grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.35, 'rgba(255,255,255,.45)'); grd.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grd; g.fillRect(0, 0, 128, 128);
  glowTex = new THREE.CanvasTexture(c); glowTex.userData.shared = true; return glowTex;
}
// adds a hidden glow sprite to each motor and ESC of a built model; returns { motors: [sprite], escs: [sprite] }
export function attachHeat(model) {
  const mk = (obj, scale) => {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTexture(), color: 0xff5a1f, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
    const size = new THREE.Box3().setFromObject(obj).getSize(new THREE.Vector3());
    s.scale.setScalar(Math.max(0.05, Math.max(size.x, size.y, size.z) * scale)); s.visible = false; s.renderOrder = 4; obj.add(s); return s;
  };
  // The ESCs share one compact bay. Keep each glow local to its heatsink.
  return { motors: (model.motors || []).map((m) => mk(m, 2.6)), escs: (model.escs || []).map((e) => mk(e, 1.1)) };
}
// level: 0 none, 1 warm (near the limit), 2 hot (over it); t: seconds for the pulse
export function setHeat(sprites, levels, t = 0) {
  sprites.forEach((s, i) => {
    const L = typeof levels === 'number' ? levels : levels[i] || 0;
    s.visible = L > 0.05; if (!s.visible) return;
    const hot = Math.min(1, Math.max(0, L - 1));
    s.material.color.setRGB(1, 0.55 - 0.35 * hot, 0.1);
    const pulse = reducedMotion() ? 1 : 0.8 + 0.2 * Math.sin(t * (4 + 4 * hot));
    s.material.opacity = Math.min(0.95, (0.25 + 0.6 * Math.min(1, L)) * pulse);
  });
}
// current / rating → glow level: none below 85%, warming to 1 at the rating, 2 at 125% or more
export const heatLevel = (x) => (x < 0.85 ? 0 : x < 1 ? (x - 0.85) / 0.15 : 1 + Math.min(1, (x - 1) / 0.25));
// Fly mode: per-motor current shared from the pack current by each rotor's power, then a first-order
// thermal lag (τ ≈ 6 s) so short bursts do not glow but sustained overload does.
export class HeatModel {
  constructor(f, motorRated, escRated) { this.m = new Array(f.n).fill(0); this.motorRated = motorRated; this.escRated = escRated; }
  update(f, dt) {
    const P = f.rpm.map((rpm, i) => (f.failed[i] ? 0 : f._lut(f.rpmGrid, f.Pg, Math.max(0, rpm))));
    const sum = P.reduce((s, x) => s + x, 0) || 1, k = Math.min(1, dt / 6);
    this.I = P.map((p) => f.I * p / sum);
    this.m = this.m.map((h, i) => h + (this.I[i] - h) * k);
    return { motors: this.m.map((I) => heatLevel(I / this.motorRated)), escs: this.m.map((I) => heatLevel(I / this.escRated)) };
  }
}
