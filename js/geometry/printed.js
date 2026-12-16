// 3D-printed custom parts: parametric templates, STL import, mass (shell + infill), inertia from the mesh,
// closed-form strength / thermal / resonance checks, and STL / 3MF export.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { MATERIALS, AVIONICS } from '../data/components.js';
import { meshMassProps } from '../physics/massprops.js';
import { m3 } from '../physics/math.js';

const MM = 0.001, G = 9.80665;

// ---------- template definitions: params (mm), defaults, geometry builder (returns geometry in metres, local frame)
// place(a, part) → array of THREE.Matrix4 instance transforms in the vehicle frame.
export const TEMPLATES = {
  gpsMast: {
    name: 'GPS mast (replaces M600 mount)', icon: '📡', printAxis: 'y',
    params: { height: { v: 160, min: 60, max: 300, label: 'Height' }, tubeD: { v: 14, min: 8, max: 30, label: 'Tube Ø' }, wall: { v: 2.4, min: 1.2, max: 6, label: 'Wall' }, topD: { v: 72, min: 40, max: 100, label: 'Top plate Ø' }, offsetZ: { v: 60, min: -200, max: 200, label: 'Position Z (aft +)' } },
    geometry(p) {
      const h = p.height, r = p.tubeD / 2, ri = r - p.wall, base = r * 2.6, top = p.topD / 2;
      const prof = [[ri, 0], [base, 0], [base, 3], [r + 2, 8], [r, 14], [r, h - 6], [top * 0.5, h - 3], [top, h - 3], [top, h], [ri, h], [ri, 0]];
      const g = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x * MM, y * MM)), 48);
      return g;
    },
    place(a, p) { return [new THREE.Matrix4().makeTranslation(0, 0.02, p.offsetZ * MM)]; },
    carries: (a, b) => (b.avionics?.here4 ? AVIONICS.here4.mass_g : 0),
  },
  tubeClamp: {
    name: 'Arm tube clamp + accessory pad', icon: '🗜️', printAxis: 'x',
    params: { clearance: { v: 0.2, min: 0, max: 0.6, step: 0.05, label: 'Bore clearance' }, wall: { v: 4, min: 2, max: 8, label: 'Wall' }, width: { v: 26, min: 10, max: 60, label: 'Width' }, padL: { v: 40, min: 0, max: 100, label: 'Pad length' }, radiusFrac: { v: 0.55, min: 0.3, max: 0.92, step: 0.01, label: 'Position along arm' }, allArms: { v: 1, min: 0, max: 1, label: 'On every arm (1/0)' }, accessory_g: { v: 30, min: 0, max: 500, label: 'Accessory mass (g)' } },
    geometry(p, a) {
      const D = a.r.frame.armTube, ro = D / 2 + p.clearance + p.wall, ri = D / 2 + p.clearance;
      const s = new THREE.Shape(); s.absarc(0, 0, ro, 0, Math.PI * 2, false);
      const hole = new THREE.Path(); hole.absarc(0, 0, ri, 0, Math.PI * 2, true); s.holes.push(hole);
      const ring = new THREE.ExtrudeGeometry(s, { depth: p.width, bevelEnabled: false, curveSegments: 40 });
      ring.translate(0, 0, -p.width / 2);
      const lug = new THREE.BoxGeometry(p.wall * 2 + 3, 12, p.width); lug.translate(0, -(ro + 5), 0);
      const parts = [ring, lug];
      if (p.padL > 0) { const pad = new THREE.BoxGeometry(Math.max(p.padL, ro * 2), 4, p.width); pad.translate(0, ro + 1.5, 0); parts.push(pad); }
      const g = mergeGeometries(parts.map((x) => (x.index ? x.toNonIndexed() : x)));
      g.rotateY(Math.PI / 2); g.scale(MM, MM, MM); // tube axis → local x
      return g;
    },
    place(a, p) {
      const arms = [...new Set(a.rotors.map((q) => q.angleDeg))];
      const R = a.r.frame.wheelbase / 2 * MM, use = p.allArms ? arms : arms.slice(0, 1);
      return use.map((deg) => {
        const ang = deg * Math.PI / 180, ux = Math.sin(ang), uz = -Math.cos(ang);
        const m = new THREE.Matrix4().makeRotationY(Math.atan2(-uz, ux));
        m.setPosition(ux * R * p.radiusFrac, 0, uz * R * p.radiusFrac); return m;
      });
    },
    carries: (a, b, p) => p.accessory_g,
  },
  payloadPlate: {
    name: 'Payload / gimbal plate', icon: '🧩', printAxis: 'y',
    params: { w: { v: 180, min: 60, max: 400, label: 'Width' }, d: { v: 160, min: 60, max: 400, label: 'Depth' }, t: { v: 4, min: 2, max: 10, step: 0.5, label: 'Thickness' }, holes: { v: 1, min: 0, max: 1, label: 'Lightening holes (1/0)' }, drop: { v: 40, min: 0, max: 200, label: 'Drop below battery' } },
    geometry(p) {
      const s = new THREE.Shape(), w = p.w / 2, d = p.d / 2, rr = 8;
      s.moveTo(-w + rr, -d); s.lineTo(w - rr, -d); s.quadraticCurveTo(w, -d, w, -d + rr); s.lineTo(w, d - rr); s.quadraticCurveTo(w, d, w - rr, d);
      s.lineTo(-w + rr, d); s.quadraticCurveTo(-w, d, -w, d - rr); s.lineTo(-w, -d + rr); s.quadraticCurveTo(-w, -d, -w + rr, -d);
      if (p.holes) {
        const nx = Math.max(1, Math.floor(p.w / 45)), nz = Math.max(1, Math.floor(p.d / 45));
        for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
          const h = new THREE.Path(), cx = -w + (i + 0.5) * p.w / nx, cz = -d + (j + 0.5) * p.d / nz;
          h.absarc(cx, cz, Math.min(p.w / nx, p.d / nz) * 0.3, 0, Math.PI * 2, true); s.holes.push(h);
        }
      }
      const g = new THREE.ExtrudeGeometry(s, { depth: p.t, bevelEnabled: false, curveSegments: 16 });
      g.rotateX(-Math.PI / 2); g.scale(MM, MM, MM); return g;
    },
    place(a, p) { const bb = a.r.batteryBox; return [new THREE.Matrix4().makeTranslation(0, -(0.02 + 0.03 + bb[1]) - p.drop * MM, 0)]; },
    carries: (a, b) => b.payload?.mass_g || 0,
    span: (p) => p.d,
  },
  batteryTray: {
    name: 'Battery tray', icon: '🔋', printAxis: 'y',
    params: { t: { v: 3, min: 1.5, max: 8, step: 0.5, label: 'Floor thickness' }, wallH: { v: 15, min: 0, max: 50, label: 'Wall height' }, wall: { v: 2.4, min: 1.2, max: 5, label: 'Wall' }, margin: { v: 4, min: 0, max: 20, label: 'Fit margin' } },
    geometry(p, a) {
      const [bw, , bl] = a.r.batteryBox.map((x) => x / MM);
      const W = bw + 2 * (p.margin + p.wall), L = bl + 2 * (p.margin + p.wall);
      const parts = [new THREE.BoxGeometry(W, p.t, L).translate(0, -p.t / 2, 0)];
      if (p.wallH > 0) for (const s of [-1, 1]) {
        parts.push(new THREE.BoxGeometry(p.wall, p.wallH, L).translate(s * (W / 2 - p.wall / 2), p.wallH / 2, 0));
        parts.push(new THREE.BoxGeometry(W * 0.5, p.wallH, p.wall).translate(0, p.wallH / 2, s * (L / 2 - p.wall / 2)));
      }
      const g = mergeGeometries(parts.map((x) => (x.index ? x.toNonIndexed() : x))); g.scale(MM, MM, MM); return g;
    },
    place(a) { const bb = a.r.batteryBox; return [new THREE.Matrix4().makeTranslation(0, -(0.02 + 0.03 + bb[1]), 0)]; },
    carries: (a) => a.r.pack.mass_g,
    span: (p, a) => a.r.batteryBox[2] / MM,
  },
  landingFoot: {
    name: 'Landing feet (TPU / PETG)', icon: '🦶', printAxis: 'y',
    params: { tubeD: { v: 16, min: 8, max: 30, label: 'Skid tube Ø' }, footD: { v: 46, min: 20, max: 90, label: 'Foot Ø' }, h: { v: 28, min: 10, max: 60, label: 'Height' } },
    geometry(p) {
      const r = p.tubeD / 2, R = p.footD / 2, h = p.h;
      const prof = [[0, 0], [R, 0], [R, 3], [r + 4, h * 0.5], [r + 3, h], [0, h]];
      const g = new THREE.LatheGeometry(prof.map(([x, y]) => new THREE.Vector2(x * MM, y * MM)), 40);
      return g;
    },
    place(a, p) {
      const f = a.r.frame, gs = f.gearSpread / 2 * MM, gh = f.gearHeight * MM, gl = f.hubDia * MM * 1.4;
      const out = [];
      for (const s of [-1, 1]) for (const z of [-1, 1]) out.push(new THREE.Matrix4().makeTranslation(s * gs, -gh - 0.008 - p.h * MM * 0.2, z * gl * 0.4));
      return out;
    },
    carries: (a) => a.mp.mass * 1000 / 4,
  },
  propGuard: {
    name: 'Prop guard rings', icon: '⭕', printAxis: 'y',
    params: { gap: { v: 15, min: 5, max: 60, label: 'Tip gap' }, h: { v: 25, min: 8, max: 60, label: 'Ring height' }, t: { v: 2.0, min: 1.2, max: 5, step: 0.2, label: 'Ring wall' }, struts: { v: 3, min: 2, max: 6, label: 'Struts' } },
    geometry(p, a) {
      const R = a.r.prop.d * 25.4 / 2 + p.gap;
      const s = new THREE.Shape(); s.absarc(0, 0, R + p.t, 0, Math.PI * 2, false);
      const h = new THREE.Path(); h.absarc(0, 0, R, 0, Math.PI * 2, true); s.holes.push(h);
      const ring = new THREE.ExtrudeGeometry(s, { depth: p.h, bevelEnabled: false, curveSegments: 96 });
      ring.rotateX(-Math.PI / 2); ring.translate(0, -p.h / 2, 0);
      const parts = [(ring.index ? ring.toNonIndexed() : ring)];
      for (let i = 0; i < p.struts; i++) {
        const b = new THREE.BoxGeometry(R, 4, 6); b.translate(R / 2, -p.h / 2 - 2, 0); b.rotateY((i / p.struts) * Math.PI * 2 + Math.PI / p.struts); parts.push(b.index ? b.toNonIndexed() : b);
      }
      const g = mergeGeometries(parts); g.scale(MM, MM, MM); return g;
    },
    place(a) {
      const seen = new Set(), out = [];
      for (const q of a.rotors) { const k = q.angleDeg; if (seen.has(k)) continue; seen.add(k); out.push(new THREE.Matrix4().makeTranslation(q.x, q.discY, q.z)); }
      return out;
    },
    carries: () => 0,
  },
  cameraBox: {
    name: 'Sensor / camera enclosure', icon: '📷', printAxis: 'y',
    params: { w: { v: 70, min: 20, max: 200, label: 'Width' }, h: { v: 50, min: 15, max: 150, label: 'Height' }, d: { v: 60, min: 20, max: 200, label: 'Depth' }, wall: { v: 2.4, min: 1.2, max: 5, label: 'Wall' }, x: { v: 0, min: -300, max: 300, label: 'Position X' }, z: { v: -150, min: -400, max: 400, label: 'Position Z (aft +)' }, contents_g: { v: 120, min: 0, max: 2000, label: 'Contents mass (g)' } },
    geometry(p) {
      const { w, h, d, wall } = p; const parts = [];
      parts.push(new THREE.BoxGeometry(w, wall, d).translate(0, -h / 2 + wall / 2, 0));
      parts.push(new THREE.BoxGeometry(w, wall, d).translate(0, h / 2 - wall / 2, 0));
      for (const s of [-1, 1]) parts.push(new THREE.BoxGeometry(wall, h - 2 * wall, d).translate(s * (w / 2 - wall / 2), 0, 0));
      parts.push(new THREE.BoxGeometry(w - 2 * wall, h - 2 * wall, wall).translate(0, 0, d / 2 - wall / 2));
      const g = mergeGeometries(parts.map((x) => (x.index ? x.toNonIndexed() : x))); g.scale(MM, MM, MM); return g;
    },
    place(a, p) { return [new THREE.Matrix4().makeTranslation(p.x * MM, -0.05, p.z * MM)]; },
    carries: (a, b, p) => p.contents_g, span: (p) => p.w,
  },
  stl: {
    name: 'Imported STL', icon: '📦', printAxis: 'z',
    params: { scale: { v: 1, min: 0.01, max: 10, step: 0.01, label: 'Scale (file units → mm)' }, x: { v: 0, min: -800, max: 800, label: 'X' }, y: { v: 0, min: -600, max: 600, label: 'Y' }, z: { v: 0, min: -800, max: 800, label: 'Z' }, rotX: { v: 0, min: -180, max: 180, label: 'Rot X°' }, rotY: { v: 0, min: -180, max: 180, label: 'Rot Y°' }, rotZ: { v: 0, min: -180, max: 180, label: 'Rot Z°' } },
    geometry(p, a, part) {
      const g = part._stlGeometry.clone(); g.scale(p.scale * MM, p.scale * MM, p.scale * MM);
      g.computeBoundingBox(); const c = new THREE.Vector3(); g.boundingBox.getCenter(c); g.translate(-c.x, -c.y, -c.z);
      return g;
    },
    place(a, p) {
      const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(p.rotX * Math.PI / 180, p.rotY * Math.PI / 180, p.rotZ * Math.PI / 180));
      m.setPosition(p.x * MM, p.y * MM, p.z * MM); return [m];
    },
    carries: () => 0,
  },
};

export const PRINT_DEFAULTS = { material: 'petg', infill: 25, perimeters: 3, layerH: 0.2, topBottom: 4, lineW: 0.45 };

export function newPart(template, extra = {}) {
  const t = TEMPLATES[template];
  const params = Object.fromEntries(Object.entries(t.params).map(([k, d]) => [k, d.v]));
  return { uid: Math.random().toString(36).slice(2, 9), template, params, ...PRINT_DEFAULTS, printAxis: t.printAxis, enabled: true, ...extra };
}

// Tier-1 mass model. geometry in metres. Returns per-instance numbers.
export function estimateMass(geometry, part) {
  const g = geometry.index ? geometry.toNonIndexed() : geometry;
  const pos = g.attributes.position.array;
  const mp = meshMassProps(pos, null, 1);
  const V = mp.volume / 1e-6; // cm³
  const axis = part.printAxis === 'x' ? 0 : part.printAxis === 'z' ? 2 : 1;
  let aTB = 0, aSide = 0;
  for (let i = 0; i < pos.length; i += 9) {
    const a = [pos[i], pos[i + 1], pos[i + 2]], b = [pos[i + 3], pos[i + 4], pos[i + 5]], c = [pos[i + 6], pos[i + 7], pos[i + 8]];
    const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
    const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
    const ar = Math.hypot(...n) / 2; if (ar === 0) continue;
    if (Math.abs(n[axis]) / (2 * ar) > 0.7) aTB += ar; else aSide += ar;
  }
  const aTBcm = aTB / 1e-4, aSidecm = aSide / 1e-4;
  const shell = Math.min(V, aTBcm * part.topBottom * part.layerH / 10 + aSidecm * part.perimeters * part.lineW / 10);
  const core = Math.max(0, V - shell);
  const mat = MATERIALS[part.material];
  const solidFrac = (shell + core * part.infill / 100) / Math.max(V, 1e-9);
  const mass_g = mat.rho * (shell + core * part.infill / 100) * 0.97;
  return { volume_cm3: V, area_cm2: aTBcm + aSidecm, shell_cm3: shell, core_cm3: core, mass_g, solidFrac, mpUnit: mp };
}

// Build meshes, mass items and checks for all printed parts of a build. a = analysis (without printed parts
// is fine for geometry; checks use the full analysis passed later).
export function processPrinted(a, build) {
  const meshes = [], items = [], summaries = [];
  for (const part of build.printed || []) {
    if (!part.enabled) continue;
    const T = TEMPLATES[part.template]; if (!T) continue;
    if (part.template === 'stl' && !part._stlGeometry) continue;
    let geo;
    try { geo = T.geometry(part.params, a, part); } catch (e) { console.warn('template failed', e); continue; }
    const est = estimateMass(geo, part);
    const mat = MATERIALS[part.material];
    const transforms = T.place(a, part.params);
    const mesh3 = new THREE.MeshPhysicalMaterial({ color: mat.color, roughness: 0.55, metalness: 0.0, clearcoat: part.material.includes('cf') ? 0 : 0.2, sheen: 0.3, side: THREE.DoubleSide });
    const dens = est.mass_g / 1000 / (est.mpUnit.volume || 1e-12); // effective kg/m³
    transforms.forEach((M, k) => {
      const mesh = new THREE.Mesh(geo, mesh3); mesh.applyMatrix4(M); mesh.castShadow = mesh.receiveShadow = true;
      mesh.userData.info = { slot: 'printed', title: `${T.name}${transforms.length > 1 ? ` #${k + 1}` : ''}`, mass: +est.mass_g.toFixed(1), conf: 'L', notes: `${mat.name}, ${part.infill}% infill, ${part.perimeters} perimeters` };
      mesh.userData.printedUid = part.uid;
      const dir = new THREE.Vector3().setFromMatrixPosition(M); dir.y *= 1.5; mesh.userData.explodeDir = dir.lengthSq() > 1e-6 ? dir.normalize().multiplyScalar(0.15) : new THREE.Vector3(0, 0.15, 0);
      meshes.push(mesh);
      // mass item: CG & J transformed by the instance matrix
      const rot = new THREE.Matrix3().setFromMatrix4(M).elements; // column-major
      const R = [rot[0], rot[3], rot[6], rot[1], rot[4], rot[7], rot[2], rot[5], rot[8]];
      const cgL = new THREE.Vector3(...est.mpUnit.cg).applyMatrix4(M);
      const J = m3.mul(m3.mul(R, m3.scale(est.mpUnit.J, dens)), m3.T(R));
      items.push({ name: `${T.name}${transforms.length > 1 ? ` #${k + 1}` : ''}`, m: est.mass_g / 1000, pos: [cgL.x, cgL.y, cgL.z], J });
    });
    summaries.push({ part, T, est, count: transforms.length, geo });
  }
  return { meshes, items, summaries };
}

// Closed-form checks (L: standard formulas; see report). Returns array of check arrays per part.
export function printedChecks(a, build, summaries) {
  const amb = (build.env?.temp_C ?? 20) + 25; // sun-soaked enclosure / arm surface (L)
  const hoverHz = a.hover.rpm / 60, bladeHz = hoverHz * a.r.prop.blades;
  const out = [];
  for (const { part, T, est, count } of summaries) {
    const mat = MATERIALS[part.material], label = `${T.name}`;
    const checks = [];
    const add = (c) => checks.push({ cat: 'Printed parts', ...c, title: `${label}: ${c.title}` });
    const motorZone = part.template === 'propGuard' || (part.template === 'tubeClamp' && part.params.radiusFrac > 0.8);
    const tReq = amb + (motorZone ? 20 : 0);
    const margin = mat.hdt - tReq;
    add({ id: `hdt-${part.uid}`, level: margin >= 20 ? 'pass' : margin >= 10 ? 'warn' : 'fail', title: 'Heat deflection margin', value: `${margin.toFixed(0)} °C`, detail: `${mat.name} HDT ${mat.hdt} °C vs ${tReq.toFixed(0)} °C service (${build.env?.temp_C ?? 20} °C ambient + sun${motorZone ? ' + motor heat' : ''}).` });
    const SF = 3; const sXY = mat.uts, sZ = mat.uts * mat.zFactor;
    const carried = T.carries ? T.carries(a, build, part.params) : 0;
    const p = part.params;
    if (part.template === 'gpsMast') {
      const L = (p.height) * MM, D = p.tubeD * MM, d = (p.tubeD - 2 * p.wall) * MM;
      const I = Math.PI * (D ** 4 - Math.max(d, 0) ** 4) / 64, E = mat.E * 1e9 * mat.zFactor; // printed upright: bending across layers
      const mTip = carried / 1000 + 0.01, F = mTip * G * 5;
      const sigma = F * L * (D / 2) / I / 1e6, defl = F * L ** 3 / (3 * E * I) * 1000;
      add({ id: `mast-s-${part.uid}`, level: sigma * SF <= sZ ? 'pass' : sigma * 2 <= sZ ? 'warn' : 'fail', title: 'Bending at 5 g lateral', value: `${sigma.toFixed(1)} MPa`, detail: `Allowable across layers ${sZ.toFixed(1)} MPa / SF ${SF}. Tip deflection ${defl.toFixed(2)} mm.` });
      const mBeam = est.mass_g / 1000;
      const fn = Math.sqrt(3 * E * I / L ** 3 / (mTip + 0.24 * mBeam)) / (2 * Math.PI);
      const near = (f) => Math.abs(fn - f) / f < 0.25;
      add({ id: `mast-f-${part.uid}`, level: near(hoverHz) || near(bladeHz) ? 'fail' : fn < hoverHz ? 'warn' : 'pass', title: 'First bending mode', value: `${fn.toFixed(0)} Hz`, detail: `Rotor ${hoverHz.toFixed(0)} Hz, blade-pass ${bladeHz.toFixed(0)} Hz at hover. Keep ≥ 25% away; GPS vibration degrades the compass and GNSS.` });
    }
    if (part.template === 'tubeClamp') {
      const D = a.r.frame.armTube; const Fb = 500; // M3 preload limited for plastic (L)
      const hoop = Fb / (2 * p.wall * p.width);
      add({ id: `clamp-h-${part.uid}`, level: hoop * SF <= sXY ? 'pass' : hoop * 2 <= sXY ? 'warn' : 'fail', title: 'Ring stress at bolt preload', value: `${hoop.toFixed(1)} MPa`, detail: `M3 preload ≈ ${Fb} N into 2×${p.wall}×${p.width} mm section; ring printed flat (XY). Allowable ${sXY} MPa / SF ${SF}.` });
      const slipCap = 0.3 * Fb * 2, load = carried / 1000 * G * 8;
      add({ id: `clamp-s-${part.uid}`, level: slipCap >= 2 * load ? 'pass' : slipCap >= load ? 'warn' : 'fail', title: 'Slip under 8 g', value: `${load.toFixed(1)} / ${slipCap.toFixed(0)} N`, detail: `Friction μ=0.3 on Ø${D} mm tube (carbon on plastic, L).` });
      if (p.clearance < 0.1) add({ id: `clamp-c-${part.uid}`, level: 'warn', title: 'Bore clearance', value: `${p.clearance} mm`, detail: 'FDM holes print undersize; use 0.1–0.3 mm.' });
    }
    if (['payloadPlate', 'batteryTray', 'cameraBox'].includes(part.template)) {
      const t = (part.template === 'batteryTray' ? p.t : part.template === 'cameraBox' ? p.wall : p.t) * MM;
      const w = (part.template === 'payloadPlate' ? p.w : part.template === 'cameraBox' ? p.d : a.r.batteryBox[0] / MM + 2 * (p.margin + p.wall)) * MM;
      const span = (T.span ? T.span(p, a) : 100) * MM;
      const F = carried / 1000 * G * 3;
      const sigma = 3 * F * span / (2 * w * t * t) / 1e6;
      const E = mat.E * 1e9, I = w * t ** 3 / 12, defl = F * span ** 3 / (48 * E * I) * 1000;
      add({ id: `plate-${part.uid}`, level: sigma * 2 <= sXY ? 'pass' : sigma <= sXY ? 'warn' : 'fail', title: 'Floor bending at 3 g', value: `${sigma.toFixed(1)} MPa`, detail: `${carried.toFixed(0)} g carried over ${(span * 1000).toFixed(0)} mm span; allowable ${sXY} MPa (XY) / SF 2. Deflection ${defl.toFixed(2)} mm.` });
    }
    if (part.template === 'landingFoot') {
      const area = Math.PI * ((p.footD / 2) ** 2 - (p.tubeD / 2) ** 2);
      const s = carried / 1000 * G * 4 / area;
      add({ id: `foot-${part.uid}`, level: s * SF <= sZ ? 'pass' : s * 2 <= sZ ? 'warn' : 'fail', title: 'Hard landing (4 g)', value: `${s.toFixed(2)} MPa`, detail: `${(carried / 1000).toFixed(1)} kg per foot. Allowable across layers ${sZ.toFixed(1)} MPa / SF ${SF}.` });
    }
    if (part.template === 'propGuard') {
      const R = a.r.prop.d * 25.4 / 2 + p.gap + p.t;
      const rots = a.rotors.filter((q) => !q.lower); let minSep = Infinity;
      for (let i = 0; i < rots.length; i++) for (let j = i + 1; j < rots.length; j++) minSep = Math.min(minSep, Math.hypot(rots[i].x - rots[j].x, rots[i].z - rots[j].z) * 1000);
      add({ id: `guard-o-${part.uid}`, level: 2 * R <= minSep ? 'pass' : 'fail', title: 'Guard overlap', value: `${(2 * R).toFixed(0)} / ${minSep.toFixed(0)} mm`, detail: 'Adjacent guard rings must not intersect.' });
      add({ id: `guard-m-${part.uid}`, level: 'info', title: 'Mass penalty', value: `${(est.mass_g * count).toFixed(0)} g`, detail: 'Guards add mass at the arm tips (inertia) and slightly reduce thrust; not modelled aerodynamically.' });
    }
    if (part.material === 'pla') add({ id: `pla-${part.uid}`, level: 'warn', title: 'Material choice', value: 'PLA', detail: 'PLA creeps in sun and under bolt preload; use PETG/ASA or better for flight parts.' });
    out.push(checks);
  }
  return out;
}

// ---------- export
export function geometryToMM(geo) { const g = geo.clone(); g.scale(1000, 1000, 1000); return g; }

const crcTable = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(bytes) { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = crcTable[(c ^ bytes[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

// Minimal ZIP (stored, no compression) writer.
function zipStore(files) {
  const enc = new TextEncoder(), chunks = [], central = []; let offset = 0;
  for (const f of files) {
    const name = enc.encode(f.name), data = typeof f.data === 'string' ? enc.encode(f.data) : f.data, crc = crc32(data);
    const h = new DataView(new ArrayBuffer(30));
    h.setUint32(0, 0x04034b50, true); h.setUint16(4, 20, true); h.setUint16(8, 0, true); h.setUint32(14, crc, true);
    h.setUint32(18, data.length, true); h.setUint32(22, data.length, true); h.setUint16(26, name.length, true);
    chunks.push(new Uint8Array(h.buffer), name, data);
    const c = new DataView(new ArrayBuffer(46));
    c.setUint32(0, 0x02014b50, true); c.setUint16(4, 20, true); c.setUint16(6, 20, true); c.setUint32(16, crc, true);
    c.setUint32(20, data.length, true); c.setUint32(24, data.length, true); c.setUint16(28, name.length, true); c.setUint32(42, offset, true);
    central.push(new Uint8Array(c.buffer), name);
    offset += 30 + name.length + data.length;
  }
  const cSize = central.reduce((s, x) => s + x.length, 0);
  const e = new DataView(new ArrayBuffer(22));
  e.setUint32(0, 0x06054b50, true); e.setUint16(8, files.length, true); e.setUint16(10, files.length, true); e.setUint32(12, cSize, true); e.setUint32(16, offset, true);
  return new Blob([...chunks, ...central, new Uint8Array(e.buffer)], { type: 'model/3mf' });
}

// 3MF with one object per printed part (millimetres), material names & colours, laid out on a grid.
export function export3MF(summaries) {
  const mats = [...new Set(summaries.map((s) => s.part.material))];
  let objects = '', items = '', id = 2, x = 0;
  for (const s of summaries) {
    const g = geometryToMM(s.geo.index ? s.geo.toNonIndexed() : s.geo);
    g.computeBoundingBox(); const bb = g.boundingBox;
    const p = g.attributes.position.array; let verts = '', tris = '';
    for (let i = 0; i < p.length; i += 3) verts += `<vertex x="${(p[i] - bb.min.x).toFixed(4)}" y="${(-(p[i + 2]) + bb.max.z).toFixed(4)}" z="${(p[i + 1] - bb.min.y).toFixed(4)}"/>`;
    for (let i = 0; i < p.length / 3; i += 3) tris += `<triangle v1="${i}" v2="${i + 1}" v3="${i + 2}"/>`;
    objects += `<object id="${id}" type="model" pid="1" pindex="${mats.indexOf(s.part.material)}" name="${TEMPLATES[s.part.template].name.replace(/[<&"]/g, '')} ×${s.count}"><mesh><vertices>${verts}</vertices><triangles>${tris}</triangles></mesh></object>`;
    items += `<item objectid="${id}" transform="1 0 0 0 1 0 0 0 1 ${x.toFixed(2)} 0 0"/>`;
    x += bb.max.x - bb.min.x + 10; id++;
  }
  const base = mats.map((m) => `<base name="${MATERIALS[m].name}" displaycolor="#${MATERIALS[m].color.toString(16).padStart(6, '0').toUpperCase()}"/>`).join('');
  const model = `<?xml version="1.0" encoding="UTF-8"?><model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02"><metadata name="Application">Lab Drone Builder</metadata><resources><basematerials id="1">${base}</basematerials>${objects}</resources><build>${items}</build></model>`;
  return zipStore([
    { name: '[Content_Types].xml', data: '<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/></Types>' },
    { name: '_rels/.rels', data: '<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/></Relationships>' },
    { name: '3D/3dmodel.model', data: model },
  ]);
}
