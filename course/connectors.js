// Drawings of the real plugs, sockets and boards, to scale. One unit is one millimetre. Sizes and places are in boards.js.
import { html, useState, useEffect, useRef } from './ui.js';
import { BOARD, pinsOf, widthOf } from './boards.js';

const range = (n) => Array.from({ length: n }, (_, i) => i);
const WIRE = { r: '#c22f2f', b: '#14212e', w: '#fff', y: '#e3a917' };
const Box = ({ x, y, w, h, r = 0.4, c }) => html`<rect x=${x - w / 2} y=${y - h / 2} width=${w} height=${h} rx=${r} class=${c} />`;
const Strand = ({ d, k, w }) => html`<path d=${d} class="w-edge" stroke-width=${w + 0.5} /><path d=${d} stroke=${WIRE[k]} stroke-width=${w} fill="none" />`;

// ------------------------------------------------------------------ sockets
function SmallSocket({ plug }) {
  const n = pinsOf(plug), w = widthOf(plug), big = plug.startsWith('clik'), pitch = big ? 2 : plug.startsWith('zh') ? 1.5 : 1.25, h = big ? 5.4 : 4.25;
  return html`<g><${Box} x=${0} y=${0} w=${w} h=${h} c="k-cream" /><${Box} x=${0} y=${-0.2} w=${w - 2.2} h=${h - 1.9} r=${0.2} c="k-hole" />
    ${range(n).map((i) => html`<rect x=${(i - (n - 1) / 2) * pitch - 0.22} y=${-0.9} width="0.44" height="1.5" class="k-gold" />`)}
    ${[-1, 1].map((s) => html`<rect x=${s * (w / 2 - 0.95) - 0.45} y=${h / 2 - 1.05} width="0.9" height="0.7" class="k-hole" />`)}</g>`;
}
const SmallPlug = ({ plug }) => { // the back of a mated plug
  const n = pinsOf(plug), w = widthOf(plug) - 1.5, big = plug.startsWith('clik'), pitch = big ? 2 : 1.25;
  return html`<g><${Box} x=${0} y=${0} w=${w} h=${big ? 4.4 : 3.4} c="k-white" />${range(n).map((i) => html`<circle cx=${(i - (n - 1) / 2) * pitch} cy="0" r=${big ? 0.62 : 0.42} class="k-hole" />`)}</g>`;
};
const XT = { xt60: { w: 15.5, l: 16, pitch: 7.2, pin: 3.5, wire: 4.4 }, xt30: { w: 10.2, l: 12, pitch: 5, pin: 2, wire: 3 } };
// Seen from above with the open end pointing down. The side with the cut corners is minus.
// turn undoes the rotation for the two signs, so they read upright.
function Xt({ plug, turn = '' }) {
  const s = XT[plug.slice(0, 4)], male = plug.endsWith('m'), { w, l, pitch, pin } = s, y = -l / 2, slope = w * 0.17;
  return html`<g><rect x=${-w / 2} y=${y} width=${w} height=${l} rx="0.7" class="k-yellow" /><path d=${`M${w / 2 - slope} ${y + 0.2} V${l / 2 - 0.2}`} class="k-fold" /><rect x=${w / 2 - slope} y=${y} width=${slope} height=${l} rx="0.5" class="k-shade" />
    <rect x=${-w / 2 + 1} y=${l / 2 - l * 0.36} width=${w - 2} height=${l * 0.36} rx="0.4" class="k-hole" />${[-1, 1].map((i) => (male ? html`<rect x=${i * pitch / 2 - pin / 2} y=${l / 2 - l * 0.34} width=${pin} height=${l * 0.34 - 0.5} rx=${pin / 3} class="k-gold" />` : html`<rect x=${i * pitch / 2 - pin / 2 - 0.7} y=${l / 2 - l * 0.36} width=${pin + 1.4} height=${l * 0.36} class="k-yellow" /><rect x=${i * pitch / 2 - pin / 2} y=${l / 2 - 1.2} width=${pin} height="1.2" class="k-gold" />`))}
    ${[[-1, '+'], [1, '−']].map(([i, t]) => html`<text transform=${`translate(${i * pitch / 2} ${y + l * 0.3}) ${turn}`} y=${w * 0.1} class="k-sign" font-size=${w * 0.34}>${t}</text>`)}</g>`;
}
const Pin = ({ x, y }) => html`<rect x=${x - 0.36} y=${y - 0.36} width="0.72" height="0.72" class="k-gold" />`;
const Pad = ({ at, size, sign, turn }) => html`<g transform=${`translate(${at})`}><g transform=${`rotate(${turn || 0})`}><${Box} x=${0} y=${0} w=${size[0]} h=${size[1]} r=${0.5} c="k-pad" /></g><text y=${size[0] * 0.3} class="k-sign" font-size=${Math.min(6, size[0] * 0.95)}>${sign}</text></g>`;

// The empty socket.
function Socket({ q, tilt }) {
  if (q.plug === 'pads') { const size = q.size || [6, 6]; return html`<${Pad} at=${q.plus} size=${size} turn=${q.turn} sign="+" /><${Pad} at=${q.minus} size=${size} turn=${q.turn} sign="−" />`; }
  const at = `translate(${q.x} ${q.y}) rotate(${q.r || 0})${q.flip ? ' scale(-1 1)' : ''}`;
  if (q.plug === 'usb') return html`<g transform=${at}><${Box} x=${0} y=${0} w=${7.6} h=${3} r=${1} c="k-metal" /><${Box} x=${0} y=${0} w=${6} h=${1.4} c="k-hole" /></g>`;
  if (q.plug.startsWith('xt')) return html`<g transform=${at}><${Xt} plug=${q.plug} turn=${`${q.flip ? 'scale(-1 1) ' : ''}rotate(${-(q.r || 0) - tilt})`} /></g>`;
  if (q.plug !== 'servo') return html`<g transform=${at}><${SmallSocket} plug=${q.plug} /></g>`;
  if (q.row) return html`<${Box} x=${(q.row[0][1] + q.row.at(-1)[1]) / 2} y=${q.y} w=${q.row.length * 2.54} h=${7.7} c="k-black" />${q.row.map(([, x]) => range(3).map((i) => html`<${Pin} x=${x} y=${q.y + (i - 1) * 2.54} />`))}`;
  if (q.col) return html`<${Box} x=${q.x} y=${q.y} w=${2.54} h=${7.7} c="k-black" />${range(3).map((i) => html`<${Pin} x=${q.x} y=${q.y + (i - 1) * 2.54} />`)}`;
  const rows = q.grid || 3;
  return html`<g transform=${at}><${Box} x=${0} y=${0} w=${7.7} h=${rows * 2.54} c="k-black" />${range(rows).map((j) => range(3).map((i) => html`<${Pin} x=${(i - 1) * 2.54} y=${(j - (rows - 1) / 2) * 2.54} />`))}
    ${q.outs && range(3).map((i) => html`<rect x=${(i - 1) * 2.54 - 0.36} y="3.8" width="0.72" height="4.4" class="k-gold" />`)}</g>`;
}

// The same socket with its plug pushed in.
function Mated({ q, cable }) {
  const { end, wires, count = 1 } = cable, at = `translate(${q.x} ${q.y}) rotate(${q.r || 0})${q.flip ? ' scale(-1 1)' : ''}`;
  if (q.plug === 'pads') {
    const s = q.size?.[0] || 6, [dx, dy] = q.turn ? [Math.sign(q.x - 54.3) * 5, Math.sign(q.y - 58.3) * 5] : [0, q.y > 25 ? 7 : -7];
    return [['r', q.plus], ['b', q.minus]].map(([k, [x, y]]) => html`<ellipse cx=${x} cy=${y} rx=${s * 0.42} ry=${s * 0.42} class="k-solder" /><${Strand} d=${`M${x} ${y} l${dx} ${dy}`} k=${k} w=${s * 0.45} />`);
  }
  if (q.plug.startsWith('xt')) {
    const s = XT[q.plug.slice(0, 4)], y = s.l / 2, len = s.l * 0.34;
    return html`<g transform=${at}><${Strand} d=${`M${-s.pitch / 2} ${y + len - 1} v5`} k="r" w=${s.wire} /><${Strand} d=${`M${s.pitch / 2} ${y + len - 1} v5`} k="b" w=${s.wire} /><rect x=${-s.w / 2 + 0.4} y=${y - s.l * 0.36} width=${s.w - 0.8} height=${s.l * 0.36 + len} rx="0.7" class="k-yellow" /></g>`;
  }
  if (q.plug !== 'servo') return html`<g transform=${at}><${SmallPlug} plug=${end} /></g>`;
  const body = (x, y, key) => html`<g key=${key}>${range(3).map((i) => wires[i] !== '-' && html`<${Strand} d=${`M${x + (i - 1) * 0.62} ${y + 5.5} v4`} k=${wires[i]} w=${0.55} />`)}<${Box} x=${x} y=${y + 1.2} w=${2.3} h=${9.6} c="k-plug" /></g>`;
  if (q.row) return q.row.filter(([o]) => o <= count).map(([o, x]) => body(x, q.y, o));
  if (q.col) return body(q.x, q.y, 1);
  const side = (y, key) => html`<g key=${key}>${range(3).map((i) => wires[i] !== '-' && html`<${Strand} d=${`M${(i - 1) * 2.54} ${y + 7} v4.5`} k=${wires[i]} w=${1} />`)}<${Box} x=${0} y=${y + 4} w=${7.6} h=${6.4} c="k-plug" /></g>`;
  if (q.outs) return html`<g transform=${at}>${q.outs.map((o, i) => [o, i]).filter(([o]) => o <= count).reverse().map(([o, i]) => side(3 + i * 2.6, o))}</g>`;
  return html`<g transform=${at}><${Box} x=${0.8} y=${0} w=${9.6} h=${2.4} c="k-plug" />${range(3).map((i) => html`<${Strand} d=${`M5.6 ${(i - 1) * 0.62} h4`} k=${wires[i]} w=${0.55} />`)}</g>`;
}

// ------------------------------------------------------------------ boards
const T = ({ x, y, s = 2.4, c = 'k-ink', a, children }) => html`<text x=${x} y=${y} class=${c} font-size=${s} text-anchor=${a || 'middle'}>${children}</text>`;
const Front = ({ x, y }) => html`<path d=${`M${x} ${y - 4} l3.4 9 l-3.4 -2 l-3.4 2 z`} class="k-arrow" />`;
const Coil = ({ x, y, w = 8 }) => html`<${Box} x=${x} y=${y} w=${w} h=${w} r=${1} c="k-part" /><circle cx=${x} cy=${y} r=${w * 0.36} class="k-black" />`;
const TheCube = ({ x, y }) => html`<${Box} x=${x} y=${y} w=${38.25} h=${38.25} r=${4.5} c="k-cube" /><${Front} x=${x} y=${y - 9} /><${T} x=${x} y=${y + 7} s=${6} c="k-arrow">Cube</${T}>`;
const ART = {
  pix: () => html`<rect width="44" height="84.8" rx="2.6" class="k-case" /><path d="M0.4 36 H43.6" class="k-step" /><${Front} x=${22} y=${11} /><${T} x=${22} y=${29} s=${4.4}>Pixhawk 6C</${T}>${[[5, 9], [39, 9], [4.6, 74.4], [39.6, 74.4]].map(([x, y]) => html`<circle cx=${x} cy=${y} r="1.6" class="k-metal" />`)}`,
  pwm: () => html`<rect width="33" height="25.4" rx="2" class="k-case" /><rect x="5" y="25.4" width="23" height="9.8" class="k-case" /><${Box} x=${16.5} y=${2} w=${15.75} h=${4} c="k-white" /><${T} x=${16.5} y=${8.2} s=${2.4}>PWM IN</${T}><${T} x=${16.5} y=${15} s=${3}>PWM board</${T}><${T} x=${16.5} y=${20.4} s=${2.4}>PWM OUT</${T}>
    ${BOARD.pwm.ports[0].row.map(([n, x]) => html`<${T} x=${x} y=${24.4} s=${2.4}>${n}</${T}>`)}${['S', '+', '−'].map((t, i) => html`<${T} x=${3} y=${28.8 + i * 2.54} s=${2.4} c="k-out">${t}</${T}>`)}`,
  pm02: () => html`<${Strand} d="M15 6.4 C20 6.4 22 5 30 5" k="r" w=${4.2} /><${Strand} d="M15 13.6 C20 13.6 22 15 30 15" k="b" w=${4.2} /><${Strand} d="M50 5 H62" k="r" w=${4.2} /><${Strand} d="M50 15 H62" k="b" w=${4.2} /><rect x="28" y="0" width="24" height="20" rx="1" class="k-pcb" /><${Box} x=${40} y=${3.4} w=${7} h=${4} c="k-metal" /><${Coil} x=${32.6} y=${10.4} w=${7} /><${T} x=${44} y=${11} s=${3}>PM02</${T}>`,
  pdb: () => html`<rect x="7" y="5" width="50" height="50" rx="4" class="k-pcb" />${[[10, 8], [54, 8], [10, 52], [54, 52]].map(([x, y]) => html`<circle cx=${x} cy=${y} r="1.6" class="k-black" />`)}<${T} x=${32} y=${24} s=${3.2}>Distribution</${T}><${T} x=${32} y=${28.4} s=${3.2}>board</${T}><${T} x=${32} y=${39} s=${2.8}>+ BAT IN −</${T}>`,
  pm07: () => html`<${Strand} d="M16 21.4 C20 21.4 20 22 27 22" k="b" w=${4.4} /><${Strand} d="M16 28.6 C20 28.6 20 28.4 27 28.4" k="r" w=${4.4} /><rect x="24" width="68" height="50" rx="2" class="k-pcb" /><${Box} x=${27.4} y=${22} w=${6} h=${4} c="k-solder" /><${Box} x=${27.4} y=${28.4} w=${6} h=${4} c="k-solder" /><${Box} x=${35.5} y=${25} w=${6.6} h=${8} c="k-metal" />
    ${[[45.8, 17, 10], [53.6, 17, 10], [47.5, 37, 8]].map(([x, y, n]) => html`<g transform=${`translate(${x} ${y}) rotate(90)`}><${SmallSocket} plug=${'gh' + n} /></g>`)}<${Coil} x=${73.6} y=${17} /><${Coil} x=${73.6} y=${32} /><${T} x=${62} y=${27} s=${4}>PM07</${T}>`,
  cube: ({ fs }) => html`<rect width="44.3" height="94.5" rx="5" class="k-case" /><${TheCube} x=${22.15} y=${47.6} /><rect x="1.4" y="94.5" width="41.5" height="9.4" rx="1" class="k-case" />
    <g transform="translate(2.7 88.6) rotate(90)"><${T} x=${0} y=${0} s=${fs}>RCIN</${T}></g><${T} x=${15.1} y=${87} s=${fs}>MAIN OUT</${T}><${T} x=${33.5} y=${87} s=${fs}>AUX OUT</${T}>${BOARD.cube.ports.filter((q) => q.row).flatMap((q) => q.row).map(([n, x]) => html`<${T} x=${x} y=${92.6} s=${2.4}>${n}</${T}>`)}`,
  kore: ({ fs }) => html`<path d="M20.6 0 H88.3 L108.7 20.3 V24.1 L101.1 31.6 V85 L108.7 92.5 V96 L88.3 116.7 H20.6 L0 96 V92.5 L7.3 85 V31.6 L0 24.1 V20.3 Z" class="k-pcb" />${[[24.4, 3.2], [84.4, 3.2], [24.4, 58.3], [84.4, 76.4], [24.4, 113.4], [84.4, 113.4]].map(([x, y]) => html`<circle cx=${x} cy=${y} r="1.6" class="k-black" />`)}<${Coil} x=${17} y=${46} /><${Coil} x=${17} y=${70} /><${TheCube} x=${54.3} y=${58.2} /><${T} x=${54.3} y=${98 - fs * 0.2} s=${fs * 1.1}>MAIN PWR</${T}><${T} x=${95.2} y=${68.6} s=${fs}>AUX</${T}><${T} x=${15} y=${84} s=${fs * 1.2}>Kore</${T}>`,
};
function Label({ q, fs }) {
  if (q.lx) return html`<${T} x=${q.lx} y=${q.ly} s=${fs}>${q.outs ? q.outs.join(' / ') : 'ESC'}</${T}>`;
  if (q.grid) return q.grid === 1 && html`<${T} x=${90.4} y=${q.y + (q.id === 'rc' ? 1.9 : 0)} s=${fs} a="end">${q.name}</${T}>`;
  if (q.id === 'esc' && q.plug === 'pads') return html`<${T} x=${q.x} y=${q.y > 25 ? 42.6 : 9.4} s=${fs}>ESC</${T}>`;
  if (q.col) return q.id === 'sbus' && html`<${T} x=${0.8} y=${82} s=${fs * 0.95} a="start">${q.name}</${T}>`;
  if (q.row || /^(pads|xt)/.test(q.plug) || (q.id === 'source' && q.y < 17 && q.x < 50)) return null;
  if (q.r) return q.id === 'dsm' ? html`<${T} x=${q.x} y=${11.4} s=${fs * 0.95}>${q.name}</${T}>` : html`<${T} x=${q.x - 3} y=${q.y + 0.8} s=${fs * 0.95} a="end">${q.name}</${T}>`;
  const half = q.plug.startsWith('clik') ? 2.7 : 2.1, under = q.below || half > 2.5; // printed under the socket on the Kore, above it on the others
  return html`<${T} x=${q.x} y=${under ? q.y + half + 0.3 + fs * 0.8 : q.y - half - 0.5} s=${q.name.length > 10 ? fs * 0.92 : fs}>${q.name}</${T}>`;
}
// The area that can be tapped: the part itself, never smaller than about 8 mm.
// ring is the outline, which stays tight around pins that sit close together.
function area(q, ring) {
  if (q.plug === 'pads') { const [w, h] = q.size || [7.6, 7.6], x0 = Math.min(q.plus[0], q.minus[0]) - w / 2, x1 = Math.max(q.plus[0], q.minus[0]) + w / 2, y0 = Math.min(q.plus[1], q.minus[1]) - h / 2, y1 = Math.max(q.plus[1], q.minus[1]) + h / 2; return [x0 - 0.4, y0 - 0.4, x1 - x0 + 0.8, y1 - y0 + 0.8]; }
  if (q.row) { const xs = q.row.map((r) => r[1]), a = Math.min(...xs) - 1.27, b = Math.max(...xs) + 1.27; return [a, q.y - 4.4, b - a, 8.8]; }
  if (q.outs) return [q.x - 5.6, q.y - 5.6, 11.2, 11.2];
  if (q.grid) return q.grid > 1 || ring ? [q.x - 4, q.y - q.grid * 1.27, 8, q.grid * 2.54] : [q.x - 13, q.id === 'rc' ? q.y - 1.3 : q.y - 5.7, 17, 7];
  const [w, h] = q.plug.startsWith('xt') ? [XT[q.plug.slice(0, 4)].w + 1, XT[q.plug.slice(0, 4)].l + 1] : q.col ? [3.2, 9] : [widthOf(q.plug === 'usb' ? 'gh4' : q.plug) + 0.8, 7.2];
  return Math.abs(q.r) === 90 ? [q.x - h / 2, q.y - w / 2, h, w] : [q.x - w / 2, q.y - h / 2 - (h !== 7.2 ? 0 : q.below ? -1 : 1), w, h];
}

// ------------------------------------------------------------------ the loose end of a cable
export function CableEnd({ end, wires }) {
  const n = pinsOf(end), y0 = 9.5, X = 24;
  if (n) {
    const w = widthOf(end) - 1.5, pitch = end.startsWith('clik') ? 2 : 1.25;
    return html`<svg class="c-end" viewBox="0 0 34 19" aria-hidden="true">${range(n).map((i) => html`<${Strand} d=${`M0 ${y0 + (i - (n - 1) / 2) * 0.95} C10 ${y0 + (i - (n - 1) / 2) * 0.95} 14 ${y0 + (i - (n - 1) / 2) * pitch} ${X} ${y0 + (i - (n - 1) / 2) * pitch}`} k=${i ? 'b' : 'r'} w=${0.75} />`)}<${Box} x=${X + 2.4} y=${y0} w=${6} h=${w} c="k-white" />${range(n).map((i) => html`<rect x=${X + 2.6} y=${y0 + (i - (n - 1) / 2) * pitch - 0.3} width="2.8" height="0.6" class="k-hole" />`)}</svg>`;
  }
  if (end === 'servo') return html`<svg class="c-end" viewBox="0 0 34 19" aria-hidden="true">${range(3).map((i) => wires[i] !== '-' && html`<${Strand} d=${`M0 ${y0 + (i - 1) * 1.4} C8 ${y0 + (i - 1) * 1.4} 8 ${y0 + (i - 1) * 2.54} 18 ${y0 + (i - 1) * 2.54}`} k=${wires[i]} w=${1.2} />`)}<${Box} x=${24.5} y=${y0} w=${14} h=${7.6} c="k-plug" />${range(3).map((i) => html`<rect x="27.8" y=${y0 + (i - 1) * 2.54 - 0.5} width="2.4" height="1" class="k-gold" />`)}</svg>`;
  const xt = end.startsWith('xt') && XT[end.slice(0, 4)], gap = xt ? xt.pitch / 2 : 3.6, w = xt ? xt.wire : 4;
  return html`<svg class="c-end" viewBox="0 0 34 19" aria-hidden="true">${[['r', -1], ['b', 1]].map(([k, s]) => html`<${Strand} d=${`M0 ${y0 + s * (w / 2 + 0.4)} C8 ${y0 + s * (w / 2 + 0.4)} 8 ${y0 + s * gap} ${xt ? 34 - xt.l : 24} ${y0 + s * gap}`} k=${k} w=${w} />${!xt && html`<rect x="24" y=${y0 + s * gap - 1.4} width="7" height="2.8" rx="1.2" class="k-solder" />`}`)}
    ${xt && html`<g transform=${`translate(${33 - xt.l / 2} ${y0}) rotate(-90) scale(-1 1)`}><${Xt} plug=${end} turn="scale(-1 1) rotate(90)" /></g>`}</svg>`;
}
export const PinRow = ({ names }) => html`<div class="pins"><b>Pin order, starting at the red wire</b><ol>${names.map((n) => html`<li>${n}</li>`)}</ol></div>`;

// ------------------------------------------------------------------ the bench: cables, boards and the wires between them
export function Bench({ cables, ports, scene, tone, plugged, sel, bad, onCable, onPort, note }) {
  const root = useRef(), svg = useRef(), [see, setSee] = useState({ tall: false, fs: 2.6, lines: [], w: 0, h: 0 });
  const measure = () => {
    const el = root.current, s = svg.current; if (!el || !s) return;
    const o = el.getBoundingClientRect(), tall = o.width < 700, k = s.getScreenCTM()?.a || 5, down = tall;
    const from = (id) => { const b = el.querySelector(`[data-cable="${id}"]`).getBoundingClientRect(); return down ? [b.left + b.width / 2 - o.left, b.bottom - o.top] : [b.right - o.left, b.top + b.height / 2 - o.top]; };
    const to = (g) => { const b = g.querySelector('.ring').getBoundingClientRect(); return [b.left + b.width / 2 - o.left, b.top + b.height / 2 - o.top]; };
    const line = (id, port, kind, max = 1, skip = 0) => [...s.querySelectorAll(`[data-port="${port}"]`)].slice(skip, skip + max).map((g) => { const [x, y] = from(id), [u, v] = to(g), m = down ? (v - y) / 2 : (u - x) / 2; return { kind, end: [u, v], d: down ? `M${x} ${y} C${x} ${y + m} ${u} ${v - m} ${u} ${v}` : `M${x} ${y} C${x + m} ${y} ${u - m} ${v} ${u} ${v}` }; });
    const lines = cables.filter((c) => plugged.includes(c.id)).flatMap((c) => line(c.id, c.to, (c.wires === 'rb' ? 'thick' : 'thin') + (c.count > 1 ? ' many' : ''), c.count || 1));
    if (sel && bad) lines.push(...line(sel, bad.id, 'bad', 1, bad.n));
    const next = { tall, fs: Math.round(Math.max(2.4, Math.min(3.5, 11.5 / k)) * 10) / 10, lines, w: o.width, h: o.height };
    setSee((was) => (JSON.stringify(was) === JSON.stringify(next) ? was : next));
  };
  const last = useRef(); last.current = measure;
  useEffect(() => { last.current(); });
  useEffect(() => { const ro = new ResizeObserver(() => last.current()); ro.observe(root.current); ro.observe(svg.current); return () => ro.disconnect(); }, []);

  const view = see.tall ? scene.tall : scene.wide, first = new Set(), nth = {}, by = (id) => ports.find((q) => q.id === id);
  const taken = (id) => cables.find((c) => c.to === id && plugged.includes(c.id));
  return html`<div class=${`bench ${tone}${see.tall ? ' tall' : ''}`} ref=${root}>
    <div class="tray" role="group" aria-label="Cables">${cables.map((c) => { const inn = plugged.includes(c.id); return html`<button type="button" key=${c.id} data-cable=${c.id} class=${'cable' + (sel === c.id ? ' on' : '') + (inn ? ' in' : '')} aria-pressed=${sel === c.id} disabled=${inn} onClick=${() => onCable(c.id)}><${CableEnd} end=${c.end} wires=${c.wires} /><b>${c.name}</b><small>${inn ? 'Connected' : c.line}</small></button>`; })}</div>
    <svg class="boards" ref=${svg} viewBox=${`0 0 ${view.w} ${view.h}`} style=${{ '--ratio': view.w / view.h }} role="group" aria-label="Boards and sockets">
      ${view.at.map(([b, x, y, o = {}]) => { const { h, ports: list } = BOARD[b], Art = ART[b], cut = o.cut || 0, clip = 'cut-' + b;
        return html`<g key=${b} transform=${o.turn ? `translate(${x + h} ${y}) rotate(90)` : `translate(${x} ${y - cut})`}>
          ${cut > 0 && html`<clipPath id=${clip}><rect x="-10" y=${cut} width="80" height="80" /></clipPath>`}
          <g clip-path=${cut ? `url(#${clip})` : undefined}><${Art} fs=${see.fs} /></g>
          ${list.map((q, i) => { const c = taken(q.id), [hx, hy, hw, hh] = area(q), [rx, ry, rw, rh] = area(q, true), again = first.has(q.id), info = by(q.id); first.add(q.id); nth[q.id] = (nth[q.id] ?? -1) + 1; const n = nth[q.id], used = c && (!q.outs ? !c.count || c.count === 1 || !!q.row || nth[q.id] < c.count : q.outs.some((n) => n <= c.count));
            return html`<g key=${i} data-port=${q.id} class=${'sock' + (bad?.id === q.id && bad.n === n ? ' bad' : '') + (used ? ' in' : '')} role=${again ? undefined : 'button'} tabindex=${again ? undefined : 0} aria-hidden=${again ? 'true' : undefined} aria-disabled=${!sel} aria-label=${again ? undefined : `${info.name}, ${info.kind}${c ? ', connected' : ''}`} onClick=${() => onPort(q.id, n)} onKeyDown=${(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPort(q.id, n); } }}>
              <${Socket} q=${q} tilt=${o.turn ? 90 : 0} /><${Label} q=${q} fs=${see.fs} />${used && html`<${Mated} q=${q} cable=${c} />`}<rect class="ring" x=${rx} y=${ry} width=${rw} height=${rh} rx="1.2" /><rect class="hit" x=${hx} y=${hy} width=${hw} height=${hh} /></g>`; })}
        </g>`; })}
    </svg>
    <svg class="runs" width=${see.w} height=${see.h} aria-hidden="true">${see.lines.map((l) => html`<path d=${l.d} class=${l.kind} />${l.kind !== 'bad' && html`<circle cx=${l.end[0]} cy=${l.end[1]} r=${l.kind.startsWith('thick') ? 6 : 4} />`}`)}</svg>
    ${see.tall && note && html`<div class="bench-note" aria-hidden="true">${note}</div>`}
  </div>`;
}
