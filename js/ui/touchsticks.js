// On-screen sticks for flying on phones and tablets (Mode 2: left = throttle/yaw, right = pitch/roll).
// The left stick springs back to centre vertically in AltHold/Loiter (centre = hold height) and stays
// where it is left in Stabilize (it is the throttle). Buttons cover arm, reset and camera.
import { h } from './panels.js';

export class TouchSticks {
  constructor(host, { onAction, getMode }) {
    this.state = { thr: 0.5, yaw: 0, pitch: 0, roll: 0 };
    this.active = false; this.getMode = getMode;
    this.el = h('div', { id: 'touchSticks', class: 'hidden' },
      h('div', { class: 'ts-btns' },
        ...[['Space', 'Arm'], ['KeyR', 'Reset'], ['KeyC', 'Camera']].map(([code, label]) => h('button', { onpointerdown: (e) => { e.preventDefault(); e.stopPropagation(); this.active = true; onAction(code); } }, label))));
    this.L = this._stick('L', 'Climb and turn'); this.R = this._stick('R', 'Move');
    this.el.append(this.L.zone, this.R.zone);
    host.append(this.el);
  }
  show(on) { this.el.classList.toggle('hidden', !on); document.body.classList.toggle('touchfly', !!on); if (on) this.reset(); }
  reset() { const stab = this.getMode() === 'stabilize'; this.state = { thr: stab ? 0 : 0.5, yaw: 0, pitch: 0, roll: 0 }; this._draw(this.L, 0, stab ? -1 : 0); this._draw(this.R, 0, 0); }
  _stick(side, label) {
    const knob = h('i'), zone = h('div', { class: `ts-zone ts-${side}` }, h('div', { class: 'ts-ring' }, knob), h('span', {}, h('b', {}, label)));
    const s = { zone, knob, id: null, side };
    const move = (e) => {
      const r = zone.querySelector('.ts-ring').getBoundingClientRect();
      const x = Math.max(-1, Math.min(1, ((e.clientX - r.left) / r.width) * 2 - 1));
      const y = Math.max(-1, Math.min(1, -(((e.clientY - r.top) / r.height) * 2 - 1)));
      this._set(s, x, y);
    };
    zone.addEventListener('pointerdown', (e) => { e.preventDefault(); this.active = true; s.id = e.pointerId; try { zone.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } move(e); });
    zone.addEventListener('pointermove', (e) => { if (e.pointerId === s.id) move(e); });
    const up = (e) => {
      if (e.pointerId !== s.id) return; s.id = null;
      // release: everything centres, except throttle in Stabilize, which stays put
      const keepThr = side === 'L' && this.getMode() === 'stabilize';
      this._set(s, 0, keepThr ? this.state.thr * 2 - 1 : 0);
    };
    zone.addEventListener('pointerup', up); zone.addEventListener('pointercancel', up);
    return s;
  }
  _set(s, x, y) {
    if (s.side === 'L') { this.state.yaw = x; this.state.thr = (y + 1) / 2; } else { this.state.roll = x; this.state.pitch = y; }
    this._draw(s, x, y);
  }
  _draw(s, x, y) { s.knob.style.left = `${50 + x * 40}%`; s.knob.style.top = `${50 - y * 40}%`; }
}
