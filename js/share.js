// Share links: the build travels in the URL fragment (#b=…), which browsers never send to the server.
// Encoding: JSON → deflate-raw (CompressionStream when available) → base64url. Decoding is defensive:
// a shared link is untrusted input, so only known keys, catalogue IDs and clamped numbers survive.
import { defaultBuild, FRAMES, MOTORS, PROPS, ADAPTERS, ESCS, PDBS, AVIONICS, MATERIALS, CHEMISTRY, LAYOUTS } from './data/components.js';
import { TEMPLATES, newPart } from './geometry/printed.js';

const VERSION = 1;
const b64u = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
async function pipe(bytes, Stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new Stream('deflate-raw'))).arrayBuffer()); }

export async function encodeBuild(build) {
  const clean = { v: VERSION, ...structuredClone({ ...build, printed: (build.printed || []).map(({ _stlGeometry, stlPositions, ...p }) => p) }) };
  const raw = new TextEncoder().encode(JSON.stringify(clean));
  if (typeof CompressionStream === 'function') return `z${b64u(await pipe(raw, CompressionStream))}`;
  return `j${b64u(raw)}`;
}

export async function decodeBuild(str) {
  if (!str || str.length > 20000) throw new Error('Link too long or empty');
  const kind = str[0], body = unb64u(str.slice(1));
  let bytes = body;
  if (kind === 'z') { if (typeof DecompressionStream !== 'function') throw new Error('This browser cannot open compressed links'); bytes = await pipe(body, DecompressionStream); }
  else if (kind !== 'j') throw new Error('Unknown link format');
  if (bytes.length > 200000) throw new Error('Link data too large');
  return sanitizeBuild(JSON.parse(new TextDecoder().decode(bytes)));
}

// Keep only what the base build defines, with the same types; IDs must exist in the catalogues.
// keepSTL: also keep imported mesh data (stlPositions) from build files; share links never carry it.
export function sanitizeBuild(input, { keepSTL = false } = {}) {
  const base = defaultBuild('quad');
  const ids = { frameId: FRAMES, motorId: MOTORS, propId: PROPS, adapterId: ADAPTERS, escId: ESCS, pdb: PDBS };
  const num = (v, d, lo = -1e6, hi = 1e6) => (typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : d);
  const str = (v, d) => (typeof v === 'string' ? v.replace(/[\u0000-\u001f<>]/g, '').slice(0, 80) : d);
  function merge(b, x, depth = 0) {
    if (depth > 4) return b;
    if (Array.isArray(b)) return Array.isArray(x) ? x.slice(0, 3).map((v, i) => (typeof b[0] === 'number' ? num(v, b[i] ?? 0) : v)).filter((v) => typeof v === typeof b[0]) : b;
    if (b && typeof b === 'object') {
      const out = {};
      for (const k of Object.keys(b)) out[k] = x && typeof x === 'object' && Object.hasOwn(x, k) ? merge(b[k], x[k], depth + 1) : b[k];
      return out;
    }
    if (typeof b === 'number') return num(x, b);
    if (typeof b === 'string') return str(x, b);
    if (typeof b === 'boolean') return typeof x === 'boolean' ? x : b;
    return b;
  }
  const out = merge(base, input || {});
  // fields that the base may leave null/undefined but builds use
  for (const k of ['name', 'hexPattern', 'chem', 'layout']) if (typeof input?.[k] === 'string') out[k] = str(input[k], out[k]);
  for (const [k, cat] of Object.entries(ids)) if (!Object.hasOwn(cat, out[k])) out[k] = base[k];
  // values the forms could never produce would break the analysis or freeze the page
  const one = (o, k, list, d) => { if (!list.includes(o[k])) o[k] = d; };
  const clampAll = (o, d, lim) => { for (const [k, [lo, hi, whole]] of Object.entries(lim)) { o[k] = num(o[k], d[k], lo, hi); if (whole) o[k] = Math.round(o[k]); } };
  one(out, 'hexPattern', ['PNPNPN', 'PPNNPN'], base.hexPattern); one(out, 'bladeScrew', ['M3', 'M4', 'lock'], base.bladeScrew);
  one(out.battery, 'chem', Object.keys(CHEMISTRY), base.battery.chem); one(out.customFrame, 'layout', Object.keys(LAYOUTS), base.customFrame.layout);
  clampAll(out.battery, base.battery, { cells: [1, 14, 1], capacity: [100, 100000], packs: [1, 8, 1], cRating: [1, 200] });
  clampAll(out.customFrame, base.customFrame, { wheelbase: [100, 4000], hubDia: [20, 1500], armTube: [4, 100], armWall: [0.2, 20], mass_g: [10, 50000], mtow_g: [50, 200000], gearHeight: [10, 2000], gearSpread: [20, 3000] });
  clampAll(out, base, { coaxLowerFactor: [0.4, 1], usableFrac: [0.1, 1], wiringFrac: [0, 0.5] });
  clampAll(out.env, base.env, { alt_m: [-500, 9000], temp_C: [-60, 70], wind_ms: [0, 40], gust_ms: [0, 20] });
  clampAll(out.payload, base.payload, { mass_g: [0, 100000] });
  // optional fields the base build leaves unset
  const ov = input?.battery?.mass_g_override;
  if (typeof ov === 'number' && Number.isFinite(ov) && ov > 0) out.battery.mass_g_override = num(ov, null, 1, 200000);
  if (typeof input?.env?.windDir === 'number') out.env.windDir = num(input.env.windDir, 270, 0, 359);
  out.avionics = {};
  for (const k of Object.keys(AVIONICS)) out.avionics[k] = input?.avionics?.[k] ? 1 : 0;
  out.printed = Array.isArray(input?.printed) ? input.printed.slice(0, 24).filter((p) => p && typeof p === 'object').map((p) => {
    const q = {};
    for (const [k, v] of Object.entries(p)) {
      if (k === 'stlPositions') continue; // handled below, only for build files
      if (typeof v === 'number' && Number.isFinite(v)) q[k] = num(v, 0);
      else if (typeof v === 'string') q[k] = str(v, '');
      else if (typeof v === 'boolean') q[k] = v;
      else if (v && typeof v === 'object' && !Array.isArray(v)) q[k] = Object.fromEntries(Object.entries(v).filter(([, w]) => typeof w === 'number' && Number.isFinite(w)).slice(0, 30).map(([kk, w]) => [kk.slice(0, 30), num(w, 0)]));
      else if (Array.isArray(v)) q[k] = v.slice(0, 3).map((w) => num(w, 0));
    }
    if (q.material && !Object.hasOwn(MATERIALS, q.material)) q.material = 'petg';
    // unknown templates are dropped; missing or out-of-range parameters fall back to the template's own limits
    if (!Object.hasOwn(TEMPLATES, q.template)) return null;
    const T = TEMPLATES[q.template], d = newPart(q.template);
    const params = {};
    for (const [k, spec] of Object.entries(T.params)) { const v = q.params?.[k]; params[k] = typeof v === 'number' ? Math.min(spec.max ?? 1e6, Math.max(spec.min ?? -1e6, v)) : spec.v; }
    Object.assign(q, { ...d, ...q, params });
    if (keepSTL && Array.isArray(p.stlPositions) && p.stlPositions.length % 9 === 0 && p.stlPositions.length <= 4.5e6 && p.stlPositions.every((x) => typeof x === 'number' && Number.isFinite(x))) q.stlPositions = p.stlPositions;
    return q;
  }).filter(Boolean) : [];
  return out;
}

export async function shareURL(build) {
  const code = await encodeBuild(build);
  const u = new URL(location.href); u.hash = `b=${code}`;
  return u.toString();
}
