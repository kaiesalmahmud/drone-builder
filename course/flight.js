// Practice flights in the course: the full flight simulator with a gentler setup and one clear task at a time.
import { FlightSim } from '../js/sim/flight.js';
import { PilotInput } from '../js/input.js';
import { html, useState, useRef, useEffect, useMemo, Btn, Say } from './ui.js';
import { Drone3D, THREE } from './view3d.js';
import { Stick } from './sticks.js';
import { evaluate } from './model.js';

let input = null, flying = false; // one keyboard and gamepad reader for the page, awake only during a flight
const pilot = () => { if (!input) { input = new PilotInput(); input.active = () => flying; } return input; };
export const trainer = (a) => { const f = new FlightSim(a); f.vzMax = 1.4; f.vxyMax = 3.5; f.reset(); return f; };
const spin = (y, d) => [Math.sin(y) * d, Math.cos(y) * d];

// steps: [{ text, done(sim, memory, dt) -> true when finished, progress?(memory) }]. targets: [x, z] of the hoops, `at` picks the live one.
export function useFlight({ build, steps, onDone, mode = 'loiter', env, targets, crashText }) {
  const a = useMemo(() => evaluate(build).a, [build]);
  const S = useRef(null); S.current ||= { sim: trainer(a), step: 0, mem: {}, cam: null, hoops: null, shown: 0, trail: 0 };
  const [ui, setUi] = useState({ step: 0, h: 0, pct: 100, armed: false, crashed: false, part: 0, far: null });
  const stage = useRef(), touch = useRef({ active: false, state: { thr: 0.5, yaw: 0, pitch: 0, roll: 0 } });
  const over = ui.step >= steps.length;
  const arm = () => {
    const f = S.current.sim; if (f.crashed) return;
    if (f.armed && !f.landed) return;
    f.arm(!f.armed); stage.current?.focus({ preventScroll: true });
  };
  const again = () => { const s = S.current; s.sim.reset(); s.step = 0; s.mem = {}; s.cam = null; setUi((u) => ({ ...u, step: 0, armed: false, crashed: false, part: 0 })); };
  useEffect(() => {
    const p = pilot(); p.touch = touch.current; p.keys.clear(); flying = true; p.onAction = (code) => { if (code === 'Space') arm(); };
    return () => { flying = false; p.onAction = null; p.touch = null; };
  }, []);
  const tick = (view, dt) => {
    const s = S.current, f = s.sim, st = view.stage; if (!view.outside) return;
    const cmd = pilot().read(dt, mode); if (!f.crashed) f.step(dt, { ...cmd, mode }, env || {});
    const step = steps[s.step];
    if (step && !f.crashed && step.done(f, s.mem, dt)) { s.step += 1; s.mem = {}; if (s.step === steps.length) onDone?.(); }
    view.holder.position.set(...f.pos); view.holder.quaternion.set(f.att[1], f.att[2], f.att[3], f.att[0]);
    view.model.rotors.forEach(({ mesh }, i) => { mesh.rotation.y += mesh.userData.spinDir * Math.min(f.rpm[i], 900) / 60 * 2 * Math.PI * dt * 0.4; });
    const p = view.holder.position, [bx, bz] = spin(f.yaw(), 3.2), want = new THREE.Vector3(p.x + bx, p.y + 1.25, p.z + bz);
    s.cam ||= want.clone(); s.cam.lerp(want, Math.min(1, dt * 3)); st.camera.position.copy(s.cam); st.camera.lookAt(p.x, p.y + 0.15, p.z);
    st.sun.position.set(p.x + 30, p.y + 60, p.z + 20); st.sun.target.position.copy(p);
    st.shadowBlob.position.set(p.x, 0.015, p.z); st.shadowBlob.scale.setScalar(view.span); st.shadowBlob.material.opacity = Math.max(0.12, 0.3 - p.y * 0.01);
    st.windSock.rotation.y = Math.atan2(-f.wind[2], f.wind[0]); st.windSock.rotation.z = -Math.max(0, 1 - Math.hypot(f.wind[0], f.wind[2]) / 8) * 1.2;
    if (targets && !s.hoops) { s.hoops = targets.map(([x, z]) => { const m = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.07, 10, 40), new THREE.MeshBasicMaterial({ color: 0xffffff })); m.position.set(x, 0.12, z); m.rotation.x = Math.PI / 2; const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 4, 6), m.material); pole.position.set(x, 2, z); const g = new THREE.Group(); g.add(m, pole); st.field.add(g); return { g, m }; }); s.clear = () => s.hoops?.forEach(({ g }) => st.field.remove(g)); }
    const live = step?.target; s.hoops?.forEach(({ m }, i) => m.material.color.set(i === live ? 0xff6a1a : 0xffffff));
    s.shown += dt;
    if (s.shown > 0.1) { s.shown = 0; const t = live != null ? targets[live] : step?.home && [0, 0]; setUi({ step: s.step, h: Math.max(0, f.pos[1] + f.footY), pct: Math.round(f.soc * 100), armed: f.armed, landed: f.landed, crashed: f.crashed, part: step?.progress?.(s.mem) || 0, far: t ? Math.hypot(t[0] - p.x, t[1] - p.z) : null, dir: t ? pointer(f, t) : 0, home: !!step?.home }); }
  };
  useEffect(() => () => S.current.clear?.(), []);
  const put = (patch) => { touch.current.active = true; Object.assign(touch.current.state, patch); };
  return {
    over, ui, step: steps[ui.step], again,
    view: html`<div class="fly" tabindex="-1" ref=${stage}>
      <${Drone3D} build=${build} field=${true} tick=${tick} alt="Practice flight over a grass field" />
      <div class="fly-top"><div class="fly-hud"><span>Height <b>${ui.h.toFixed(1)} m</b></span><span>Battery <b>${ui.pct}%</b></span>${ui.far != null && html`<span>${ui.home ? 'To the pad' : 'Next marker'} <b>${ui.far.toFixed(0)} m <i class="fly-dir" style=${{ transform: `rotate(${ui.dir}rad)` }}>↑</i></b></span>`}
      ${!over && !ui.crashed && html`<p class="fly-now">Now: <b>${steps[ui.step].text}</b></p>`}</div></div>
      ${ui.crashed && html`<div class="fly-crash"><b>That was a crash.</b><p>${crashText || 'It touched the ground too fast or too far from level. Only pixels were harmed.'}</p><${Btn} kind="go" onClick=${again}>Try again</${Btn}></div>`}
      <div class="fly-ctl"><${Stick} label="Climb and turn" axes=${['Climb', 'Turn']} onMove=${(x, y) => put({ yaw: x, thr: 0.5 + y / 2 })} />
        <${Btn} kind=${'arm' + (ui.armed ? '' : ' go')} onClick=${arm} disabled=${ui.crashed || (ui.armed && !ui.landed)}>${ui.armed ? 'Stop motors' : 'Start motors'}</${Btn}>
        <${Stick} label="Move" axes=${['Forward', 'Side']} onMove=${(x, y) => put({ roll: x, pitch: y })} /></div>
    </div>`,
    list: html`<ol class="goals">${steps.map((s, i) => html`<li class=${i < ui.step ? 'in' : i === ui.step ? 'now' : ''} aria-current=${i === ui.step ? 'step' : null}>${s.text}${i === ui.step && s.progress ? html`<i class="goal-bar"><b style=${{ width: Math.min(100, ui.part * 100) + '%' }}></b></i>` : ''}</li>`)}</ol>`,
  };
}
const pointer = (f, [x, z]) => { const y = f.yaw(), dx = x - f.pos[0], dz = z - f.pos[2], fwd = -Math.sin(y) * dx - Math.cos(y) * dz, right = Math.cos(y) * dx - Math.sin(y) * dz; return Math.atan2(right, fwd); };

export const height = (f) => f.pos[1] + f.footY;
export const START = { text: 'Start the motors', done: (f) => f.armed };
export const LAND = { text: 'Land gently and wait until it sits still', done: (f, m, dt) => { m.t = f.landed && height(f) < 0.08 ? (m.t || 0) + dt : 0; return m.t > 0.6; } };
export const STOP = { text: 'Stop the motors', done: (f) => !f.armed };
export const hold = (text, inside, secs, more) => ({ text, ...more, done: (f, m, dt) => { m.t = inside(f) ? (m.t || 0) + dt : Math.max(0, (m.t || 0) - dt * 2); m.p = m.t / secs; return m.t >= secs; }, progress: (m) => m.p || 0 });
export const Keys = () => html`<details class="keys" open><summary>Controls</summary><p><kbd>Space</kbd> starts and stops the motors. <kbd>W</kbd> <kbd>S</kbd> climb and sink. <kbd>A</kbd> <kbd>D</kbd> turn. The arrow keys move it. Or drag the two sticks, or plug in a game controller.</p></details>`;
export { Say };
