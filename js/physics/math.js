// Small linear-algebra helpers (row-major 3x3 as arrays of 9, vectors as arrays of 3).
export const v3 = {
  add: (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]],
  sub: (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]],
  scale: (a, s) => [a[0] * s, a[1] * s, a[2] * s],
  dot: (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2],
  cross: (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]],
  len: (a) => Math.hypot(a[0], a[1], a[2]),
  norm: (a) => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; },
};

export const m3 = {
  zero: () => [0, 0, 0, 0, 0, 0, 0, 0, 0],
  eye: (s = 1) => [s, 0, 0, 0, s, 0, 0, 0, s],
  diag: (a, b, c) => [a, 0, 0, 0, b, 0, 0, 0, c],
  add: (A, B) => A.map((x, i) => x + B[i]),
  scale: (A, s) => A.map((x) => x * s),
  mul: (A, B) => {
    const C = new Array(9).fill(0);
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      let s = 0; for (let k = 0; k < 3; k++) s += A[i * 3 + k] * B[k * 3 + j]; C[i * 3 + j] = s;
    }
    return C;
  },
  T: (A) => [A[0], A[3], A[6], A[1], A[4], A[7], A[2], A[5], A[8]],
  mulv: (A, v) => [
    A[0] * v[0] + A[1] * v[1] + A[2] * v[2],
    A[3] * v[0] + A[4] * v[1] + A[5] * v[2],
    A[6] * v[0] + A[7] * v[1] + A[8] * v[2],
  ],
  det: (A) => A[0] * (A[4] * A[8] - A[5] * A[7]) - A[1] * (A[3] * A[8] - A[5] * A[6]) + A[2] * (A[3] * A[7] - A[4] * A[6]),
  inv: (A) => {
    const d = m3.det(A); if (Math.abs(d) < 1e-18) return m3.eye(0);
    const i = 1 / d;
    return [
      (A[4] * A[8] - A[5] * A[7]) * i, (A[2] * A[7] - A[1] * A[8]) * i, (A[1] * A[5] - A[2] * A[4]) * i,
      (A[5] * A[6] - A[3] * A[8]) * i, (A[0] * A[8] - A[2] * A[6]) * i, (A[2] * A[3] - A[0] * A[5]) * i,
      (A[3] * A[7] - A[4] * A[6]) * i, (A[1] * A[6] - A[0] * A[7]) * i, (A[0] * A[4] - A[1] * A[3]) * i,
    ];
  },
  // rotation taking local +Y to unit vector u (used for cylinders/rods)
  alignY: (u) => {
    const y = [0, 1, 0]; const c = v3.dot(y, u);
    if (c > 0.999999) return m3.eye();
    if (c < -0.999999) return m3.diag(1, -1, -1);
    const ax = v3.norm(v3.cross(y, u)); const s = Math.sqrt(1 - c * c); const t = 1 - c;
    const [x, yy, z] = ax;
    return [
      t * x * x + c, t * x * yy - s * z, t * x * z + s * yy,
      t * x * yy + s * z, t * yy * yy + c, t * yy * z - s * x,
      t * x * z - s * yy, t * yy * z + s * x, t * z * z + c,
    ];
  },
};

// Symmetric 3x3 eigenvalues (principal moments) via Jacobi iteration.
export function eigSym3(A) {
  const a = [[A[0], A[1], A[2]], [A[3], A[4], A[5]], [A[6], A[7], A[8]]];
  for (let it = 0; it < 50; it++) {
    let p = 0, q = 1, max = Math.abs(a[0][1]);
    if (Math.abs(a[0][2]) > max) { p = 0; q = 2; max = Math.abs(a[0][2]); }
    if (Math.abs(a[1][2]) > max) { p = 1; q = 2; max = Math.abs(a[1][2]); }
    if (max < 1e-14) break;
    const th = 0.5 * Math.atan2(2 * a[p][q], a[q][q] - a[p][p]);
    const c = Math.cos(th), s = Math.sin(th);
    for (let k = 0; k < 3; k++) {
      const akp = a[k][p], akq = a[k][q];
      a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq;
    }
    for (let k = 0; k < 3; k++) {
      const apk = a[p][k], aqk = a[q][k];
      a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk;
    }
  }
  return [a[0][0], a[1][1], a[2][2]];
}

export function lerp(a, b, t) { return a + (b - a) * t; }
export function clamp(x, lo, hi) { return x < lo ? lo : x > hi ? hi : x; }

// Piecewise-linear interpolation y(x) on ascending xs.
export function interp(xs, ys, x) {
  const n = xs.length;
  if (x <= xs[0]) return ys[0] + (ys[1] - ys[0]) * (x - xs[0]) / (xs[1] - xs[0]);
  if (x >= xs[n - 1]) return ys[n - 1] + (ys[n - 1] - ys[n - 2]) * (x - xs[n - 1]) / (xs[n - 1] - xs[n - 2]);
  let i = 1; while (xs[i] < x) i++;
  const t = (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
  return ys[i - 1] + (ys[i] - ys[i - 1]) * t;
}

// Monotone cubic (Fritsch–Carlson) interpolation for smooth curves through table points.
export function makePchip(xs, ys) {
  const n = xs.length, h = [], d = [], m = new Array(n);
  for (let i = 0; i < n - 1; i++) { h[i] = xs[i + 1] - xs[i]; d[i] = (ys[i + 1] - ys[i]) / h[i]; }
  m[0] = d[0]; m[n - 1] = d[n - 2];
  for (let i = 1; i < n - 1; i++) {
    if (d[i - 1] * d[i] <= 0) m[i] = 0;
    else { const w1 = 2 * h[i] + h[i - 1], w2 = h[i] + 2 * h[i - 1]; m[i] = (w1 + w2) / (w1 / d[i - 1] + w2 / d[i]); }
  }
  return (x) => {
    if (x <= xs[0]) return ys[0] + m[0] * (x - xs[0]);
    if (x >= xs[n - 1]) return ys[n - 1] + m[n - 1] * (x - xs[n - 1]);
    let i = 0; while (xs[i + 1] < x) i++;
    const t = (x - xs[i]) / h[i], t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * ys[i] + (t3 - 2 * t2 + t) * h[i] * m[i] + (-2 * t3 + 3 * t2) * ys[i + 1] + (t3 - t2) * h[i] * m[i + 1];
  };
}

// Bisection root find for monotone f on [lo, hi].
export function bisect(f, lo, hi, iters = 60) {
  let flo = f(lo);
  for (let i = 0; i < iters; i++) {
    const mid = 0.5 * (lo + hi), fm = f(mid);
    if ((fm > 0) === (flo > 0)) { lo = mid; flo = fm; } else hi = mid;
  }
  return 0.5 * (lo + hi);
}

// Least squares for small dense systems: minimise |A x - b|, A as array of rows.
export function lstsq(A, b) {
  const n = A[0].length;
  const AtA = Array.from({ length: n }, () => new Array(n).fill(0));
  const Atb = new Array(n).fill(0);
  for (let r = 0; r < A.length; r++) for (let i = 0; i < n; i++) {
    Atb[i] += A[r][i] * b[r];
    for (let j = 0; j < n; j++) AtA[i][j] += A[r][i] * A[r][j];
  }
  return solve(AtA, Atb);
}

export function solve(M, y) {
  const n = y.length, A = M.map((r, i) => [...r, y[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
    [A[c], A[p]] = [A[p], A[c]];
    const piv = A[c][c]; if (Math.abs(piv) < 1e-15) return new Array(n).fill(0);
    for (let r = 0; r < n; r++) if (r !== c) {
      const f = A[r][c] / piv; for (let k = c; k <= n; k++) A[r][k] -= f * A[c][k];
    }
  }
  return A.map((r, i) => r[n] / r[i]);
}
