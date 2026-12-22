// The 3D drone shown beside the lessons. One WebGL view is created on first use and moved between lessons.
import * as THREE from 'three';
import { Stage } from '../js/scene.js';
import { buildDroneModel } from '../js/geometry/droneModel.js';
import { html, useEffect, useRef, useState, reducedMotion } from './ui.js';
import { evaluate, ROLE } from './model.js';

const SKY = 0xe3ecf1;
let view = null, failed = false;

// The model tags the upper deck with the battery it carries. Lessons treat it as its own part.
const partOf = (info) => (info?.title === 'Upper battery deck' ? 'deck' : info?.slot);
export const PART_NAME = { ...ROLE, deck: 'Top plate' };

class View {
  constructor() {
    this.el = document.createElement('div'); this.el.className = 'view3d';
    document.body.append(this.el);
    const st = this.stage = new Stage(this.el);
    st.studio.background = new THREE.Color(SKY); st.studio.fog.color.set(SKY);
    st.floor.material.uniforms.c.value.set(0xd3dfe6);
    const grid = st.studioFloorGroup.children.find((o) => o.isLineSegments);
    st.studioFloorGroup.remove(grid);
    const pale = new THREE.PolarGridHelper(3, 16, 12, 64, 0xb9c8d1, 0xc9d5dc); pale.position.y = 0.002; st.studioFloorGroup.add(pale);
    st.renderer.toneMappingExposure = 1.35;
    st.controls.enablePan = false; st.controls.enableZoom = true;
    // The page scrolls with a vertical swipe or the wheel. Zooming needs a pinch or Ctrl and the wheel.
    st.renderer.domElement.style.touchAction = 'pan-y';
    st.renderer.domElement.addEventListener('wheel', (e) => { if (!e.ctrlKey) e.stopImmediatePropagation(); }, { capture: true });
    st.clickCb = (hit) => this.props.onPick?.(partOf(hit.info));
    this.holder = new THREE.Group(); st.studio.add(this.holder); st.pickRoot = this.holder;
    this.ghost = new THREE.MeshStandardMaterial({ color: 0x9db0bc, transparent: true, opacity: 0.16, depthWrite: false });
    this.labels = document.createElement('div'); this.labels.className = 'view3d-labels'; this.el.append(this.labels);
    this.props = {}; this.key = ''; this.t = 0;
    this.pose = { x: 0, y: 0, z: 0, q: new THREE.Quaternion() };
    const loop = (now) => { requestAnimationFrame(loop); this.frame(Math.min(0.05, (now - (this.last || now)) / 1000)); this.last = now; };
    requestAnimationFrame(loop);
  }
  setBuild(build) {
    const key = JSON.stringify(build); if (key === this.key) return; this.key = key;
    if (this.model) { this.holder.remove(this.model.group); this.model.group.traverse((o) => o.geometry?.dispose()); }
    const { a } = evaluate(build), m = this.model = buildDroneModel(a);
    m.markers.visible = false; this.holder.add(m.group);
    this.meshes = []; m.group.traverse((o) => { if (o.isMesh && o.userData.info) { o.userData.mat = o.material; this.meshes.push(o); } });
    this.floor = -m.footY; this.span = a.r.frame.wheelbase / 1000;
    this.arrows = m.rotors.map(({ q }) => {
      const up = new THREE.ArrowHelper(new THREE.Vector3(0, 1, 0), new THREE.Vector3(q.x, q.discY + 0.02, q.z), 0.1, 0xb83f0b, 0.05, 0.035);
      up.visible = false; m.group.add(up); return up;
    });
    this.look = ''; this.explodeNow = 0;
    this.reframe();
  }
  // The flying field. The model hangs from its centre of gravity there, which is the point the simulator moves.
  goOutside(on) {
    const st = this.stage; this.outside = on;
    st.setMode(on ? 'fly' : 'build'); st.controls.enabled = !on; st.renderer.toneMappingExposure = on ? 1 : 1.35;
    (on ? st.field : st.studio).add(this.holder);
    if (on) { const cg = evaluate(this.props.build).a.mp.cg; this.model.group.position.set(-cg[0], -cg[1], -cg[2]); this.arrows.forEach((x) => { x.visible = false; }); } else { this.model.group.position.set(0, 0, 0); this.reframe(); }
    this.labels.hidden = on;
  }
  reframe() {
    if (!this.model || this.outside) return;
    const st = this.stage, g = this.model.group;
    st.camera.position.set(1.5, 0.95, 1.9); st.controls.target.set(0, 0, 0);
    this.holder.position.set(0, this.floor, 0); this.holder.quaternion.identity();
    this.arrows.forEach((x) => { x.visible = false; });
    // frame the drone at its final spread, so an exploded view fits from the start
    const spread = this.props.explode || 0; this.model.setExplode(spread); this.explodeNow = spread;
    this.holder.updateMatrixWorld(true); st.frameObject(g, this.props.pad || 1);
  }
  apply(props) {
    const was = this.props; this.props = props;
    if (props.build) this.setBuild(props.build);
    if (props.pad !== was.pad || props.explode !== was.explode) this.reframe();
    const look = JSON.stringify([props.show, props.focus]);
    if (look !== this.look && this.model) {
      this.look = look;
      for (const o of this.meshes) {
        const p = partOf(o.userData.info);
        o.visible = !props.show || props.show.includes(p);
        o.material = props.focus && !props.focus.includes(p) ? this.ghost : o.userData.mat;
      }
    }
    this.el.setAttribute('aria-hidden', 'true');
    this.drawLabels(props.labels);
    this.stage.invalidate();
  }
  drawLabels(labels) {
    const want = JSON.stringify(labels || []); if (want === this.labelKey) return; this.labelKey = want;
    this.labels.replaceChildren(...(labels || []).map((p) => { const s = document.createElement('span'); s.textContent = PART_NAME[p] || p; s.dataset.part = p; return s; }));
  }
  frame(dt) {
    if (!this.model || !this.el.isConnected || !this.el.clientWidth || document.hidden) return;
    const { props: p, model: m, stage: st } = this, moving = p.spin || p.tick || p.turntable;
    this.t += dt;
    if (!!p.field !== !!this.outside) this.goOutside(!!p.field);
    p.tick?.(this, dt);
    if (p.field) { st.render(); return; }
    const spins = p.spin; // one number for all, or one per motor (0..1)
    if (spins && !reducedMotion()) m.rotors.forEach(({ q, mesh }, i) => {
      const s = Array.isArray(spins) ? spins[i] : spins;
      mesh.rotation.y += (mesh.userData.spinDir || 1) * (p.reverse?.includes(q.n) ? -1 : 1) * s * 26 * dt;
    });
    const want = p.explode || 0;
    if (Math.abs(want - this.explodeNow) > 0.001) { this.explodeNow = reducedMotion() ? want : this.explodeNow + (want - this.explodeNow) * Math.min(1, dt * 5); m.setExplode(this.explodeNow); st.invalidate(300); }
    st.controls.autoRotate = !!p.turntable && !reducedMotion(); st.controls.autoRotateSpeed = 1.1;
    if (!moving && performance.now() > st.dirtyUntil) return;
    st.render();
    for (const s of this.labels.children) {
      const o = m.anchorObjs[s.dataset.part]; if (!o) { s.hidden = true; continue; }
      const v = o.getWorldPosition(new THREE.Vector3()).project(st.camera);
      s.hidden = v.z > 1; s.style.transform = `translate(${((v.x + 1) / 2 * this.el.clientWidth).toFixed(1)}px,${((1 - v.y) / 2 * this.el.clientHeight).toFixed(1)}px) translate(-50%,-140%)`;
    }
  }
  // helpers for lesson animations
  place(x, y, z, q) { this.holder.position.set(x, this.floor + y, z); if (q) this.holder.quaternion.copy(q); }
  thrust(levels) { this.arrows.forEach((a, i) => { const L = levels[i] * this.span * 0.7; a.visible = L > 0.01; if (a.visible) a.setLength(L, Math.min(0.05, L * 0.4), 0.035); }); }
}

export function getView() {
  if (view || failed) return view;
  try { view = new View(); } catch (e) { failed = true; console.warn('3D view unavailable', e); }
  return view;
}
export { THREE };

export function Drone3D(props) {
  const host = useRef(), [ok, setOk] = useState(true);
  useEffect(() => {
    const v = getView(); if (!v) { setOk(false); return undefined; }
    v.props = {}; host.current.append(v.el); v.apply(props); v.stage.resize(); v.reframe();
    return () => { v.props = {}; if (v.outside) v.goOutside(false); v.look = '?'; v.place(0, 0, 0, new THREE.Quaternion()); v.model?.setExplode(0); v.explodeNow = 0; v.el.remove(); };
  }, []);
  useEffect(() => { getView()?.apply(props); });
  return html`<div class="stage3d" ref=${host} role="img" aria-label=${props.alt || '3D model of the drone'}>
    ${!ok && html`<p class="no3d">Your browser could not start the 3D view. You can still do every lesson with the buttons.</p>`}
  </div>`;
}
