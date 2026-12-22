// Pilot input: keyboard (Mode 2 layout) and Gamepad API (Xbox-style pads, or a FrSky Taranis X9D+ in
// USB-joystick mode). Axis mapping is user-configurable and saved in localStorage.
const KEY = 'ldb.gamepadMap.v1';
const DEFAULT_MAP = {
  // channel: { axis, invert, center } — center: true = −1..1 → −1..1, false = throttle −1..1 → 0..1
  thr: { axis: 1, invert: true }, yaw: { axis: 0, invert: false }, pitch: { axis: 3, invert: true }, roll: { axis: 2, invert: false },
};
const TARANIS_MAP = { thr: { axis: 2, invert: false }, yaw: { axis: 3, invert: false }, pitch: { axis: 1, invert: false }, roll: { axis: 0, invert: false } };

const savedMap = () => {
  try { const m = JSON.parse(localStorage.getItem(KEY)); return Object.keys(DEFAULT_MAP).every((ch) => Number.isInteger(m?.[ch]?.axis)) ? m : null; } catch { return null; }
};

export class PilotInput {
  constructor() {
    this.keys = new Set(); this.thrStab = 0; this.state = { thr: 0, roll: 0, pitch: 0, yaw: 0 };
    this.map = savedMap() || structuredClone(DEFAULT_MAP);
    this.deadband = 0.04; this.expo = 0.3;
    this.onAction = null;
    window.addEventListener('keydown', (e) => {
      if (e.target?.matches?.('input, select, textarea')) return;
      if (this.active && !this.active()) return; // outside Fly mode keys keep their normal meaning (Space presses buttons, arrows scroll)
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!this.keys.has(e.code) && this.onAction) this.onAction(e.code, e);
      this.keys.add(e.code);
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());
  }
  pad() { const pads = navigator.getGamepads ? [...navigator.getGamepads()].filter(Boolean) : []; return pads[0] || null; }
  saveMap() { localStorage.setItem(KEY, JSON.stringify(this.map)); }
  useTaranis() { this.map = structuredClone(TARANIS_MAP); this.saveMap(); }
  useDefault() { this.map = structuredClone(DEFAULT_MAP); this.saveMap(); }

  _shape(v) { const s = Math.sign(v), a = Math.abs(v); if (a < this.deadband) return 0; const x = (a - this.deadband) / (1 - this.deadband); return s * ((1 - this.expo) * x + this.expo * x * x * x); }

  // mode: flight mode (throttle semantics differ between stabilize and althold/loiter)
  read(dt, mode) {
    const k = (c) => this.keys.has(c);
    const p = this.pad();
    if (p) {
      // gamepad buttons → same actions as the keyboard: A arm, B reset, X fail a motor, Y camera, Start pause
      const BTN = { 0: 'Space', 1: 'KeyR', 2: 'KeyF', 3: 'KeyC', 9: 'KeyP' };
      this._btn = this._btn || {};
      for (const [i, code] of Object.entries(BTN)) { const on = !!p.buttons[i]?.pressed; if (on && !this._btn[i] && this.onAction) this.onAction(code); this._btn[i] = on; }
    }
    if (p && p.axes.length >= 4) {
      const ax = (ch) => { const m = this.map[ch]; let v = p.axes[m.axis] ?? 0; if (m.invert) v = -v; return v; };
      this.state = { thr: (ax('thr') + 1) / 2, yaw: this._shape(ax('yaw')), pitch: this._shape(ax('pitch')), roll: this._shape(ax('roll')), source: p.id };
      return this.state;
    }
    // on-screen sticks (phones/tablets) once they have been touched; the keyboard still works alongside
    const t = this.touch;
    if (t?.active && !this.keys.size) {
      this.state = { thr: t.state.thr, yaw: this._shape(t.state.yaw), pitch: this._shape(t.state.pitch), roll: this._shape(t.state.roll), source: 'touch' };
      return this.state;
    }
    const kb = (pos, neg) => (k(pos) ? 1 : 0) - (k(neg) ? 1 : 0);
    const roll = kb('ArrowRight', 'ArrowLeft'), pitch = kb('ArrowUp', 'ArrowDown'), yaw = kb('KeyD', 'KeyA'), up = kb('KeyW', 'KeyS');
    let thr;
    if (mode === 'stabilize') { this.thrStab = Math.min(1, Math.max(0, this.thrStab + up * dt * 0.45)); thr = this.thrStab; }
    else thr = 0.5 + 0.5 * up;
    // smooth keyboard steps a little so attitude commands are not pure steps
    const s = this.state, a = Math.min(1, dt * 8);
    this.state = { thr, roll: s.roll + (roll * 0.8 - s.roll) * a, pitch: s.pitch + (pitch * 0.8 - s.pitch) * a, yaw: s.yaw + (yaw * 0.9 - s.yaw) * a, source: 'keyboard' };
    return this.state;
  }
}
