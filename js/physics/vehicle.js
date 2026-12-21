// Vehicle assembly: resolves a build into positioned components (shared by the 3D view and the physics).
// All positions in metres; x right, y up, z aft (nose = -z). Origin = hub centre on the arm centreline.
import { FRAMES, LAYOUTS, MOTORS, ESCS, PROPS, ADAPTERS, PDBS, avionicsFor, HEX_PPNNPN } from '../data/components.js';
import { Pack } from './battery.js';
import { shapes } from './massprops.js';
import { m3 } from './math.js';

const MM = 0.001;

export function resolveFrame(build) {
  return build.frameId === 'custom' ? { ...FRAMES.custom, ...build.customFrame, id: 'custom' } : FRAMES[build.frameId];
}

export function resolve(build) {
  const frame = resolveFrame(build);
  const layoutKey = frame.layout;
  const layout = LAYOUTS[layoutKey];
  const motor = MOTORS[build.motorId], esc = ESCS[build.escId], prop = PROPS[build.propId];
  const adapter = ADAPTERS[build.adapterId], pdb = PDBS[build.pdb];
  const pack = new Pack({ ...build.battery, capacity: build.battery.capacity, mass_g: build.battery.mass_g_override || null });
  // Two frame plates enclose one electronics bay. Heights are illustrative.
  // The ADS-B stack also needs space for the separate power module.
  const kore = build.pdb === 'kore';
  const base = -0.020, plate = frame.plateThk * MM, floor = base + plate;
  const deck = floor + (kore ? 0.046 : 0.056) + plate;
  const tray = build.printed?.find(p=>p.enabled && p.template==='batteryTray');
  const mast = build.printed?.find(p=>p.enabled && p.template==='gpsMast');
  const mastZ = Math.min(0.195, frame.hubDia * MM * 0.445);
  const mounts = { base, deck, packBase: deck + (tray?.params.t ?? 3)*MM, pdb: [0,floor+0.006,0],
    avionics: { gpsmast:[0,deck+0.080,mastZ], here4:[0,deck+0.168,mastZ],
      cube:[0,floor+(kore ? 0.024 : 0.034),0], rail:[0,-0.050,0],
      rx:[-0.048,floor+0.028,-0.040], sik:[0.064,floor+0.025,-0.018], cubeid:[0.044,floor+0.021,0.031],
      ruko:[-0.052,floor+0.026,0.04], ubec:[0,floor+(kore ? 0.012 : 0.029),kore ? 0.073 : 0.048] } };
  if(mast && !build.avionics?.gpsmast)
    mounts.avionics.here4=[0,deck+mast.params.height*MM+.008,mast.params.offsetZ*MM];
  return { frame, layoutKey, layout, motor, esc, prop, adapter, pdb, pack, mounts };
}

// Rotor list with geometry. spin 'CW' gives +y reaction torque on the body (CCW-positive about +y).
export function rotorLayout(build, r) {
  const { frame, layout, motor } = r;
  const R = frame.wheelbase / 2 * MM;
  const armR = frame.armTube / 2 * MM;
  const seat = 8 * MM, gap = 12 * MM, h = motor.height * MM;
  let spins = layout.motors.map((m) => m.spin);
  if (r.layoutKey === 'hexx' && build.hexPattern === 'PPNNPN') {
    // assign PPNNPN by angular order starting at the nose, clockwise
    const order = layout.motors.map((m, i) => ({ i, a: ((m.angle % 360) + 360) % 360 })).sort((a, b) => a.a - b.a);
    order.forEach((o, k) => { spins[o.i] = HEX_PPNNPN[(k + 5) % 6]; });
  }
  return layout.motors.map((m, i) => {
    const a = m.angle * Math.PI / 180;
    const x = Math.sin(a) * R, z = -Math.cos(a) * R;
    const lower = (m.level || 0) === 1;
    const sgn = lower ? -1 : 1;
    const motorY = sgn * (armR + seat + h / 2);
    const discY = sgn * (armR + seat + h + gap);
    // Place controllers between arm roots, splitting coaxial pairs either side.
    const angleESC = a + (lower ? -1 : 1) * Math.PI / layout.motors.length;
    const radiusESC = Math.max(0.074, frame.hubDia * MM * 0.39);
    const escPos = [Math.sin(angleESC)*radiusESC, r.mounts.base + frame.plateThk*MM + 0.006, -Math.cos(angleESC)*radiusESC];
    return { escPos, angleESC, n: m.n, idx: i, angleDeg: m.angle, angle: a, spin: spins[i], lower, x, z, motorY, discY, armR };
  });
}

// Build the list of mass items (kg, m). printedItems come from the printed-parts module.
export function massItems(build, r, rotors, printedItems = []) {
  const { frame, motor, esc, prop, adapter, pdb, pack } = r;
  const items = [];
  const fm = frame.mass_g / 1000;
  const R = frame.wheelbase / 2 * MM, hubR = frame.hubDia / 2 * MM;
  const add = (name, group, m, pos, J) => items.push({ name, group, m, pos, J: J || m3.zero() });

  // Frame split: hub plates 35 %, arms 40 %, landing gear 25 % (L: refine with weighed parts)
  const {base,deck} = r.mounts;
  add('Frame hub plates', 'frame', fm * 0.35, [0, (base+deck)/2, 0], shapes.box(fm * 0.35, frame.hubDia * MM, deck-base, frame.hubDia * MM));
  const armAngles = [...new Set(rotors.map((q) => q.angleDeg))];
  const armLen = R - hubR * 0.85;
  const mArm = fm * 0.40 / armAngles.length;
  for (const deg of armAngles) {
    const a = deg * Math.PI / 180, u = [Math.sin(a), 0, -Math.cos(a)];
    const mid = hubR * 0.85 + armLen / 2;
    add(`Arm ${deg}°`, 'frame', mArm, [u[0] * mid, 0, u[2] * mid], shapes.tube(mArm, frame.armTube / 2 * MM, (frame.armTube / 2 - frame.armWall) * MM, armLen, u));
  }
  const mGear = fm * 0.25 / 2, gy = -frame.gearHeight * MM * 0.85, gx = frame.gearSpread / 2 * MM;
  for (const s of [-1, 1]) add(`Landing skid ${s < 0 ? 'L' : 'R'}`, 'frame', mGear, [s * gx, gy, 0], shapes.box(mGear, 0.03, frame.gearHeight * MM * 0.4, frame.hubDia * MM * 1.4));

  const mMotor = motor.mass_g / 1000, mEsc = esc.mass_g / 1000;
  const mHub = (adapter?.mass_g ?? 15) / 1000, mb = prop.bladeMass_g / 1000;
  const propR = prop.d * 0.0254 / 2;
  for (const q of rotors) {
    add(`Motor ${q.n}`, 'propulsion', mMotor, [q.x, q.motorY, q.z], shapes.cyl(mMotor, motor.dia / 2 * MM, motor.height * MM));
    add(`Prop ${q.n} + adapter`, 'propulsion', mb * prop.blades + mHub, [q.x, q.discY, q.z], shapes.rotor(mb, prop.blades, propR, mHub));
    add(`ESC ${q.n}`, 'propulsion', mEsc, q.escPos, shapes.box(mEsc, 0.03, 0.015, 0.07));
  }

  // Battery on the top deck; box sized from mass (≈2.1 g/cm³ pack density, L)
  const mBat = pack.mass_g / 1000, vol = mBat / 2100;
  const bw = Math.cbrt(vol / (1.7 * 0.55)), bl = 1.7 * bw, bh = 0.55 * bw;
  r.batteryBox = [bw, bh, bl];
  const batY = r.mounts.packBase + bh / 2;
  r.mounts.battery = [0,batY,0];
  add(`Battery ${pack.S}S ${Math.round(pack.capAh * 1000)} mAh`, 'battery', mBat, r.mounts.battery, shapes.box(mBat, bw, bh, bl));

  if (pdb) add(pdb.name, 'avionics', pdb.mass_g / 1000, r.mounts.pdb, shapes.box(pdb.mass_g / 1000, ...pdb.size.map(mm=>mm*MM)));
  for (const [id, on] of Object.entries(build.avionics || {})) {
    if (!on) continue;
    const a = avionicsFor(build,id); if (!a) continue;
    const m = a.mass_g / 1000 * on;
    const pos = r.mounts.avionics[id] ??= [a.pos[0] * MM, deck + a.pos[1] * MM, a.pos[2] * MM];
    add(a.name, 'avionics', m, pos, shapes.box(m, a.size[0] * MM, a.size[1] * MM, a.size[2] * MM));
  }
  if (build.payload?.mass_g > 0) {
    const p = build.payload, m = p.mass_g / 1000;
    add('Payload', 'payload', m, p.offset.map((v) => v * MM), shapes.box(m, p.size[0] * MM, p.size[1] * MM, p.size[2] * MM));
  }
  for (const pi of printedItems) items.push({ ...pi, group: 'printed' });

  const sub = items.reduce((s, it) => s + it.m, 0);
  const mw = sub * (build.wiringFrac ?? 0.06);
  if (mw > 0) add('Wiring, connectors, fasteners (est.)', 'misc', mw, [0, -0.01, 0], shapes.box(mw, frame.hubDia * MM * 0.6, 0.03, frame.hubDia * MM * 0.6));
  return items;
}
