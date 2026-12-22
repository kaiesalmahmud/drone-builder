// The two sticks of a transmitter (Mode 2). Works with touch, mouse and arrow keys.
import { html, useRef, useState } from './ui.js';

const clamp = (v) => Math.max(-1, Math.min(1, v));
export function Stick({ label, x, y, springY = true, onMove, axes }) {
  const [p, setP] = useState([0, springY ? 0 : -1]), el = useRef(), at = useRef(p);
  const move = (nx, ny) => { at.current = [clamp(nx), clamp(ny)]; setP(at.current); onMove(...at.current); };
  const from = (e) => { const r = el.current.getBoundingClientRect(); move(((e.clientX - r.left) / r.width * 2 - 1) * 1.35, -((e.clientY - r.top) / r.height * 2 - 1) * 1.35); };
  const release = () => move(0, springY ? 0 : at.current[1]);
  const key = (e) => { const d = { ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, 0.5], ArrowDown: [0, -0.5] }[e.key]; if (d) { e.preventDefault(); e.stopPropagation(); move(at.current[0] + d[0], at.current[1] + d[1]); } };
  return html`<div class="stick"><div class="stick-pad" ref=${el} tabindex="0" role="application" aria-label=${`${label} stick. Arrow keys move it.`}
      onPointerDown=${(e) => { e.preventDefault(); el.current.setPointerCapture(e.pointerId); from(e); }} onPointerMove=${(e) => { if (el.current.hasPointerCapture(e.pointerId)) from(e); }} onPointerUp=${release} onPointerCancel=${release} onKeyDown=${key} onBlur=${release}>
      <i class="stick-v">${axes[0]}</i><i class="stick-h">${axes[1]}</i>
      <span style=${{ transform: `translate(${(x ?? p[0]) * 34}px, ${-(y ?? p[1]) * 34}px)` }}></span></div><b>${label}</b></div>`;
}
