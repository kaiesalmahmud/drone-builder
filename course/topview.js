// A flat drawing of the drone from above. The nose points up.
import { html } from './ui.js';

// a: analysis. Per motor (by number): state(n) -> { tone, label, speed }. onPick(n) makes the motors buttons.
export function TopView({ a, state = () => ({}), onPick, discs = true, spins = true, label = 'The drone from above, nose at the top', propIn, children }) {
  const R = a.r.frame.wheelbase / 2, D = (propIn ?? a.r.prop.d) * 12.7, hub = a.r.frame.hubDia / 2, L = R + D + 34, u = R / 100;
  return html`<svg class="topview" viewBox=${`${-L} ${-L} ${2 * L} ${2 * L}`} role=${onPick ? 'group' : 'img'} aria-label=${label}>
    ${a.rotors.map((q) => html`<line key=${'a' + q.n} x1="0" y1="0" x2=${q.x * 1000} y2=${q.z * 1000} class="tv-arm" stroke-width=${11 * u} />`)}
    <circle r=${hub} class="tv-hub" />
    <path d=${`M0 ${-hub * 0.72} l${hub * 0.3} ${hub * 0.46} h${-hub * 0.6} z`} class="tv-nose" />
    <text y=${hub * 0.35} class="tv-front" font-size=${17 * u}>front ↑</text>
    ${a.rotors.map((q) => {
      const s = state(q.n), x = q.x * 1000, y = q.z * 1000, r = Math.min(D * 0.62, 40 * u), cw = (s.spin || q.spin) === 'CW', dir = cw ? 1 : -1;
      const act = onPick && { role: 'button', tabindex: 0, 'aria-label': `Motor at the ${PLACE(q)}${s.label ? ', ' + s.label : ''}`, 'aria-pressed': s.pressed, onClick: () => onPick(q.n), onKeyDown: (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(q.n); } } };
      return html`<g key=${q.n} transform=${`translate(${x} ${y})`} class=${'tv-motor ' + (s.tone || '') + (onPick ? ' pick' : '')} ...${act}>
        <circle r=${D} class=${discs ? 'tv-disc' : 'tv-hit'} />
        ${spins && s.spin !== null && html`<path class="tv-spin" stroke-width=${4.5 * u} d=${`M${-r * dir} 0 A${r} ${r} 0 1 ${cw ? 1 : 0} 0 ${r}`} /><path class="tv-tip" d=${`M0 ${r - 9 * u} L${-15 * u * dir} ${r} L0 ${r + 9 * u} Z`} />`}
        <circle r=${15 * u} class="tv-bell" />
        ${s.text != null && html`<text class="tv-n" y=${7 * u} font-size=${20 * u}>${s.text}</text>`}
      </g>`;
    })}
    ${children}
  </svg>`;
}
export const PLACE = (q) => { const fb = q.z < -0.02 ? 'front' : q.z > 0.02 ? 'back' : '', lr = q.x < 0 ? 'left' : 'right'; return [fb, lr].filter(Boolean).join(' '); };
