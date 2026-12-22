// Rendering: one WebGL renderer, a studio scene for building and an outdoor field for flying.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const SKY = 0xe6edf1; // the --sky tone of css/theme.css
const INDOORS = 1.35, OUTDOORS = 1.05; // exposure

export class Stage {
  constructor(container) {
    this.container = container;
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap;
    r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = INDOORS;
    r.outputColorSpace = THREE.SRGBColorSpace;
    container.appendChild(r.domElement);
    this._makeEnv();
    // the browser may take the GPU context away (driver reset, memory pressure, many tabs): pause and rebuild
    r.domElement.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.lost = true; this.onContextChange?.(true); });
    r.domElement.addEventListener('webglcontextrestored', () => {
      this.lost = false; this._makeEnv(); this.studio.environment = this.field.environment = this.envMap; this.invalidate(2000); this.onContextChange?.(false);
    });

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.02, 4000);
    this.camera.position.set(1.6, 1.1, 1.9);
    this.controls = new OrbitControls(this.camera, r.domElement);
    this.controls.enableDamping = true; this.controls.dampingFactor = 0.08; this.controls.target.set(0, 0, 0);
    this.controls.maxPolarAngle = Math.PI * 0.95;
    this.controls.addEventListener('change', () => this.invalidate());
    this.dirtyUntil = performance.now() + 3000;

    this._buildStudio();
    this._buildField();
    this.mode = 'build';
    this.raycaster = new THREE.Raycaster();
    this.pointer = new THREE.Vector2(); this.hoverCb = null;
    r.domElement.addEventListener('pointermove', (e) => this._onPointer(e));
    r.domElement.addEventListener('pointerleave', () => this.hoverCb?.(null));
    r.domElement.addEventListener('pointerdown', (e) => { this._down = [e.clientX, e.clientY]; });
    r.domElement.addEventListener('click', (e) => this._onClick(e));
    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
  }

  _buildStudio() {
    const s = this.studio = new THREE.Scene();
    s.environment = this.envMap;
    s.background = new THREE.Color(SKY);
    s.fog = new THREE.Fog(SKY, 6, 18);
    const hemi = new THREE.HemisphereLight(0xbfd4ff, 0x20242c, 0.5); s.add(hemi);
    const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(3, 5, 2.5); key.castShadow = true;
    key.shadow.mapSize.set(2048, 2048); key.shadow.camera.left = key.shadow.camera.bottom = -2.5; key.shadow.camera.right = key.shadow.camera.top = 2.5;
    key.shadow.bias = -0.0004; key.shadow.normalBias = 0.02; s.add(key);
    const rim = new THREE.DirectionalLight(0xffffff, 0.8); rim.position.set(-3, 2, -3); s.add(rim);
    // floor with soft radial fade + grid
    const floorMat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { c: { value: new THREE.Color(0xd6e1e7) } },
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 c; varying vec2 vUv; void main(){ float d = distance(vUv, vec2(.5)); gl_FragColor = vec4(c, smoothstep(.5,.15,d));\n#include <colorspace_fragment>\n}',
    });
    this.floor = new THREE.Mesh(new THREE.CircleGeometry(4, 64), floorMat); this.floor.rotation.x = -Math.PI / 2; s.add(this.floor);
    const shadowCatcher = new THREE.Mesh(new THREE.CircleGeometry(4, 64), new THREE.ShadowMaterial({ opacity: 0.2 }));
    shadowCatcher.rotation.x = -Math.PI / 2; shadowCatcher.position.y = 0.001; shadowCatcher.receiveShadow = true; s.add(shadowCatcher);
    this.studioFloorGroup = new THREE.Group(); this.studioFloorGroup.add(this.floor, shadowCatcher);
    s.add(this.studioFloorGroup);
    const grid = new THREE.PolarGridHelper(3, 16, 12, 64, 0xb9c8d1, 0xc9d5dc); grid.position.y = 0.002; this.studioFloorGroup.add(grid);
    this.key = key;
  }

  _buildField() {
    const s = this.field = new THREE.Scene();
    s.environment = this.envMap;
    // sky dome
    const sky = new THREE.Mesh(new THREE.SphereGeometry(1500, 32, 16), new THREE.ShaderMaterial({
      side: THREE.BackSide, depthWrite: false,
      uniforms: { top: { value: new THREE.Color(0x3a78c2) }, mid: { value: new THREE.Color(0xa9cbe8) }, bot: { value: new THREE.Color(0xdfe9f0) } },
      vertexShader: 'varying vec3 p; void main(){ p = normalize(position); gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.); }',
      fragmentShader: 'uniform vec3 top,mid,bot; varying vec3 p; void main(){ float h=p.y; vec3 c = h>0. ? mix(mid, top, pow(h,.6)) : bot; gl_FragColor=vec4(c,1.); }',
    }));
    sky.renderOrder = -2; s.add(sky); this.sky = sky; // behind the ground, which writes no depth
    s.fog = new THREE.Fog(0xc9dcea, 150, 1200);
    s.add(new THREE.HemisphereLight(0xcfe6ff, 0x4a5a3a, 0.9));
    const sun = this.sun = new THREE.DirectionalLight(0xfff2dd, 2.6); sun.position.set(60, 100, 40); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048); const sc = sun.shadow.camera; sc.left = sc.bottom = -12; sc.right = sc.top = 12; sc.near = 1; sc.far = 400;
    sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.03; s.add(sun); s.add(sun.target);
    // ground: procedural grass with mowing stripes
    const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
    g.fillStyle = '#7f9474'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 9000; i++) { const v = 60 + Math.random() * 50; g.fillStyle = `rgba(${v + 48 | 0},${v + 70 | 0},${v + 36 | 0},0.3)`; g.fillRect(Math.random() * 512, Math.random() * 512, 2, 2); }
    for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.04)'; g.fillRect(i * 64, 0, 64, 512); }
    const tex = new THREE.CanvasTexture(c); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(160, 160); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.95, depthWrite: false }));
    // drawn first and without depth: rounding over 4 km would otherwise hide the pad and shadow lying 1 cm above it
    ground.renderOrder = -1; ground.rotation.x = -Math.PI / 2; ground.receiveShadow = true; s.add(ground);
    // landing pad
    const pc = document.createElement('canvas'); pc.width = pc.height = 512; const p = pc.getContext('2d');
    p.fillStyle = '#2b2f36'; p.beginPath(); p.arc(256, 256, 250, 0, Math.PI * 2); p.fill();
    p.strokeStyle = '#f2c230'; p.lineWidth = 16; p.beginPath(); p.arc(256, 256, 220, 0, Math.PI * 2); p.stroke();
    p.fillStyle = '#f5f5f5'; p.font = 'bold 300px Barlow, sans-serif'; p.textAlign = 'center'; p.textBaseline = 'middle'; p.fillText('H', 256, 270);
    const padTex = new THREE.CanvasTexture(pc); padTex.colorSpace = THREE.SRGBColorSpace;
    const pad = new THREE.Mesh(new THREE.CircleGeometry(3, 64), new THREE.MeshStandardMaterial({ map: padTex, roughness: 0.8, transparent: true }));
    pad.rotation.x = -Math.PI / 2; pad.position.y = 0.01; pad.receiveShadow = true; s.add(pad);
    // reference objects: cones on a 10 m grid ring, poles, trees, distance markers
    const cone = new THREE.ConeGeometry(0.18, 0.5, 16), coneMat = new THREE.MeshStandardMaterial({ color: 0xff6a00, roughness: 0.6 });
    for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; for (const R of [10, 25, 50]) { const m = new THREE.Mesh(cone, coneMat); m.position.set(Math.cos(a) * R, 0.25, Math.sin(a) * R); m.castShadow = true; s.add(m); } }
    const trunk = new THREE.CylinderGeometry(0.15, 0.25, 3, 8), crown = new THREE.ConeGeometry(1.8, 6, 10);
    const tm = new THREE.MeshStandardMaterial({ color: 0x5a4030, roughness: 1 }), cm = new THREE.MeshStandardMaterial({ color: 0x2f5d2a, roughness: 0.9 });
    let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    for (let i = 0; i < 160; i++) {
      const a = rnd() * Math.PI * 2, R = 70 + rnd() * 300, sc2 = 0.7 + rnd() * 1.2;
      const t = new THREE.Group(); const tr = new THREE.Mesh(trunk, tm); tr.position.y = 1.5; const cr = new THREE.Mesh(crown, cm); cr.position.y = 5.5;
      tr.castShadow = cr.castShadow = true; t.add(tr, cr); t.scale.setScalar(sc2); t.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); s.add(t);
    }
    const poleM = new THREE.MeshStandardMaterial({ color: 0xdddddd, roughness: 0.4, metalness: 0.4 }), flagM = new THREE.MeshStandardMaterial({ color: 0xd7263d, side: THREE.DoubleSide });
    for (const [x, z] of [[30, -30], [-40, -60], [60, 20], [-20, 45]]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 15, 8), poleM); pole.position.set(x, 7.5, z); pole.castShadow = true; s.add(pole);
      const flag = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.9), flagM); flag.position.set(x + 0.7, 14.3, z); s.add(flag);
    }
    this.windSock = new THREE.Group();
    const sock = new THREE.Mesh(new THREE.ConeGeometry(0.35, 2.2, 16, 1, true), new THREE.MeshStandardMaterial({ color: 0xff5a1f, side: THREE.DoubleSide })); sock.rotation.z = -Math.PI / 2; sock.position.x = 1.1; // open end at the mast, narrow end downwind
    this.windSock.add(sock); this.windSock.position.set(8, 6, -8); s.add(this.windSock);
    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 6, 8), poleM); mast.position.set(8, 3, -8); s.add(mast);
    const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(600 * 3), 3)); tg.setDrawRange(0, 0);
    this.trail = new THREE.Line(tg, new THREE.LineBasicMaterial({ color: 0xc9430a, transparent: true, opacity: 0.8 }));
    this.trail.frustumCulled = false; this.trailPts = []; s.add(this.trail);
    this.shadowBlob = new THREE.Mesh(new THREE.CircleGeometry(0.6, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.25, depthWrite: false }));
    this.shadowBlob.rotation.x = -Math.PI / 2; this.shadowBlob.position.y = 0.015; s.add(this.shadowBlob);
  }

  _makeEnv() { const pm = new THREE.PMREMGenerator(this.renderer); this.envMap = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose(); }
  // keep drawing for a while after something changed (camera damping, explode, hover box…)
  invalidate(ms = 1200) { this.dirtyUntil = Math.max(this.dirtyUntil || 0, performance.now() + ms); }

  setMode(mode) {
    this.mode = mode; this.renderer.toneMappingExposure = mode === 'build' ? INDOORS : OUTDOORS;
    if (mode === 'build') { this.controls.enabled = true; this.camera.near = 0.02; this.camera.far = 50; }
    else { this.camera.near = 0.05; this.camera.far = 4000; }
    this.camera.updateProjectionMatrix();
  }

  get scene() { return this.mode === 'build' ? this.studio : this.field; }

  frameObject(obj, pad = 1.08) {
    const box = new THREE.Box3().setFromObject(obj); const size = box.getSize(new THREE.Vector3()), ctr = box.getCenter(new THREE.Vector3());
    const r = Math.hypot(size.x, size.z * 0.8, size.y * 0.6) / 2 * pad, vf = this.camera.fov * Math.PI / 360, hf = Math.atan(Math.tan(vf) * this.camera.aspect), d = r / Math.sin(Math.min(vf, hf));
    const dir = this.camera.position.clone().sub(this.controls.target).normalize();
    if (dir.lengthSq() < 0.1) dir.set(0.6, 0.45, 0.7).normalize();
    this.controls.target.copy(ctr); this.camera.position.copy(ctr).addScaledVector(dir, d);
    this.camera.near = d / 100; this.camera.far = d * 30; this.camera.updateProjectionMatrix();
    this.studio.fog.near = d * 2.5; this.studio.fog.far = d * 8;
    const k = this.key.shadow.camera, s = Math.max(1.2, r * 1.3); k.left = k.bottom = -s; k.right = k.top = s; k.updateProjectionMatrix();
    this.studioFloorGroup.scale.setScalar(Math.max(1, r / 1.5));
    this.invalidate();
  }

  resize() {
    const w = this.container.clientWidth, h = this.container.clientHeight; if (!w || !h) return;
    this.renderer.setSize(w, h); this.camera.aspect = w / h; this.invalidate();
    // The lesson area starts at the top left. Extend its camera projection across
    // the entire canvas without changing the scale or center of the drone.
    if (this.frameArea?.clientWidth && this.frameArea.clientHeight) {
      this.camera.setViewOffset(this.frameArea.clientWidth, this.frameArea.clientHeight, 0, 0, w, h);
    } else if (this.inset) this.camera.setViewOffset(w, h, 0, Math.min(this.inset, h * 0.8) / 2, w, h);
    else this.camera.clearViewOffset();
    this.camera.updateProjectionMatrix();
  }
  setBottomInset(px) { if ((px | 0) === (this.inset | 0)) return; this.inset = px | 0; this.resize(); }

  _ndc(e) { const rc = this.renderer.domElement.getBoundingClientRect(); this.pointer.set(((e.clientX - rc.left) / rc.width) * 2 - 1, -((e.clientY - rc.top) / rc.height) * 2 + 1); }
  _pick(e) {
    if (this.mode !== 'build' || !this.pickRoot) return null;
    this._ndc(e); this.raycaster.setFromCamera(this.pointer, this.camera);
    const hits = this.raycaster.intersectObject(this.pickRoot, true).filter((h) => h.object.userData.info && h.object.visible);
    return hits[0] || null;
  }
  _onPointer(e) { const h = this._pick(e); this.hoverCb?.(h ? { info: h.object.userData.info, object: h.object, x: e.clientX, y: e.clientY } : null); }
  // letting go after turning the view is also a click for the browser: only a press that stayed put picks a part
  _onClick(e) { if (this._down && Math.hypot(e.clientX - this._down[0], e.clientY - this._down[1]) > 6) return; const h = this._pick(e); if (h) this.clickCb?.({ info: h.object.userData.info, object: h.object }); }

  render() { if (this.lost) return; if (this.controls.enabled) this.controls.update(); this.renderer.render(this.scene, this.camera); }
  updateTrail() {
    const a = this.trail.geometry.attributes.position, n = Math.min(this.trailPts.length, 600);
    for (let i = 0; i < n; i++) { const p = this.trailPts[this.trailPts.length - n + i]; a.setXYZ(i, p.x, p.y, p.z); }
    a.needsUpdate = true; this.trail.geometry.setDrawRange(0, n);
  }
}
