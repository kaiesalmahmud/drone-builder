// Chapter 1: how drones fly.
import { html, useState, useRef, useFrame, useEffect, useDesign, Btn, Say, Meter, Quiz } from '../ui.js';
import { Drone3D, THREE } from '../view3d.js';
import { TopView } from '../topview.js';
import { Split, useLesson } from '../frame.js';
import { Plot } from '../plot.js';
import { SETS } from '../data.js';
import { evaluate } from '../model.js';

const G = 9.81;
let demo, curve; // chapters 1 and 2 use the starter drone, whatever the learner designs later
export const demoDrone = () => (demo ||= (() => { const build = SETS.x500(); return { build, ...evaluate(build) }; })());

// Total lift in kilograms at each throttle setting, from the motor's test data.
const liftCurve = () => (curve ||= (() => { const { a } = demoDrone(); return Array.from({ length: 51 }, (_, i) => [i * 2, i ? a.unit.at(i / 50, a.r.pack.vNom).thrust_g * a.rotors.length / 1000 : 0]); })());

function Lift() {
  const { finish, done } = useLesson(), { build, a, m } = demoDrone();
  const [thr, setThr] = useState(0), [held, setHeld] = useState(0);
  const sim = useRef({ y: 0, v: 0, held: 0 }), T = useRef(0);
  const liftKg = a.unit.at(thr / 100, a.r.pack.vNom).thrust_g * a.rotors.length / 1000;
  T.current = thr ? liftKg : 0;
  const ratio = T.current / m.kg, hovering = Math.abs(ratio - 1) < 0.035;
  const tick = (view, dt) => {
    const s = sim.current, r = T.current / m.kg, near = Math.abs(r - 1) < 0.035;
    s.v += ((near ? 0 : (r - 1) * G * 0.35) - s.v * 1.6) * dt;
    s.y = Math.max(0, Math.min(0.5, s.y + s.v * dt)); if (s.y <= 0 || s.y >= 0.5) s.v = 0;
    view.place(0, s.y, 0); view.thrust(a.rotors.map(() => (thr ? r * 0.45 : 0)));
    if (near && s.y > 0.12) { s.held += dt; if (s.held > 2 && !done) finish(); } else s.held = 0;
    const h = Math.min(2, Math.floor(s.held * 2) / 2); if (h !== held) setHeld(h);
  };
  return html`<${Split} about=${a} stage=${html`<${Drone3D} build=${build} pad=${1.55} spin=${thr ? 0.35 + thr / 100 : 0} tick=${tick} alt="The drone rises when lift is greater than weight" />
      <div class="stage-foot"><${Meter} label="Lift from four propellers" value=${T.current} max=${m.liftKg} text=${T.current.toFixed(1) + ' kg'} lo=${m.kg * 0.965} hi=${m.kg * 1.035} /></div>`}>
    <p>A propeller is a spinning wing. It throws air down, and the air pushes back up. That push is <b>lift</b>.</p>
    <p>This drone weighs <b>${m.kg.toFixed(1)} kg</b>. Raise the throttle until it leaves the ground, then find the setting where it stays at one height.</p>
    <label class="slider"><span>Throttle</span><input type="range" min="0" max="100" value=${thr} onInput=${(e) => setThr(+e.target.value)} /><output>${thr}%</output></label>
    <div class="row"><${Btn} onClick=${() => setThr(Math.max(0, thr - 1))} aria-label="Lower the throttle by one percent">− 1%</${Btn}><${Btn} onClick=${() => setThr(Math.min(100, thr + 1))} aria-label="Raise the throttle by one percent">+ 1%</${Btn}></div>
    <${Plot} alt=${`Lift against throttle. At ${thr}% the lift is ${T.current.toFixed(1)} kilograms and the drone weighs ${m.kg.toFixed(1)}.`} height=${200} series=${[{ points: liftCurve() }]} xLabel="Throttle (%)" yLabel="Lift (kg)" xMin=${0} xMax=${100} markers=${[{ y: m.kg, label: 'weight ' + m.kg.toFixed(1) + ' kg', color: '#14212e' }]} point=${thr ? { x: thr } : null} />
    <${Say} tone=${hovering && held >= 2 ? 'ok' : ''}>${!thr ? 'The motors are off.' : hovering ? (sim.current.y > 0.12 || held ? (held >= 2 ? 'Hovering. Lift and weight are equal.' : 'Hovering. Hold it there.') : 'Lift matches weight, but it is still on the ground. Climb a little first.') : ratio < 1 ? (sim.current.y > 0.02 ? 'Less lift than weight. It sinks.' : 'Not enough lift to leave the ground.') : 'More lift than weight. It climbs.'}</${Say}>
  </${Split}>`;
}

// Each motor adds lift on its own corner, and its propeller twists the body the other way.
function moveFrom(fast, rotors) {
  let fwd = 0, right = 0, turn = 0;
  for (const q of rotors) if (fast.includes(q.n)) { fwd += Math.sign(q.z); right -= Math.sign(q.x); turn += q.spin === 'CW' ? -1 : 1; }
  return { fwd, right, turn };
}
const describe = ({ fwd, right, turn }, n) => {
  if (!n) return 'All four motors are at hover speed. It stays where it is.';
  if (n === 4) return 'All four sped up together. It goes straight up.';
  const f = fwd > 1 ? 'forward' : fwd < -1 ? 'backward' : '', s = right > 1 ? 'right' : right < -1 ? 'left' : '';
  if (f || s) return `It leans and slides ${f || s}.`;
  if (Math.abs(turn) > 1) return `It stays level and turns ${turn > 0 ? 'right' : 'left'}.`;
  return 'It leans toward one corner and starts to turn as well. Pilots rarely want that. Try two motors.';
};
const TASKS = [['fwd', 1, 'Make it fly forward', 'Lift the tail. Which two motors are at the back?'], ['right', 1, 'Make it slide right', 'Lift the left side.'], ['turn', 1, 'Make it turn right on the spot', 'Look at the arrows. Speed up the two propellers that spin counterclockwise, and the body twists the other way.']];
function Steer() {
  const { finish, done } = useLesson(), { build, a } = demoDrone();
  const [fast, setFast] = useState([]), [task, setTask] = useState(done ? 3 : 0), [hint, setHint] = useState(false);
  const mv = moveFrom(fast, a.rotors), st = useRef({ p: 0, r: 0, yaw: 0, x: 0, z: 0 });
  const pick = (n) => {
    const f = fast.includes(n) ? fast.filter((x) => x !== n) : [...fast, n]; setFast(f);
    const v = moveFrom(f, a.rotors);
    if (task < 3 && f.length === 2 && v[TASKS[task][0]] === 2) { setHint(false); setTask(task + 1); if (task === 2) finish(); }
  };
  const live = useRef(); live.current = fast.length === 4 ? { fwd: 0, right: 0, turn: 0, up: 1 } : mv;
  const tick = (view, dt) => {
    const s = st.current, v = live.current, k = Math.min(1, dt * 4);
    s.p += (v.fwd * 0.14 - s.p) * k; s.r += (v.right * 0.14 - s.r) * k; s.yaw -= (Math.abs(v.turn) > 1 ? v.turn : 0) * 0.45 * dt; s.up = (s.up || 0) + ((v.up ? 0.5 : 0.25) - (s.up || 0)) * k;
    // it slides the way it leans, whichever way the nose points by now
    const sin = Math.sin(s.yaw), cos = Math.cos(s.yaw);
    s.z += ((-v.fwd * cos - v.right * sin) * 0.22 - s.z) * dt * 1.2; s.x += ((v.right * cos - v.fwd * sin) * 0.22 - s.x) * dt * 1.2;
    view.place(s.x, s.up, s.z, new THREE.Quaternion().setFromEuler(new THREE.Euler(-s.p, s.yaw, -s.r, 'YXZ')));
    view.thrust(a.rotors.map((q) => (fast.includes(q.n) ? 0.75 : 0.35)));
  };
  return html`<${Split} stage=${html`<${Drone3D} build=${build} pad=${1.6} spin=${a.rotors.map((q) => (fast.includes(q.n) ? 1 : 0.5))} tick=${tick} alt="The drone leans the way you steer" />`}>
    <p>A drone has no rudder and no steering wheel. It moves by changing how fast each motor spins.</p>
    ${task < 3 ? html`<p class="task"><b>${TASKS[task][2]}.</b> Tap the motors that should speed up.</p>` : html`<p class="task done"><b>Forward, sideways and turning, all done.</b> Keep experimenting.</p>`}
    <${TopView} a=${a} onPick=${pick} state=${(n) => ({ tone: fast.includes(n) ? 'hot' : '', text: fast.includes(n) ? '+' : '', pressed: fast.includes(n), label: fast.includes(n) ? 'sped up' : 'hover speed' })} />
    <${Say}>${describe(mv, fast.length)}</${Say}>
    <div class="row"><${Btn} onClick=${() => setFast([])} disabled=${!fast.length}>Back to hover</${Btn}>${task < 3 && html`<${Btn} onClick=${() => setHint(true)}>Give me a hint</${Btn}>`}</div>
    ${hint && task < 3 && html`<${Say} tone="hint">${TASKS[task][3]}</${Say}>`}
  </${Split}>`;
}

function Balance() {
  const { finish, done } = useLesson();
  const [fc, setFc] = useState(false), [run, setRun] = useState('ready'), [best, setBest] = useState(0), [pokes, setPokes] = useState(0);
  const s = useRef({ th: 0, w: 0, u: 0, t: 0, gust: 0 }), [, draw] = useState(0), hold = useRef(0), log = useRef([]);
  const start = () => { s.current = { th: 0.02, w: 0, u: 0, t: 0, gust: 0 }; log.current = []; hold.current = 0; setRun('go'); }; // the button held when it fell is gone from the page and never reports its release
  useEffect(() => {
    const dn = (e) => { const d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0; if (d && !e.target.matches('input')) { if (!e.repeat) hold.current = d; e.preventDefault(); } };
    const up = (e) => { if (e.key.startsWith('Arrow')) hold.current = 0; };
    addEventListener('keydown', dn); addEventListener('keyup', up); return () => { removeEventListener('keydown', dn); removeEventListener('keyup', up); };
  }, []);
  useFrame((dt) => {
    if (run !== 'go') return; const x = s.current; x.t += dt;
    x.gust += (-x.gust * 1.5 + (Math.random() - 0.5) * 26) * dt * 3;
    // The controller answers in milliseconds. A thumb is slower and only knows left and right.
    const want = fc ? -34 * x.th - 9 * x.w : hold.current * 7;
    x.u += (want - x.u) * Math.min(1, dt * (fc ? 30 : 7));
    x.w += (x.u + x.gust + (fc ? 0 : 2.2 * Math.sin(x.th))) * dt; x.th += x.w * dt;
    if (!fc && Math.abs(x.th) > 1.2) { setBest(Math.max(best, x.t)); setRun('fell'); }
    if (!fc && x.t > 12) { setBest(12); setRun('held'); }
    log.current.push([x.t, x.th * 57.3]); while (log.current[0][0] < x.t - 10) log.current.shift();
    draw((n) => n + 1);
  });
  const x = s.current, deg = x.th * 57.3, L = Math.max(4, Math.min(56, 30 + x.u * 1.6)), Rr = Math.max(4, Math.min(56, 30 - x.u * 1.6));
  const poke = () => { x.w += (Math.random() > 0.5 ? 1 : -1) * 4.5; const n = pokes + 1; setPokes(n); if (n >= 3 && !done) finish(); };
  const push = (d) => ({ onPointerDown: (e) => { e.preventDefault(); hold.current = d; }, onPointerUp: () => { hold.current = 0; }, onPointerLeave: () => { hold.current = 0; }, onPointerCancel: () => { hold.current = 0; } });
  return html`<${Split} flat stage=${html`<svg class="balance" viewBox="-160 -110 320 220" role="img" aria-label=${`Drone seen from behind, tilted ${Math.round(deg)} degrees`}>
      <line x1="-150" x2="150" y1="0" y2="0" class="bal-level" /><text x="-150" y="-6" class="bal-t">level</text>
      <g transform=${`rotate(${deg})`}>
        <line x1="-90" x2="90" y1="0" y2="0" class="bal-arm" /><rect x="-26" y="-13" width="52" height="26" rx="5" class="bal-body" /><path d="M-20 13 L-34 44 M20 13 L34 44" class="bal-leg" />
        ${[[-90, L], [90, Rr]].map(([px, len]) => html`<g><rect x=${px - 8} y="-14" width="16" height="16" rx="2" class="bal-motor" /><ellipse cx=${px} cy="-18" rx="38" ry="4" class="bal-prop" /><path d=${`M${px} -26 V${-26 - len} m-6 8 l6 -9 l6 9`} class="bal-up" /></g>`)}
      </g></svg><div class="plot-wide"><${Plot} alt="Tilt over the last ten seconds" height=${170} series=${[{ points: log.current.length > 1 ? log.current : [[0, 0], [0.001, 0]], width: 1.75 }]} xLabel="Time (s)" yLabel="Tilt (°)" xMin=${Math.max(0, x.t - 10)} xMax=${Math.max(10, x.t)} yLeft=${[-45, 45]} markers=${[{ y: 0, label: 'level', color: '#1d7a4c' }]} /></div>`}>
    <p>Air is never still. Every gust tips the drone, and nothing pulls it back upright. Someone has to correct it, all the time.</p>
    ${!fc ? html`
      <p class="task"><b>Try it yourself.</b> Hold a button to push that side down. Use the arrow keys if you have a keyboard.</p>
      ${run === 'go' ? html`<div class="row hold"><button class="btn big" ...${push(-1)}>Tip left</button><button class="btn big" ...${push(1)}>Tip right</button></div><${Say}>${x.t.toFixed(0)} seconds</${Say}>`
      : html`<${Say} tone=${run === 'held' ? 'ok' : ''}>${run === 'fell' ? `It flipped after ${x.t.toFixed(0)} seconds.${best > x.t + 0.5 ? ` Your best is ${best.toFixed(0)}.` : ''} That is normal. People are too slow for this job.` : run === 'held' ? 'Twelve seconds! Now imagine doing that in every direction at once.' : 'How long can you keep it level?'}</${Say}>
        <div class="row"><${Btn} kind=${run === 'ready' ? 'go' : ''} onClick=${start}>${run === 'ready' ? 'Start' : 'Try again'}</${Btn}><${Btn} kind=${run === 'ready' ? '' : 'go'} onClick=${() => { setFc(true); start(); }}>Let the flight controller do it</${Btn}></div>`}`
    : html`<p class="task"><b>The flight controller is on.</b> It measures the tilt hundreds of times a second and changes the motor speeds before you would notice. Push the drone three times.</p>
      <div class="row"><${Btn} kind="go" onClick=${poke}>Push it</${Btn}><${Btn} onClick=${() => { setFc(false); setRun('ready'); }}>Fly it by hand again</${Btn}></div>
      <${Say} tone=${pokes >= 3 ? 'ok' : ''}>${pokes ? `Pushed ${pokes} ${pokes === 1 ? 'time' : 'times'}. It levels itself each time. Watch the two arrows.` : 'Watch the two arrows as it corrects.'}</${Say}>
      ${pokes >= 3 && html`<${Quiz} q="You let go of the sticks. What keeps the drone level?" options=${[
        ['The flight controller', true, 'Yes. You say where to go. It handles the balance.'], ['The weight of the battery', false, 'A low weight does not level a drone in flight. Something has to change the motor speeds.'], ['The GPS', false, 'GPS tells it where it is, which helps it hold a spot. Tilt comes from motion sensors inside the flight controller.']]} />`}`}
  </${Split}>`;
}

export default {
  id: 'how', title: 'How drones fly', line: 'Lift, steering and balance.',
  lessons: [
    { id: 'lift', title: 'Push air down, go up', Body: Lift, learned: 'A drone hovers when its lift equals its weight. More lift makes it climb, less makes it sink.',
      real: ['A good drone hovers at about half throttle. The other half is there for climbing, turning and wind.', 'Every gram you add has to be held up by the motors for the whole flight.'] },
    { id: 'steer', title: 'Steer with motor speed', Body: Steer, learned: 'Speed up the motors on one side and the drone leans the other way and slides. Speed up two that spin the same way and it turns.',
      real: ['You never control single motors. You move a stick, and the flight controller works out the four speeds.', 'This is why each motor has to be on the right corner and spin the right way. You will test both in chapter 6.'] },
    { id: 'balance', title: 'Why it needs a brain', Body: Balance, learned: 'A drone cannot balance by itself. The flight controller corrects its tilt hundreds of times a second.',
      real: ['The flight controller relies on tiny motion sensors. Vibration and a crooked mount both confuse them, so how you fit it matters.'] },
  ],
};
