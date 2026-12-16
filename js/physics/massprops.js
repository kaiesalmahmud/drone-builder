// Mass properties: CG and inertia tensor (about CG) from primitive items via the parallel-axis theorem.
// Coordinates: metres, x right, y up, z aft (three.js convention; nose = -z).
import { m3, v3 } from './math.js';

export const shapes = {
  point: () => m3.zero(),
  box: (m, w, h, d) => m3.diag(m * (h * h + d * d) / 12, m * (w * w + d * d) / 12, m * (w * w + h * h) / 12),
  // solid cylinder radius r, length L along unit axis u
  cyl: (m, r, L, u = [0, 1, 0]) => {
    const local = m3.diag(m * (3 * r * r + L * L) / 12, m * r * r / 2, m * (3 * r * r + L * L) / 12);
    const R = m3.alignY(u); return m3.mul(m3.mul(R, local), m3.T(R));
  },
  // thin-walled/hollow tube outer r1, inner r2, along axis u
  tube: (m, r1, r2, L, u) => {
    const a = m * (r1 * r1 + r2 * r2) / 2, t = m * (3 * (r1 * r1 + r2 * r2) + L * L) / 12;
    const R = m3.alignY(u); return m3.mul(m3.mul(R, m3.diag(t, a, t)), m3.T(R));
  },
  // rotor disc of radius R with nb blades of mass mb (uniform rods hub→tip) + hub mass, axis u
  rotor: (mb, nb, R, mHub, u = [0, 1, 0]) => {
    const Iax = nb * mb * R * R / 3; const Itr = Iax / 2; // planar lamina, averaged over blade angle
    const R3 = m3.alignY(u); return m3.mul(m3.mul(R3, m3.diag(Itr, Iax, Itr)), m3.T(R3));
  },
};

// items: [{ name, group, m (kg), pos [m], J (3x3 about own CG) }]
export function massProperties(items) {
  let M = 0; let c = [0, 0, 0];
  for (const it of items) { M += it.m; c = v3.add(c, v3.scale(it.pos, it.m)); }
  const cg = M > 0 ? v3.scale(c, 1 / M) : [0, 0, 0];
  let J = m3.zero();
  for (const it of items) {
    const d = v3.sub(it.pos, cg), dd = v3.dot(d, d);
    const par = [
      it.m * (dd - d[0] * d[0]), -it.m * d[0] * d[1], -it.m * d[0] * d[2],
      -it.m * d[1] * d[0], it.m * (dd - d[1] * d[1]), -it.m * d[1] * d[2],
      -it.m * d[2] * d[0], -it.m * d[2] * d[1], it.m * (dd - d[2] * d[2]),
    ];
    J = m3.add(J, m3.add(it.J || m3.zero(), par));
  }
  return { mass: M, cg, J };
}

// Exact mass properties of a closed triangle mesh with uniform density (Eberly / Tonon style
// signed-tetrahedra integrals). positions: Float32Array xyz (metres), index optional.
export function meshMassProps(positions, index, density = 1) {
  const tri = (i) => [positions[3 * i], positions[3 * i + 1], positions[3 * i + 2]];
  const n = index ? index.length / 3 : positions.length / 9;
  let V = 0, cx = 0, cy = 0, cz = 0;
  let xx = 0, yy = 0, zz = 0, xy = 0, yz = 0, zx = 0, area = 0;
  for (let f = 0; f < n; f++) {
    const a = tri(index ? index[3 * f] : 3 * f), b = tri(index ? index[3 * f + 1] : 3 * f + 1), c = tri(index ? index[3 * f + 2] : 3 * f + 2);
    area += v3.len(v3.cross(v3.sub(b, a), v3.sub(c, a))) / 2;
    const d = v3.dot(a, v3.cross(b, c)) / 6; // signed tet volume with origin
    V += d;
    cx += d * (a[0] + b[0] + c[0]) / 4; cy += d * (a[1] + b[1] + c[1]) / 4; cz += d * (a[2] + b[2] + c[2]) / 4;
    // second moments of the tetrahedron (origin, a, b, c)
    const s = (i) => a[i] * a[i] + b[i] * b[i] + c[i] * c[i] + a[i] * b[i] + a[i] * c[i] + b[i] * c[i];
    const p = (i, j) => 2 * (a[i] * a[j] + b[i] * b[j] + c[i] * c[j]) + a[i] * b[j] + a[j] * b[i] + a[i] * c[j] + a[j] * c[i] + b[i] * c[j] + b[j] * c[i];
    xx += d * s(0) / 10; yy += d * s(1) / 10; zz += d * s(2) / 10;
    xy += d * p(0, 1) / 20; yz += d * p(1, 2) / 20; zx += d * p(2, 0) / 20;
  }
  if (V < 0) { V = -V; cx = -cx; cy = -cy; cz = -cz; xx = -xx; yy = -yy; zz = -zz; xy = -xy; yz = -yz; zx = -zx; }
  const cg = V > 0 ? [cx / V, cy / V, cz / V] : [0, 0, 0];
  const m = V * density;
  // inertia about origin then shift to CG
  const Io = [
    density * (yy + zz), -density * xy, -density * zx,
    -density * xy, density * (xx + zz), -density * yz,
    -density * zx, -density * yz, density * (xx + yy),
  ];
  const d = cg, dd = v3.dot(d, d);
  const par = [
    m * (dd - d[0] * d[0]), -m * d[0] * d[1], -m * d[0] * d[2],
    -m * d[1] * d[0], m * (dd - d[1] * d[1]), -m * d[1] * d[2],
    -m * d[2] * d[0], -m * d[2] * d[1], m * (dd - d[2] * d[2]),
  ];
  return { volume: V, area, cg, mass: m, J: m3.add(Io, m3.scale(par, -1)) };
}
