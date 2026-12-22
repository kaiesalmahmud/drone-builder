// Canvas charts shared by the lessons and the workbench: measured axes, units, a legend and a hover read-out.
// Two quantities never share one plot. A series on the 'right' axis gets a panel of its own with the same x scale.
const PALETTE = ['#2a6fc9', '#d9540f', '#1f9160', '#9a5fd0', '#c08a00'];
export const TONE = { ink: '#14212e', text: '#475766', dim: '#64737f', grid: '#e3eaee', axis: '#a3b1bc', paper: '#ffffff', power: '#c9430a', ok: '#1d7a4c', warn: '#8f5a00', bad: '#c22f2f', muted: '#a3b1bc' };
const FONT = 'Barlow, system-ui, sans-serif';

function niceTicks(min, max, count = 5, exact = false) {
  if (min === max) max = min + 1;
  const span = max - min, mag = 10 ** Math.floor(Math.log10(span / count));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) || mag * 10;
  const e = step * 1e-6, lo = (exact ? Math.ceil : Math.floor)((min + (exact ? -e : e)) / step) * step, hi = (exact ? Math.floor : Math.ceil)((max + (exact ? e : -e)) / step) * step, t = [];
  for (let v = lo; v <= hi + e; v += step) t.push(+v.toFixed(10));
  return Object.assign(t, { step });
}
const places = (step) => (step >= 1 ? (step % 1 ? 1 : 0) : Math.min(4, Math.ceil(-Math.log10(step) - 1e-9) + (/[25]5/.test(String(step)) ? 1 : 0)));
const read = (v) => { const a = Math.abs(v); return a >= 100 ? v.toFixed(0) : a >= 10 ? v.toFixed(1) : v.toFixed(2); };

function prepare(c, g) {
  const dpr = window.devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight;
  if (!W || !H) return null;
  c.width = W * dpr; c.height = H * dpr; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
  return [W, H];
}
document.fonts?.ready.then(() => window.dispatchEvent(new Event('chartfonts')));

export class LineChart {
  constructor(canvas) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.series = []; this.hover = null;
    canvas.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); this.hover = [e.clientX - r.left, e.clientY - r.top]; this.draw(); });
    canvas.addEventListener('pointerleave', () => { this.hover = null; this.draw(); });
    this.ro = new ResizeObserver(() => this.draw()); this.ro.observe(canvas);
    window.addEventListener('chartfonts', () => this.draw(), { once: true });
  }
  // series: [{ name, points: [[x, y]], color, dash, axis: 'left' | 'right', scatter, width, r, area, end }]
  // markers: [{ x | y, axis, label, color }]   operating point: { x, label }
  set(opts) { Object.assign(this, opts); this.draw(); }

  draw() {
    const g = this.g, size = prepare(this.c, g); if (!size) return;
    const [W, H] = size, all = (this.series || []).map((s, i) => ({ ...s, color: s.color || PALETTE[i % PALETTE.length] })); if (!all.length) return;
    const sides = all.some((s) => s.axis === 'right') ? ['left', 'right'] : ['left'], split = sides.length > 1, wide = W >= 460;
    const xs = all.flatMap((s) => s.points.map((p) => p[0])); if (!xs.length) return;
    this.range = [this.xMin ?? Math.min(...xs), this.xMax ?? Math.max(...xs)];
    const gap = 18, rects = sides.map((_, i) => (!split ? [0, 0, W, H] : wide ? [i * (W + gap) / 2, 0, (W - gap) / 2, H] : [0, i * H / 2, W, H / 2]));
    let at = null, active = null;
    const panels = sides.map((side, i) => this.panel(rects[i], side, all.filter((s) => (s.axis || 'left') === side)));
    if (this.hover) for (const p of panels) if (this.hover[0] >= p.l && this.hover[0] <= p.r && this.hover[1] >= p.box[1] && this.hover[1] <= p.box[1] + p.box[3]) { at = p.inv(this.hover[0]); active = p; }
    for (const p of panels) this.paint(p, at, p === active);
  }

  panel(box, side, S) {
    const g = this.g, [bx, by, bw, bh] = box; g.font = `12px ${FONT}`;
    const legend = [], named = S.filter((s) => s.name && !s.end); let lx = 0, row = 0;
    if (named.length > 1) for (const s of named) { const w = g.measureText(s.name).width + 32; if (lx + w > bw - 8 && lx) { lx = 0; row++; } legend.push({ s, x: lx, row }); lx += w; }
    const rows = legend.length ? row + 1 : 0, ys = S.flatMap((s) => s.points.map((p) => p[1])), given = side === 'right' ? this.yRight : this.yLeft;
    const marks = (this.markers || []).filter((m) => m.y != null && (m.axis || 'left') === side).map((m) => m.y);
    const top = by + 24 + rows * 17, b = by + bh - 38, ph = Math.max(20, b - top);
    const yt = niceTicks(...(given || [Math.min(0, ...ys), Math.max(...ys, ...marks.map((v) => v * 1.06))]), ph < 90 ? 3 : ph < 170 ? 4 : 5);
    const lab = yt.map((v) => v.toFixed(places(yt.step))), l = bx + 10 + Math.max(...lab.map((t) => g.measureText(t).width)), r = bx + bw - (S.some((s) => s.end) ? 56 : 14);
    const [x0, x1] = this.range, pw = r - l;
    const X = (x) => l + (x - x0) / (x1 - x0 || 1) * pw, Y = (y) => b - (y - yt[0]) / (yt[yt.length - 1] - yt[0]) * ph;
    return { box, side, S, legend, top, b, l, r, ph, pw, yt, lab, X, Y, inv: (px) => x0 + (px - l) / pw * (x1 - x0) };
  }

  paint(p, at, active) {
    const g = this.g, { box: [bx, by, bw], S, l, r, top, b, X, Y } = p, text = (t, x, y, c = TONE.text, a = 'left', w = 400) => { g.font = `${w} 12px ${FONT}`; g.fillStyle = c; g.textAlign = a; g.fillText(t, x, y); };
    const line = (pts, c, w = 1, dash = []) => { g.strokeStyle = c; g.lineWidth = w; g.setLineDash(dash); g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.stroke(); g.setLineDash([]); };
    text((p.side === 'right' ? this.y2Label : this.yLabel) || '', bx + 2, by + 13, TONE.ink, 'left', 600);
    for (const { s, x, row } of p.legend) { const y = by + 31 + row * 17; if (s.scatter) { g.fillStyle = s.color; g.beginPath(); g.arc(bx + x + 9, y - 4, 3.5, 0, 7); g.fill(); } else line([[bx + x + 2, y - 4], [bx + x + 16, y - 4]], s.color, 2, s.dash); text(s.name, bx + x + 21, y); }
    p.yt.forEach((v, i) => { const y = Math.round(Y(v)) + .5; line([[l, y], [r, y]], i ? TONE.grid : TONE.axis); text(p.lab[i], l - 7, y + 4, TONE.dim, 'right'); });
    const xt = niceTicks(...this.range, p.pw < 220 ? 4 : 6, true);
    for (const v of xt) { const x = Math.round(X(v)) + .5; line([[x, b], [x, b + 4]], TONE.axis); text(v.toFixed(places(xt.step)), x, b + 17, TONE.dim, 'center'); }
    if (this.xLabel) text(this.xLabel, (l + r) / 2, b + 33, TONE.text, 'center');
    g.save(); g.beginPath(); g.rect(l - 6, top - 6, p.pw + 12, p.ph + 12); g.clip();
    for (const s of S) {
      const pts = s.points.map(([x, y]) => [X(x), Y(y)]);
      if (s.area && pts.length) { g.fillStyle = s.color + '14'; g.beginPath(); g.moveTo(pts[0][0], b); pts.forEach((q) => g.lineTo(...q)); g.lineTo(pts[pts.length - 1][0], b); g.fill(); }
      if (!s.scatter) { g.lineJoin = 'round'; line(pts, s.color, s.width || 2, s.dash); }
      if (s.scatter || s.dots) for (const [x, y] of pts) { g.beginPath(); g.arc(x, y, s.r || 3.5, 0, 7); g.fillStyle = s.color; g.fill(); if ((s.r || 0) > 4) { g.strokeStyle = TONE.paper; g.lineWidth = 2; g.stroke(); } }
    }
    g.restore();
    const taken = [], plate = (t, x, y, c, a = 'left') => {
      g.font = `600 12px ${FONT}`; const w = g.measureText(t).width; if (a === 'left' && x + w > r) { x -= 8; a = 'right'; } if (a === 'right' && x - w < l) { x = l + 4; a = 'left'; }
      const x0 = a === 'right' ? x - w : x; while (taken.some((q) => Math.abs(q.y - y) < 15 && x0 < q.x1 + 4 && x0 + w > q.x0 - 4)) y += 15;
      taken.push({ x0, x1: x0 + w, y }); g.fillStyle = '#ffffffdd'; g.fillRect(x0 - 3, y - 11, w + 6, 15); text(t, x, y, c, a, 600);
    };
    for (const s of S) if (s.end && s.points.length) { const [x, y] = s.points[s.points.length - 1]; text(s.end, X(x) + 6, Y(y) + 4, s.strong ? TONE.ink : TONE.text, 'left', s.strong ? 600 : 400); }
    for (const m of (this.markers || []).filter((q) => q.x != null || (q.axis || 'left') === p.side)) {
      const c = m.color || TONE.text;
      if (m.x != null) { if (m.x < this.range[0] || m.x > this.range[1]) continue; const x = X(m.x); line([[x, top], [x, b]], c, 1, [4, 3]); if (m.label) plate(m.label, x + 5, top + 10, c); }
      else { const y = Y(m.y); if (y < top - 1 || y > b) continue; line([[l, y], [r, y]], c, 1, [4, 3]); if (m.label) {
        // a line close above this one needs its own label there, so this label goes underneath
        const crowded = (this.markers || []).some((q) => q !== m && q.y != null && (q.axis || 'left') === p.side && y - Y(q.y) >= 0 && y - Y(q.y) < 20);
        plate(m.label, r - 4, crowded || y - 5 < top + 6 ? y + 14 : y - 5, c, 'right');
      } }
    }
    if (this.point) for (const s of S.filter((q) => !q.scatter && !q.dash)) { const y = near(s.points, this.point.x); if (y == null) continue; line([[X(this.point.x), b], [X(this.point.x), Y(y)], [l, Y(y)]], TONE.power, 1, [3, 3]); g.beginPath(); g.arc(X(this.point.x), Y(y), 5.5, 0, 7); g.fillStyle = TONE.power; g.fill(); g.strokeStyle = TONE.paper; g.lineWidth = 2; g.stroke(); break; }
    if (at == null) return;
    line([[X(at), top], [X(at), b]], TONE.axis);
    const rowsOut = S.filter((s) => s.points.length).map((s) => { const y = s.scatter ? null : near(s.points, at); if (y != null) { g.beginPath(); g.arc(X(at), Y(y), 4, 0, 7); g.fillStyle = s.color; g.fill(); g.strokeStyle = TONE.paper; g.lineWidth = 2; g.stroke(); } return y == null ? null : [s.color, read(y), S.length > 1 ? s.end || s.name || '' : '']; }).filter(Boolean);
    if (!rowsOut.length) return;
    const unit = ((p.side === 'right' ? this.y2Label : this.yLabel) || '').match(/\(([^)]*)\)/)?.[1] || '', xu = (this.xLabel || '').match(/\(([^)]*)\)/)?.[1] || '', head = `at ${read(at)}${xu ? ' ' + xu : ''}`;
    g.font = `600 12px ${FONT}`; const w = Math.max(g.measureText(head).width, ...rowsOut.map((q) => g.measureText(`${q[1]} ${unit}  ${q[2]}`).width + 14)) + 18, h = 24 + rowsOut.length * 16;
    const x = X(at) + 12 + w > bx + bw ? X(at) - 12 - w : X(at) + 12, y = Math.min(top, b - h);
    if (!active && S.length > 3) return;
    g.fillStyle = TONE.paper; g.strokeStyle = TONE.axis; g.lineWidth = 1; g.beginPath(); g.roundRect(x, y, w, h, 4); g.fill(); g.stroke(); text(head, x + 9, y + 15, TONE.dim);
    rowsOut.forEach(([c, v, n], i) => { const yy = y + 31 + i * 16; g.fillStyle = c; g.fillRect(x + 9, yy - 8, 3, 9); text(`${v} ${unit}`, x + 18, yy, TONE.ink, 'left', 600); if (n) { g.font = `600 12px ${FONT}`; text(n, x + 18 + g.measureText(`${v} ${unit}  `).width, yy); } });
  }
}
function near(pts, x) {
  if (!pts.length || x < pts[0][0] - 1e-9 || x > pts[pts.length - 1][0] + 1e-9) return null;
  for (let i = 1; i < pts.length; i++) if (pts[i][0] >= x) { const [a, b] = [pts[i - 1], pts[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0] || 1); }
  return pts[pts.length - 1][1];
}

export class BarChart {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); this.ro = new ResizeObserver(() => this.draw()); this.ro.observe(canvas); }
  // bars: [{ label, value, color, sub }]
  set(opts) { Object.assign(this, opts); this.draw(); }
  draw() {
    const g = this.g; if (!this.bars) return; const size = prepare(this.c, g); if (!size) return;
    const [W, H] = size, bars = this.bars, max = this.max ?? Math.max(...bars.map((b) => Math.abs(b.value)), 1e-9);
    g.font = `12px ${FONT}`; const lw = Math.min(W * .4, 14 + Math.max(...bars.map((b) => g.measureText(b.label).width))), tail = 14 + Math.max(...bars.map((b) => g.measureText(b.sub ?? read(b.value)).width));
    const rowH = Math.min(26, (H - 8) / bars.length), span = Math.max(20, W - lw - tail), mid = (i) => 4 + (i + .5) * rowH;
    if (this.refLine != null) { const x = lw + span * this.refLine / max; g.strokeStyle = TONE.bad; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 8 + bars.length * rowH); g.stroke(); g.setLineDash([]); }
    bars.forEach((b, i) => {
      const w = Math.max(2, span * Math.abs(b.value) / max), h = Math.min(14, rowH - 4);
      g.fillStyle = TONE.text; g.textAlign = 'right'; g.fillText(b.label, lw - 8, mid(i) + 4);
      g.fillStyle = b.color || PALETTE[0]; g.beginPath(); g.roundRect(lw, mid(i) - h / 2, w, h, [0, 3, 3, 0]); g.fill();
      g.fillStyle = TONE.ink; g.textAlign = 'left'; g.fillText(b.sub ?? read(b.value), lw + w + 7, mid(i) + 4);
    });
    g.fillStyle = TONE.axis; g.fillRect(lw - 1, 0, 1, 8 + bars.length * rowH);
  }
}
export { PALETTE };
