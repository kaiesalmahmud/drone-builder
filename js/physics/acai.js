// Available Control Authority Index (Du, Quan et al., arXiv 1403.5986).
// Ω = { B·u : 0 ≤ u ≤ umax } is the attainable wrench polytope; the vehicle is controllable (for hover)
// iff the gravity wrench G is strictly inside Ω. ρ = signed distance from G to ∂Ω (>0 inside).
// B rows (m = 4): [thrust; roll torque; pitch torque; yaw torque]; m = 3 drops yaw (yaw-sacrificed).

function det(M) {
  const n = M.length; if (n === 1) return M[0][0];
  if (n === 2) return M[0][0] * M[1][1] - M[0][1] * M[1][0];
  let d = 0;
  for (let c = 0; c < n; c++) {
    const minor = M.slice(1).map((r) => r.filter((_, j) => j !== c));
    d += (c % 2 ? -1 : 1) * M[0][c] * det(minor);
  }
  return d;
}

// Unit vector orthogonal to m-1 column vectors in R^m (generalised cross product), or null if degenerate.
function normalTo(cols, m) {
  const xi = [];
  for (let i = 0; i < m; i++) {
    const minor = [];
    for (let r = 0; r < m; r++) if (r !== i) minor.push(cols.map((c) => c[r]));
    xi.push((i % 2 ? -1 : 1) * det(minor));
  }
  const l = Math.hypot(...xi);
  return l < 1e-12 ? null : xi.map((x) => x / l);
}

function* combos(n, k, start = 0, acc = []) {
  if (acc.length === k) { yield acc; return; }
  for (let i = start; i < n; i++) yield* combos(n, k, i + 1, [...acc, i]);
}

// B: array of m rows × n columns. umax: n. G: m.
export function acai(B, umax, G) {
  const m = B.length, n = B[0].length;
  const col = (j) => B.map((row) => row[j]);
  const cols = Array.from({ length: n }, (_, j) => col(j));
  const Fc = B.map((row) => row.reduce((s, b, j) => s + b * umax[j] / 2, 0));
  let rho = Infinity, any = false;
  for (const S of combos(n, m - 1)) {
    const xi = normalTo(S.map((j) => cols[j]), m);
    if (!xi) continue;
    any = true;
    let l = 0;
    for (let j = 0; j < n; j++) if (!S.includes(j)) l += Math.abs(xi.reduce((s, x, i) => s + x * cols[j][i], 0)) * umax[j] / 2;
    const dist = Math.abs(xi.reduce((s, x, i) => s + x * (Fc[i] - G[i]), 0));
    rho = Math.min(rho, l - dist);
  }
  return any ? rho : -Infinity;
}

// Build B for a rotor set. rotors: [{ pos:[x,y,z] relative to CG (m), spin, kmu (Q/T, m), k (thrust factor) }]
// Columns are per unit "upper-equivalent" thrust.
export function controlMatrix(rotors) {
  const T = [], L = [], M = [], N = [];
  for (const r of rotors) {
    const k = r.k ?? 1;
    T.push(k);
    L.push(-r.pos[2] * k);           // torque about +x (right): r × (0,f,0) → x = -z·f  (nose up when front pushes)
    M.push(r.pos[0] * k);            // torque about +z (aft): z = x·f
    N.push((r.spin === 'CW' ? 1 : -1) * r.kmu * (r.kq ?? 1));
  }
  return [T, L, M, N];
}

// Full analysis: healthy + every single-rotor failure, 4-DOF and yaw-sacrificed 3-DOF.
export function controllability(rotors, umax, weightN) {
  const B = controlMatrix(rotors);
  const G4 = [weightN, 0, 0, 0], G3 = [weightN, 0, 0];
  const B3 = B.slice(0, 3);
  const scale = weightN; // report ρ normalised by weight
  const healthy = acai(B, umax, G4), healthy3 = acai(B3, umax, G3);
  // A failure case counts as controllable only with a real margin: ≥ MARGIN of the healthy authority.
  // (A tiny CG offset turns the paper's exact ρ = 0 into a meaningless ±ε.)
  const MARGIN = 0.05;
  const failures = rotors.map((r, i) => {
    const u = umax.map((x, j) => (j === i ? 0 : x));
    const r4 = acai(B, u, G4), r3 = acai(B3, u, G3);
    const full = r4 > MARGIN * healthy;
    return { n: r.n, rho4: r4 / scale, rho3: r3 / scale, full, yawSacrifice: !full && r3 > MARGIN * healthy3 };
  });
  return {
    healthy: healthy / scale, healthyRaw: healthy, failures,
    survivable: failures.filter((f) => f.full).length,
    yawOnly: failures.filter((f) => f.yawSacrifice).length,
    n: rotors.length,
  };
}
