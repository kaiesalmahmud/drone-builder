// Minimal crisp canvas charts (line + bar) with axes, legend and hover read-out. No dependencies.
const PALETTE = ['#4ea1ff', '#ffb020', '#3ecf8e', '#ff6b8a', '#b48cff', '#5ad1e6', '#e8e8e8'];

function niceTicks(min, max, count = 5) {
  if (min === max) { max = min + 1; }
  const span = max - min, step0 = span / count, mag = 10 ** Math.floor(Math.log10(step0));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => span / s <= count) || mag * 10;
  const lo = Math.floor(min / step) * step, hi = Math.ceil(max / step) * step, t = [];
  for (let v = lo; v <= hi + step * 1e-6; v += step) t.push(+v.toFixed(10));
  return t;
}

export class LineChart {
  constructor(canvas) {
    this.c = canvas; this.g = canvas.getContext('2d'); this.series = []; this.hoverX = null;
    canvas.addEventListener('pointermove', (e) => { const r = canvas.getBoundingClientRect(); this.hoverX = e.clientX - r.left; this.draw(); });
    canvas.addEventListener('pointerleave', () => { this.hoverX = null; this.draw(); });
    new ResizeObserver(() => this.draw()).observe(canvas);
  }
  // series: [{ name, points: [[x,y]], color, dash, axis: 'left'|'right', fill }]
  set(opts) { Object.assign(this, opts); this.draw(); }

  draw() {
    const c = this.c, dpr = window.devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight;
    if (!W || !H) return;
    c.width = W * dpr; c.height = H * dpr; const g = this.g; g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, W, H);
    const S = this.series || []; if (!S.length) return;
    const hasRight = S.some((s) => s.axis === 'right');
    g.font = '11px Inter, system-ui, sans-serif';
    // legend layout: wrap into rows under the plot
    const legend = []; { let lx = 58, row = 0; S.forEach((s, i) => { if (!s.name) return; const w = g.measureText(s.name).width + 30; if (lx + w > W - 10 && lx > 58) { lx = 58; row++; } legend.push({ s, i, x: lx, row }); lx += w; }); }
    const rows = legend.length ? Math.max(...legend.map((l) => l.row)) + 1 : 0;
    const pad = { l: 50, r: hasRight ? 50 : 16, t: 22, b: 36 + rows * 15 };
    const pw = W - pad.l - pad.r, ph = H - pad.t - pad.b;
    const xs = S.flatMap((s) => s.points.map((p) => p[0]));
    const ext = (axis) => { const ys = S.filter((s) => (s.axis || 'left') === axis).flatMap((s) => s.points.map((p) => p[1])); return ys.length ? [Math.min(0, ...ys), Math.max(...ys)] : [0, 1]; };
    const xt = niceTicks(this.xMin ?? Math.min(...xs), this.xMax ?? Math.max(...xs), 6);
    const ltL = this.yLeft ? niceTicks(...this.yLeft, 5) : niceTicks(...ext('left'), 5);
    const ltR = hasRight ? (this.yRight ? niceTicks(...this.yRight, 5) : niceTicks(...ext('right'), 5)) : null;
    const X = (x) => pad.l + (x - xt[0]) / (xt[xt.length - 1] - xt[0]) * pw;
    const Y = (y, t) => pad.t + ph - (y - t[0]) / (t[t.length - 1] - t[0]) * ph;
    g.font = '11px Inter, system-ui, sans-serif'; g.fillStyle = '#8a94a6'; g.strokeStyle = '#263041'; g.lineWidth = 1;
    for (const v of ltL) { const y = Y(v, ltL); g.beginPath(); g.moveTo(pad.l, y + 0.5); g.lineTo(W - pad.r, y + 0.5); g.stroke(); g.textAlign = 'right'; g.fillText(fmt(v), pad.l - 6, y + 4); }
    if (ltR) for (const v of ltR) { g.textAlign = 'left'; g.fillText(fmt(v), W - pad.r + 6, Y(v, ltR) + 4); }
    for (const v of xt) { g.textAlign = 'center'; g.fillText(fmt(v), X(v), H - pad.b + 16); }
    if (this.xLabel) { g.textAlign = 'right'; g.fillStyle = '#b8c2d3'; g.fillText(this.xLabel, W - pad.r, H - pad.b + 31); }
    if (this.yLabel) { g.textAlign = 'left'; g.fillStyle = '#b8c2d3'; g.fillText(this.yLabel, pad.l, 13); }
    if (this.y2Label) { g.textAlign = 'right'; g.fillStyle = '#b8c2d3'; g.fillText(this.y2Label, W - pad.r, 13); }
    // bands / markers
    for (const m of this.markers || []) {
      g.strokeStyle = m.color || '#ffffff55'; g.setLineDash([4, 4]); g.beginPath();
      if (m.x != null) { g.moveTo(X(m.x), pad.t); g.lineTo(X(m.x), pad.t + ph); }
      if (m.y != null) { const t = m.axis === 'right' ? ltR : ltL; g.moveTo(pad.l, Y(m.y, t)); g.lineTo(W - pad.r, Y(m.y, t)); }
      g.stroke(); g.setLineDash([]);
      if (m.label) { g.fillStyle = m.color || '#ccc'; if (m.x != null) { g.textAlign = 'left'; g.fillText(m.label, X(m.x) + 4, pad.t + 10); } else { g.textAlign = 'right'; g.fillText(m.label, W - pad.r - 4, Y(m.y, m.axis === 'right' ? ltR : ltL) - 4); } }
    }
    S.forEach((s, i) => {
      const t = s.axis === 'right' ? ltR : ltL, col = s.color || PALETTE[i % PALETTE.length];
      g.strokeStyle = col; g.lineWidth = s.width || 2; g.setLineDash(s.dash || []);
      if (!s.scatter) { g.beginPath(); s.points.forEach(([x, y], k) => (k ? g.lineTo(X(x), Y(y, t)) : g.moveTo(X(x), Y(y, t)))); g.stroke(); } g.setLineDash([]);
      if (s.dots || s.scatter) { g.fillStyle = col; for (const [x, y] of s.points) { g.beginPath(); g.arc(X(x), Y(y, t), s.r || 3, 0, Math.PI * 2); g.fill(); } }
      if (s.labels) { g.fillStyle = '#dfe6f0'; g.textAlign = 'left'; s.points.forEach(([x, y], k) => s.labels[k] && g.fillText(s.labels[k], X(x) + 7, Y(y, t) - 6)); }
    });
    // legend
        legend.forEach(({ s, i, x, row }) => { const col = s.color || PALETTE[i % PALETTE.length]; const y = H - pad.b + 44 + row * 15; g.fillStyle = col; g.fillRect(x, y - 5, 10, 3); g.fillStyle = '#c9d1de'; g.textAlign = 'left'; g.fillText(s.name, x + 14, y); });
    // hover read-out
    if (this.hoverX != null && this.hoverX > pad.l && this.hoverX < W - pad.r) {
      const xv = xt[0] + (this.hoverX - pad.l) / pw * (xt[xt.length - 1] - xt[0]);
      g.strokeStyle = '#ffffff44'; g.beginPath(); g.moveTo(this.hoverX, pad.t); g.lineTo(this.hoverX, pad.t + ph); g.stroke();
      const lines = [`${this.xLabel || 'x'}: ${fmt(xv)}`];
      S.forEach((s) => { if (!s.points.length) return; let best = s.points[0]; for (const p of s.points) if (Math.abs(p[0] - xv) < Math.abs(best[0] - xv)) best = p; lines.push(`${s.name || ''}: ${fmt(best[1])}`); });
      const bw = Math.max(...lines.map((l) => g.measureText(l).width)) + 16, bx = Math.min(this.hoverX + 10, W - bw - 4);
      g.fillStyle = '#0b0f15ee'; g.fillRect(bx, pad.t + 18, bw, lines.length * 15 + 8); g.fillStyle = '#e6edf7';
      lines.forEach((l, k) => g.fillText(l, bx + 8, pad.t + 34 + k * 15));
    }
  }
}

export class BarChart {
  constructor(canvas) { this.c = canvas; this.g = canvas.getContext('2d'); new ResizeObserver(() => this.draw()).observe(canvas); }
  // bars: [{ label, value, color, sub }]
  set(opts) { Object.assign(this, opts); this.draw(); }
  draw() {
    const c = this.c, dpr = window.devicePixelRatio || 1, W = c.clientWidth, H = c.clientHeight;
    if (!W || !H || !this.bars) return;
    c.width = W * dpr; c.height = H * dpr; const g = this.g; g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, W, H);
    const bars = this.bars, max = this.max ?? Math.max(...bars.map((b) => Math.abs(b.value)), 1e-9);
    const lw = this.labelWidth ?? 170, rowH = Math.min(22, (H - 8) / bars.length);
    g.font = '11px Inter, system-ui, sans-serif';
    bars.forEach((b, i) => {
      const y = 4 + i * rowH, w = Math.max(1, (W - lw - 200) * Math.abs(b.value) / max);
      g.fillStyle = '#9aa5b8'; g.textAlign = 'right'; g.fillText(b.label, lw - 8, y + rowH * 0.65);
      g.fillStyle = b.color || PALETTE[0]; g.fillRect(lw, y + rowH * 0.18, w, rowH * 0.64);
      g.fillStyle = '#dbe3ef'; g.textAlign = 'left'; g.fillText(b.sub ?? fmt(b.value), lw + w + 6, y + rowH * 0.65);
    });
    if (this.refLine != null) { const x = lw + (W - lw - 200) * this.refLine / max; g.strokeStyle = '#ff6b8a'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H); g.stroke(); g.setLineDash([]); }
  }
}

function fmt(v) { const a = Math.abs(v); return a >= 1000 ? v.toFixed(0) : a >= 100 ? v.toFixed(0) : a >= 10 ? v.toFixed(1) : a >= 1 ? v.toFixed(2) : v.toFixed(3); }
export { PALETTE };
