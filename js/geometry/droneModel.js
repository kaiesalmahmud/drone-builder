// Procedural, data-driven 3D model of a build. Dimensions come from the component database, so the
// model is a geometric twin of what the physics sees (same positions as vehicle.js).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mats, labelTexture } from './materials.js';
import { avionicsFor, AVIONICS } from '../data/components.js';

const MM = 0.001;

function tag(obj, info) { obj.traverse((o) => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; o.userData.info = info; } }); return obj; }

// Twisted blade: chord & twist from pitch (β = atan(P / 2πr)), slight sweep, thin airfoil-like section.
function bladeGeometry(R, pitch, chordMax) {
  const span = 24, sec = 10;
  const pos = [], idx = [];
  const rHub = R * 0.12;
  for (let i = 0; i <= span; i++) {
    const t = i / span, r = rHub + (R - rHub) * t;
    const chord = chordMax * (t < 0.25 ? 0.6 + 1.6 * t : 1.0 - 0.75 * Math.pow((t - 0.25) / 0.75, 1.6));
    const beta = Math.atan(pitch / (2 * Math.PI * Math.max(r, R * 0.2)));
    const thick = chord * (0.12 - 0.07 * t);
    const sweep = -chord * 0.15 * t * t;
    for (let j = 0; j <= sec; j++) {
      const s = j / sec, ang = s * Math.PI * 2;
      // ellipse-ish section with camber; x = chordwise, y = thickness
      const cx = (Math.cos(ang) * 0.5) * chord;
      const cy = Math.sin(ang) * thick * 0.5 + thick * 0.25 * (1 - (2 * cx / chord) ** 2);
      const x = cx * Math.cos(beta) - cy * Math.sin(beta) + sweep;
      const y = cx * Math.sin(beta) + cy * Math.cos(beta);
      pos.push(x, y, -r);
    }
  }
  for (let i = 0; i < span; i++) for (let j = 0; j < sec; j++) {
    const a = i * (sec + 1) + j, b = a + sec + 1;
    idx.push(a, b, a + 1, b, b + 1, a + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
  return g;
}

export function propMesh(prop, spin, adapterInfo) {
  const M = mats();
  const R = prop.d * 0.0254 / 2, P = prop.p * 0.0254;
  const g = new THREE.Group();
  const blade = bladeGeometry(R, P, R * 0.17);
  for (let b = 0; b < prop.blades; b++) {
    const m = new THREE.Mesh(blade, M.propBlade);
    m.rotation.y = (b / prop.blades) * Math.PI * 2;
    if (spin === 'CW') m.scale.x = -1; // mirror for the opposite hand
    g.add(m);
    const tip = new THREE.Mesh(new THREE.BoxGeometry(R * 0.06, 0.0025, R * 0.02), M.propTip);
    tip.position.set(0, 0.002, -R * 0.93); const holder = new THREE.Group(); holder.rotation.y = m.rotation.y; holder.add(tip); g.add(holder);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(R * 0.1, R * 0.12, 0.018, 32), M.aluDark);
  g.add(hub);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(R * 0.06, 24, 12, 0, Math.PI * 2, 0, Math.PI / 2), spin === 'CW' ? M.aluBlue : M.aluRed);
  cap.position.y = 0.009; g.add(cap);
  // motion disc (shown when spinning fast)
  const disc = new THREE.Mesh(new THREE.CircleGeometry(R, 64), new THREE.MeshBasicMaterial({ color: 0x8899aa, transparent: true, opacity: 0.0, depthWrite: false, side: THREE.DoubleSide }));
  disc.rotation.x = -Math.PI / 2; disc.userData.isDisc = true; g.add(disc);
  return tag(g, adapterInfo);
}

function motorMesh(motor, info) {
  const M = mats();
  const r = motor.dia / 2 * MM, h = motor.height * MM;
  const g = new THREE.Group();
  const prof = [
    [0, -h / 2], [r * 0.82, -h / 2], [r * 0.86, -h / 2 + h * 0.06], [r * 0.86, -h / 2 + h * 0.18],
    [r, -h / 2 + h * 0.22], [r, h / 2 - h * 0.1], [r * 0.93, h / 2], [r * 0.25, h / 2], [r * 0.2, h / 2 + h * 0.08], [0, h / 2 + h * 0.08],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const bell = new THREE.Mesh(new THREE.LatheGeometry(prof, 48), M.aluDark);
  g.add(bell);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(r * 0.98, h * 0.035, 8, 48), M.gold);
  ring.rotation.x = Math.PI / 2; ring.position.y = h * 0.12; g.add(ring);
  // cooling slots
  for (let i = 0; i < 12; i++) {
    const s = new THREE.Mesh(new THREE.BoxGeometry(r * 0.08, h * 0.25, r * 0.25), M.blackPlastic);
    const a = (i / 12) * Math.PI * 2; s.position.set(Math.cos(a) * r * 0.55, h / 2 + 0.0005, Math.sin(a) * r * 0.55); s.rotation.y = -a; s.scale.y = 0.05; g.add(s);
  }
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.08, r * 0.08, h * 0.35, 16), M.steel);
  shaft.position.y = h / 2 + h * 0.15; g.add(shaft);
  return tag(g, info);
}

function escMesh(info) {
  const M = mats(); const g = new THREE.Group();
  const body = new THREE.Mesh(new RoundedBoxGeometry(0.03, 0.012, 0.07, 2, 0.002), M.shrink); g.add(body);
  for (let i = 0; i < 6; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.0015, 0.006, 0.05), M.aluDark); f.position.set(-0.0125 + i * 0.005, 0.009, 0); g.add(f); }
  return tag(g, info);
}

function boxPart(size, mat, info, rounded = 0.003) {
  const [w, h, d] = size.map((v) => v * MM);
  return tag(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, Math.min(rounded, w / 3, h / 3, d / 3)), mat), info);
}

function avionicsMesh(a, info, kore) {
  const M = mats(), id = a.id;
  const g = new THREE.Group();
  const [w, h, d] = a.size.map((v) => v * MM);
  switch (id) {
    case 'cube': {
      if (a.flat) {
        g.add(new THREE.Mesh(new RoundedBoxGeometry(w,h,d,3,.003),M.blackPlastic));
        const arrow = new THREE.Mesh(new THREE.ConeGeometry(.006,.014,3),M.propTip);
        arrow.rotation.x = -Math.PI/2; arrow.position.set(0,h/2,-d*.25); arrow.scale.y=.6; g.add(arrow);
        break;
      }
      if (kore) {
        g.add(new THREE.Mesh(new RoundedBoxGeometry(w,h,d,3,.004),M.orange));
        break;
      }
      const carrier = new THREE.Mesh(new RoundedBoxGeometry(w, 0.017, d, 2, 0.003), M.blackPlastic); carrier.position.y = -h / 2 + 0.0085; g.add(carrier);
      const cube = new THREE.Mesh(new RoundedBoxGeometry(0.03825, 0.0223, 0.03825, 3, 0.004), M.orange); cube.position.y = -h / 2 + 0.017 + 0.011; g.add(cube);
      for (let i = 0; i < 7; i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.006, 0.008), M.greyPlastic); c.position.set(-w / 2 + 0.006 + i * 0.0115, -h / 2 + 0.02, d / 2 - 0.004); g.add(c); }
      break;
    }
    case 'here4': {
      const puck = new THREE.Mesh(new THREE.CylinderGeometry(w / 2, w / 2 * 0.96, h, 48), M.blackPlastic); g.add(puck);
      const dome = new THREE.Mesh(new THREE.SphereGeometry(w / 2 * 0.95, 48, 12, 0, Math.PI * 2, 0, 0.35), M.greyPlastic); dome.position.y = h / 2 - w / 2 * 0.95 * Math.cos(0.35); g.add(dome);
      const led = new THREE.Mesh(new THREE.TorusGeometry(w / 2 * 0.99, 0.0012, 6, 64), M.led); led.rotation.x = Math.PI / 2; led.position.y = -h * 0.2; g.add(led);
      const arrow = new THREE.Mesh(new THREE.ConeGeometry(0.006, 0.012, 3), M.greyPlastic); arrow.rotation.x = -Math.PI / 2; arrow.position.set(0, h / 2 + 0.001, -w * 0.3); g.add(arrow);
      break;
    }
    case 'gpsmast': {
      const tube = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, h, 16), M.carbonTube); g.add(tube);
      const hinge = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.025, 0.02), M.aluDark); hinge.position.y = -h * 0.35; g.add(hinge);
      const base = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, 0.008, 24), M.aluDark); base.position.y = -h / 2; g.add(base);
      break;
    }
    case 'sik': {
      g.add(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.002), M.blackPlastic));
      const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.005, 0.1, 12), M.blackPlastic); ant.position.set(0, 0.05, d / 2); ant.rotation.x = 0.4; g.add(ant);
      break;
    }
    case 'rx': {
      g.add(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.002), M.blackPlastic));
      for (const s of [-1, 1]) { const ant = new THREE.Mesh(new THREE.CylinderGeometry(0.0008, 0.0008, 0.12, 6), M.blackPlastic); ant.position.set(s * w * 0.3, 0, -d / 2 - 0.05); ant.rotation.x = Math.PI / 2 + s * 0.3; ant.rotation.z = s * 0.5; g.add(ant); }
      break;
    }
    case 'cubeid': g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M.pcbBlue)); break;
    case 'ruko': g.add(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.003), new THREE.MeshStandardMaterial({ color: 0xe8e8e8, roughness: 0.5 }))); break;
    case 'ubec': {
      g.add(new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 2, 0.003), M.aluDark));
      for (let i = 0; i < 8; i++) { const f = new THREE.Mesh(new THREE.BoxGeometry(0.0015, 0.004, d * 0.9), M.aluDark); f.position.set(-w / 2 + 0.005 + i * (w - 0.01) / 7, h / 2 + 0.002, 0); g.add(f); }
      break;
    }
    case 'rail': {
      for (const s of [-1, 1]) { const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, d * 1.6, 16), M.carbonTube); rod.rotation.x = Math.PI / 2; rod.position.set(s * w * 0.35, 0, 0); g.add(rod); }
      for (const s of [-1, 1]) { const clamp = new THREE.Mesh(new THREE.BoxGeometry(w * 0.85, 0.006, 0.02), M.aluDark); clamp.position.set(0, 0.004, s * d * 0.4); g.add(clamp); }
      break;
    }
    default: g.add(new THREE.Mesh(new THREE.BoxGeometry(w, h, d), M.greyPlastic));
  }
  return tag(g, info);
}

function hubPlate(frame, sides, info) {
  const M = mats();
  const R = frame.hubDia / 2 * MM, sh = new THREE.Shape();
  for (let i = 0; i <= sides; i++) {
    const a = (i / sides) * Math.PI * 2 + Math.PI / sides;
    const x = Math.cos(a) * R, y = Math.sin(a) * R;
    if (i === 0) sh.moveTo(x, y); else sh.lineTo(x, y);
  }
  // lightening holes
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2 + Math.PI / sides, h = new THREE.Path();
    const lid = info.slot === 'battery';
    h.absellipse(Math.cos(a) * R * 0.58, Math.sin(a) * R * 0.58, R * (lid ? .255 : .13), R * (lid ? .065 : .08), 0, Math.PI * 2, false, a);
    sh.holes.push(h);
  }
  const ctr = new THREE.Path(); ctr.absarc(0, 0, R * 0.12, 0, Math.PI * 2, true); sh.holes.push(ctr);
  const geo = new THREE.ExtrudeGeometry(sh, { depth: frame.plateThk * MM, bevelEnabled: true, bevelThickness: 0.0004, bevelSize: 0.0006, bevelSegments: 2, curveSegments: 24 });
  geo.rotateX(-Math.PI / 2);
  const mesh = new THREE.Mesh(geo, M.carbon);
  const uv = geo.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 6, uv.getY(i) * 6);
  return tag(mesh, info);
}

// Build the full drone group. analysis = analyze() result. Returns { group, rotors[], markers }.
export function buildDroneModel(a, printedMeshes = []) {
  const M = mats();
  const { r, rotors, build } = a;
  const { frame, motor, prop, esc, adapter, pack } = r;
  const root = new THREE.Group(); root.name = 'drone';
  const explodeParts = [];
  const addPart = (obj, dir) => { root.add(obj); obj.userData.base = obj.position.clone(); obj.userData.explode = dir; explodeParts.push(obj); };

  const finfo = { slot: 'frame', title: frame.name, mass: frame.mass_g, conf: frame.conf, src: frame.src, notes: frame.notes };
  const sides = Math.max(6, r.layout.arms * 2);
  const {mounts} = r;
  const bot = hubPlate(frame, sides, finfo);
  bot.position.y = mounts.base;
  addPart(bot, new THREE.Vector3(0, -0.05, 0));

  // arms
  const R = frame.wheelbase / 2 * MM, hubR = frame.hubDia / 2 * MM, ar = frame.armTube / 2 * MM;
  const armAngles = [...new Set(rotors.map((q) => q.angleDeg))];
  for (const deg of armAngles) {
    const ang = deg * Math.PI / 180, ux = Math.sin(ang), uz = -Math.cos(ang);
    const L = R - hubR * 0.85;
    const arm = new THREE.Group();
    const tube = new THREE.Mesh(new THREE.CylinderGeometry(ar, ar, L, 32, 1, false), M.carbonTube);
    tube.rotation.z = Math.PI / 2; tube.position.x = hubR * 0.85 + L / 2; arm.add(tube);
    const clamp = new THREE.Mesh(new THREE.BoxGeometry(0.04, ar * 2.6, ar * 2.8), M.aluDark); clamp.position.x = hubR * 0.95; arm.add(clamp);
    const fold = new THREE.Mesh(new THREE.CylinderGeometry(ar * 1.35, ar * 1.35, 0.03, 24), M.aluDark); fold.rotation.z = Math.PI / 2; fold.position.x = hubR * 1.25; arm.add(fold);
    const mount = new THREE.Mesh(new THREE.BoxGeometry(motor.dia * MM * 1.1, ar * 2.4, motor.dia * MM * 1.1), M.aluDark); mount.position.x = R; arm.add(mount);
    arm.rotation.y = -Math.atan2(uz, ux);
    tag(arm, { slot: 'frame', title: `Arm ${deg}° (Ø${frame.armTube} mm carbon tube)`, conf: frame.conf, src: frame.src });
    addPart(arm, new THREE.Vector3(ux, 0, uz).multiplyScalar(0.12));
  }

  // landing gear
  const gh = frame.gearHeight * MM, gs = frame.gearSpread / 2 * MM, gl = frame.hubDia * MM * 1.4;
  for (const s of [-1, 1]) {
    const gear = new THREE.Group();
    const skid = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, gl, 20), M.carbonTube); skid.rotation.x = Math.PI / 2; skid.position.set(s * gs, -gh, 0); gear.add(skid);
    for (const zz of [-1, 1]) {
      const p0 = new THREE.Vector3(s * hubR * 0.87, mounts.base, zz * hubR * 0.35), p1 = new THREE.Vector3(s * gs, -gh, zz * gl * 0.32);
      const len = p0.distanceTo(p1); const leg = new THREE.Mesh(new THREE.CylinderGeometry(ar*.81, ar*.78, len, 16), M.carbonTube);
      leg.position.copy(p0).add(p1).multiplyScalar(0.5); leg.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), p1.clone().sub(p0).normalize()); gear.add(leg);
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.011, 0.011, 0.03, 16), zz < 0 ? M.red : M.rubber); foot.rotation.x = Math.PI / 2; foot.position.set(s * gs, -gh, zz * gl * 0.49); gear.add(foot);
    }
    tag(gear, { slot: 'gear', title: 'Landing gear', conf: frame.conf, src: frame.src });
    addPart(gear, new THREE.Vector3(s * 0.08, -0.15, 0));
  }

  // propulsion
  const rotorObjs = [], motorObjs = [], escObjs = [];
  for (const q of rotors) {
    const dir = new THREE.Vector3(q.x, 0, q.z).normalize();
    const mi = { slot: 'motor', title: `Motor ${q.n} · ${motor.id} (${q.spin}${q.lower ? ', lower' : ''})`, mass: motor.mass_g, conf: motor.conf, src: motor.src, notes: `Kv ${motor.kv} · ${motor.iCont} A cont.` };
    const m = motorMesh(motor, mi); m.position.set(q.x, q.motorY, q.z); if (q.lower) m.rotation.x = Math.PI;
    addPart(m, dir.clone().multiplyScalar(0.12).add(new THREE.Vector3(0, q.lower ? -0.1 : 0.1, 0))); motorObjs.push(m);
    const pinfo = { slot: 'prop', title: `${prop.id} ${prop.d}×${prop.p} ${prop.blades}-blade + ${adapter?.id ?? 'no adapter'}`, mass: prop.bladeMass_g * prop.blades + (adapter?.mass_g ?? 0), conf: prop.conf, src: prop.src };
    const p = propMesh(prop, q.spin, pinfo); p.position.set(q.x, q.discY, q.z); if (q.lower) p.rotation.x = Math.PI;
    p.userData.spinDir = (q.spin === 'CW' ? -1 : 1) * (q.lower ? -1 : 1);
    addPart(p, dir.clone().multiplyScalar(0.12).add(new THREE.Vector3(0, q.lower ? -0.25 : 0.25, 0)));
    rotorObjs.push({ q, mesh: p });
    const e = escMesh({ slot: 'esc', title: `ESC ${q.n} · ${esc.id}`, mass: esc.mass_g, conf: esc.conf, src: esc.src }); e.position.fromArray(q.escPos);
    e.rotation.y = Math.PI / 2 - q.angleESC;
    // Short paired leads on the inboard face, kept with the ESC in exploded view.
    const length = Math.max(.01, Math.hypot(q.escPos[0],q.escPos[2]) - .069);
    for (const side of [-1,1]) {
      const lead = new THREE.Mesh(new THREE.CylinderGeometry(.002,.002,length,8),side<0 ? M.red : M.rubber);
      lead.rotation.z = Math.PI/2;
      lead.position.set(-.015-length/2,0,side*.004);
      e.add(tag(lead,e.children[0].userData.info));
    }
    addPart(e, new THREE.Vector3(...q.escPos).normalize().multiplyScalar(0.16)); escObjs.push(e);
  }

  // battery with label
  const [bw, bh, bl] = r.batteryBox;
  const batY = mounts.battery[1];
  const lbl = labelTexture([`${pack.S}S${pack.P > 1 ? pack.P + 'P' : ''} ${Math.round(pack.capAh / pack.P * 1000)} mAh`, `${pack.chem.name} · ${pack.cRating}C · ${pack.Wh.toFixed(0)} Wh`, `${(pack.mass_g / 1000).toFixed(2)} kg (est.)`]);
  const bmat = [M.shrink, M.shrink, new THREE.MeshStandardMaterial({ map: lbl, roughness: 0.6 }), M.shrink, M.shrink, M.shrink];
  const bat = new THREE.Mesh(new RoundedBoxGeometry(bw, bh, bl, 3, Math.min(0.006, bh / 4)), bmat);
  bat.position.y = batY; tag(bat, { slot: 'battery', title: `Battery ${pack.S}S ${Math.round(pack.capAh * 1000)} mAh`, mass: Math.round(pack.mass_g), conf: 'L', notes: 'Mass estimated from the pack energy (Wh). Enter the real pack mass.' });
  const packInfo = bat.userData.info;
  function detail(parent, size, xyz, material, info) {
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(...size),material);
    mesh.position.fromArray(xyz);
    parent.add(tag(mesh,info));
    return mesh;
  }
  // Two dark retaining bands, a red pack end and a vented carbon lid.
  for(const side of [-1,1]) {
    detail(bat,[bw+.004,bh+.003,.014],[0,0,side*bl*.32],M.rubber,packInfo);
  }
  detail(bat,[bw*.83,bh*.78,.003],[0,0,bl/2],M.red,packInfo);
  addPart(bat,new THREE.Vector3(0,.40,0));
  const lidInfo = {slot:'battery',title:'Upper battery deck'};
  const lid = hubPlate(frame,sides,lidInfo);
  lid.position.y = mounts.deck - frame.plateThk*MM;
  for(const deg of armAngles){
    const angle=deg*Math.PI/180, x=Math.sin(angle), z=-Math.cos(angle);
    const latch=detail(lid,[.014,.009,.029],[x*hubR*.85,.006,z*hubR*.85],M.red,lidInfo);
    latch.rotation.y=-angle;
    const postH=lid.position.y-(mounts.base+frame.plateThk*MM);
    const post=new THREE.Mesh(new THREE.CylinderGeometry(.003,.003,postH,8),M.aluDark);
    const supportAngle = angle + Math.PI / (2*armAngles.length);
    post.position.set(Math.sin(supportAngle)*hubR*.91,frame.plateThk*MM+postH/2,-Math.cos(supportAngle)*hubR*.91);
    bot.add(tag(post,finfo));
  }
  if (!build.printed?.some(p=>p.enabled && p.template==='batteryTray')) detail(lid,[bw+.006,.003,bl+.006],[0,frame.plateThk*MM+.0015,0],M.rubber,lidInfo);
  addPart(lid,new THREE.Vector3(0,.30,0));

  // Lower mounting points stay visible even with no payload selected.
  const rack=new THREE.Group();
  const rackX=build.avionics?.rail ? .070 : Math.min(hubR*.55,.070);
  for(const side of [-1,1]){
    for(const end of [-1,1])
      detail(rack,[.008,.046,.008],[side*rackX,-.043,end*.048],M.aluDark,finfo);
    if(!build.avionics?.rail)
      detail(rack,[.009,.008,.142],[side*rackX,-.063,0],M.carbon,finfo);
  }
  // Keep the underslung cradle open unless the builder adds a printed plate.
  if (!build.printed?.some(p=>p.enabled && p.template==='payloadPlate')) {
    for (const end of [-1,1])
      detail(rack,[rackX*2+.020,.006,.014],[0,-.067,end*.048],M.carbon,finfo);
  }
  addPart(rack,new THREE.Vector3(0,-.16,0));

  // avionics
  for (const [id, on] of Object.entries(build.avionics || {})) {
    if (!on) continue; const av = avionicsFor(build,id); if (!av) continue;
    const o = avionicsMesh(av, { slot: id, title: av.name, mass: av.mass_g, conf: av.conf, src: av.src, notes: av.notes }, build.pdb==='kore');
    o.position.fromArray(mounts.avionics[id]);
    const lift = {gpsmast:.38, here4:.46, cube:.18, rail:-.18}[id];
    addPart(o, lift ? new THREE.Vector3(0,lift,0) : o.position.clone().normalize().multiplyScalar(.19));
  }
  if (r.pdb) {
    const kore = build.pdb==='kore';
    const o = boxPart(r.pdb.size, kore?M.blackPlastic:M.pcbGreen, { slot: 'pdb', title: r.pdb.name, mass: r.pdb.mass_g, conf: r.pdb.conf, src: r.pdb.src, notes: r.pdb.notes });
    if (kore) {
      for (let row=0;row<2;row++) for(let i=0;i<4;i++){
        const port = new THREE.Mesh(new THREE.BoxGeometry(.012,.006,.008),M.socket);
        port.position.set((i-1.5)*.017,.009,-.042+row*.013);
        o.add(tag(port,o.userData.info));
      }
    }
    o.position.fromArray(mounts.pdb); addPart(o, new THREE.Vector3(0,kore ? .10 : -.10,0));
  }
  if (build.payload?.mass_g > 0) {
    const p = build.payload; const o = boxPart(p.size, M.payload, { slot: 'payload', title: `Payload ${p.mass_g} g`, mass: p.mass_g });
    const [w,h,d] = p.size.map(v=>v*MM);
    for (const side of [-1,1]) {
      detail(o,[w+.002,.005,d+.002],[0,side*h*.40,0],M.blackPlastic,o.userData.info);
      detail(o,[w*.085,.012,.004],[w*.32*side,h*.32,d/2],M.aluDark,o.userData.info);
    }
    o.position.set(...p.offset.map((v) => v * MM)); addPart(o, new THREE.Vector3(0, -0.3, 0));
  }
  for (const pm of printedMeshes) addPart(pm, pm.userData.explodeDir || new THREE.Vector3(0, 0.15, 0));

  // markers
  const markers = new THREE.Group(); markers.name = 'markers';
  const cg = new THREE.Group();
  const cgS = new THREE.Mesh(new THREE.SphereGeometry(0.012, 24, 16), new THREE.MeshBasicMaterial({ color: 0xffd400, depthTest: false }));
  cgS.renderOrder = 10; cg.add(cgS);
  const ax = new THREE.AxesHelper(0.08); ax.material.depthTest = false; ax.renderOrder = 10; cg.add(ax);
  cg.position.set(...a.mp.cg); markers.add(cg);
  const thrustArrows = new THREE.Group();
  a.hover.ops.forEach((op, i) => {
    const q = rotors[i]; const len = 0.05 + op.throttle * 0.35;
    const col = new THREE.Color().setHSL(0.33 * (1 - Math.min(1, op.throttle / 0.9)), 0.9, 0.5);
    const arr = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(q.x + (q.lower ? 0.02 : 0), q.discY + (q.lower ? -0.01 : 0.01), q.z), len, col, 0.04, 0.025);
    arr.traverse((o) => { if (o.material) { o.material.depthTest = false; o.material.transparent = true; o.material.opacity = 0.9; } o.renderOrder = 9; });
    thrustArrows.add(arr);
  });
  markers.add(thrustArrows);
  root.add(markers);

  // anchor points (model space) for 3D callout labels in learn mode
  const q0 = rotors[0], anchors = {
    frame: [R * 0.5 * Math.sin(armAngles[0] * Math.PI / 180), 0.0, -R * 0.5 * Math.cos(armAngles[0] * Math.PI / 180)],
    motor: [q0.x, q0.motorY, q0.z], prop: [q0.x, q0.discY + 0.01, q0.z], esc: q0.escPos,
    battery: [0, batY, bl / 2], gear: [gs, -gh * 0.6, gl * 0.2], pdb: mounts.pdb,
  };
  for (const [id, on] of Object.entries(build.avionics || {})) if (on && AVIONICS[id]) anchors[id] = mounts.avionics[id];
  if (build.payload?.mass_g > 0) anchors.payload = build.payload.offset.map((v) => v * MM);
  // Keep the prop label on the shaft axis so blade rotation never moves it.
  // anchor objects parented to the exploding parts so callouts follow the exploded view
  const anchorObjs = {};
  const byslot = {}; for (const p of explodeParts) { let s = null; p.traverse((o) => { if (!s && o.userData.info?.slot) s = o.userData.info.slot; }); if (s && !byslot[s]) byslot[s] = p; }
  for (const [s, pos] of Object.entries(anchors)) {
    const host = byslot[s]; if (!host) continue;
    const o = new THREE.Object3D(); host.add(o); host.updateMatrix();
    o.position.set(...pos).sub(host.position); // host has no rotation for most parts; arms/ESCs rotate
    if (host.rotation.x || host.rotation.y || host.rotation.z) { o.position.applyQuaternion(host.quaternion.clone().invert()); }
    anchorObjs[s] = o;
  }
  return {
    group: root, rotors: rotorObjs, parts: explodeParts, motors: motorObjs, escs: escObjs, markers, cg, thrustArrows, anchors, anchorObjs,
    setExplode(t) { for (const p of explodeParts) p.position.copy(p.userData.base).addScaledVector(p.userData.explode, t); },
    // flight sim: lowest point offset (landing gear feet)
    footY: -gh - 0.011,
  };
}
