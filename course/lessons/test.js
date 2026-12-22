// Chapter 6: test it, propellers off.
import { html, useState, useRef, useEffect, useDesign, Btn, Say, Rounds, Quiz } from '../ui.js';
import { Drone3D, THREE } from '../view3d.js';
import { TopView, PLACE } from '../topview.js';
import { Split, useLesson } from '../frame.js';
import { Stick } from '../sticks.js';
import { motorRows } from '../../js/assemble.js';

// ------------------------------------------------------------------ first power
const MeterFig = ({ read, note, probes = ['+', '−'], bulb }) => html`<svg class="fig wide" viewBox="0 0 480 220" role="img" aria-label=${bulb == null ? `Multimeter shows ${read}` : bulb ? 'The bulb glows bright' : 'The bulb stays dark'}>
  <rect x="24" y="96" width="150" height="86" rx="8" class="f-pcb" /><rect x="46" y="116" width="42" height="34" class="f-copper" /><rect x="110" y="116" width="42" height="34" class="f-copper" />
  <text x="67" y="172" text-anchor="middle" class="f-sym">+</text><text x="131" y="172" text-anchor="middle" class="f-sym">−</text>
  ${bulb == null ? html`<rect x="300" y="24" width="140" height="172" rx="14" class="f-body" /><rect x="316" y="40" width="108" height="50" rx="4" class="f-screen" /><text x="414" y="77" text-anchor="end" class="f-seg big">${read}</text><text x="370" y="110" text-anchor="middle" class="f-small">${note}</text><circle cx="370" cy="150" r="28" class="f-knob" /><path d="M370 150 V126" class="f-line" />
    <path d=${`M330 190 C240 230 ${probes[0] === '+' ? '60 60 67 130' : '150 40 131 130'}`} class="f-red" /><path d=${`M410 190 C260 260 ${probes[1] === '−' ? '180 60 131 130' : '60 40 67 130'}`} class="f-blk" />`
  : html`<path d="M67 130 V60 H300 M360 60 H452" class="f-red" /><path d="M131 130 V84 H452" class="f-blk" /><circle cx="330" cy="54" r="34" class=${bulb ? 'f-glow hot' : 'f-glow'} /><path d="M314 60 l8 -20 8 20 8 -20 8 20" class="f-line" /><text x="452" y="124" text-anchor="end" class="f-small dark">to the battery</text>`}
</svg>`;
const POWER = [
  { figure: html`<${MeterFig} read="0.0" note="beeping" />`, q: 'The meter is set to beep when two points touch. You put it across plus and minus, with no battery connected. It beeps and keeps beeping. What now?', options: [['Connect the battery anyway', false, 'A steady beep means plus and minus are joined. The battery would dump all its energy through that bridge.'], ['Look for a wire strand or solder bridge', true, 'Yes. Something joins plus and minus. Find it and clear it before anything else.']] },
  { figure: html`<${MeterFig} read="OL" note="one short beep, then quiet" />`, q: 'You cleaned up a stray strand and test again. One short beep, then silence, and the display shows OL. Good or bad?', options: [['Good, there is no short', true, 'Yes. OL means the meter finds no path. The short beep was the parts filling with a little charge.'], ['Bad, it should read zero', false, 'Zero would mean plus and minus are joined. OL is what you want here.']] },
  { figure: html`<${MeterFig} bulb=${true} />`, q: 'First battery connection, through the smoke stopper. The bulb glows bright and stays on. What do you do?', options: [['Unplug at once', true, 'Yes. The bulb is taking current that should not flow. Unplug, then hunt for the fault.'], ['Wait for it to warm up', false, 'A bulb that stays bright is the warning you built this tool for. Unplug.']] },
  { figure: html`<${MeterFig} bulb=${false} />`, q: 'You found a swapped wire and fixed it. This time the bulb flickers once and goes dark, and the flight controller lights up. Ready for the direct connection?', options: [['Yes, with the propellers still off', true, 'Yes. The bulb is dark, so only a trickle flows. Now you can connect the battery directly.'], ['No, the bulb should stay on', false, 'Dark is the good sign. A lit bulb means too much current.']] },
];
function FirstPower() {
  const { finish } = useLesson(), [fig, setFig] = useState(POWER[0].figure);
  return html`<${Split} flat stage=${fig}>
    <p>The most dangerous second of a build is the first battery connection. Two cheap checks take the risk out of it.</p>
    <${Rounds} noun="check" rounds=${POWER.map((r) => ({ ...r, figure: null }))} onShow=${(_, i) => setFig(POWER[i].figure)} onDone=${finish} />
  </${Split}>`;
}

// ------------------------------------------------------------------ teach it which way is down
const POSES = [['level', [0, -1, 0], 'Level'], ['left', [-1, 0, 0], 'On its left side'], ['right', [1, 0, 0], 'On its right side'], ['down', [0, 0, -1], 'Nose down'], ['up', [0, 0, 1], 'Nose up'], ['back', [0, 1, 0], 'Upside down']];
const V = (a) => new THREE.Vector3(...a);
function Level() {
  const { finish, done } = useLesson(), { build } = useDesign();
  const goal = useRef(new THREE.Quaternion()), now = useRef(new THREE.Quaternion());
  const [i, setI] = useState(done ? 6 : 0), [msg, setMsg] = useState(null), [, redraw] = useState(0);
  // which pose is it in? the body direction that points at the ground
  const down = V([0, -1, 0]).applyQuaternion(goal.current.clone().invert()), pose = POSES.reduce((b, p) => (V(p[1]).dot(down) > V(b[1]).dot(down) ? p : b));
  const turn = (axis, s) => { goal.current.premultiply(new THREE.Quaternion().setFromAxisAngle(V(axis), s * Math.PI / 2)); setMsg(null); redraw((n) => n + 1); };
  const save = () => {
    if (pose[0] !== POSES[i][0]) { setMsg(['bad', `It is ${pose[2].toLowerCase()} right now.`]); return; }
    setMsg(['ok', i === 5 ? 'All six positions saved.' : 'Saved.']); setI(i + 1); if (i === 5 && !done) finish();
  };
  const tick = (view, dt) => { now.current.slerp(goal.current, Math.min(1, dt * 7)); view.place(0, view.span * 0.75, 0, now.current); };
  return html`<${Split} stage=${html`<${Drone3D} build=${build} pad=${1.5} show=${['frame', 'gear', 'deck', 'motor', 'esc', 'pdb', 'cube', 'here4', 'gpsmast', 'rx', 'sik', 'cubeid', 'ruko', 'battery']} labels=${['here4']} tick=${tick} alt=${'The drone, ' + pose[2].toLowerCase()} /><p class="stage-tip">No propellers fitted</p>`}>
    <p>The flight controller feels gravity, but it does not know how it was bolted in. You show it all six sides, and it learns which way is down.</p>
    ${i < 6 ? html`<p class="task">The laptop asks for: <b>${POSES[i][2]}</b></p>` : html`<p class="task done"><b>Calibration complete.</b></p>`}
    <div class="pad4" role="group" aria-label="Turn the drone">
      <${Btn} onClick=${() => turn([1, 0, 0], -1)}>Tip nose down</${Btn}><${Btn} onClick=${() => turn([1, 0, 0], 1)}>Tip nose up</${Btn}>
      <${Btn} onClick=${() => turn([0, 0, 1], 1)}>Roll left</${Btn}><${Btn} onClick=${() => turn([0, 0, 1], -1)}>Roll right</${Btn}>
    </div>
    ${i < 6 && html`<${Btn} kind="go" onClick=${save}>Hold still and save</${Btn}>`}
    <p class="count">${i} of 6 saved</p>
    ${msg && html`<${Say} tone=${msg[0]}>${msg[1]}</${Say}>`}
    ${i >= 6 && html`<${Quiz} q="After this you turn the whole drone around slowly in every direction. What is that for?" options=${[['The compass', true, 'Yes. It learns the magnetic pull of the drone’s own parts so it can ignore it. Do it outdoors, away from cars and steel.'], ['The battery', false, 'The battery monitor is set with a multimeter reading.'], ['The motors', false, 'The motors are off for this whole step.']]} />`}
  </${Split}>`;
}

// ------------------------------------------------------------------ radio
const MOVES = [['thr', 1, 'Push the left stick up', 'Throttle. Up means climb.'], ['yaw', 1, 'Push the left stick right', 'Yaw. The nose turns right.'], ['pitch', 1, 'Push the right stick up', 'Pitch. The drone flies forward.'], ['roll', -1, 'Push the right stick left', 'Roll. The drone slides left.']];
const CH = [['roll', 'Roll'], ['pitch', 'Pitch'], ['thr', 'Throttle'], ['yaw', 'Yaw']];
function Radio() {
  const { finish, done } = useLesson(), [v, setV] = useState({ thr: 0, yaw: 0, pitch: 0, roll: 0 }), [i, setI] = useState(done ? 4 : 0), [msg, setMsg] = useState(null), [sig, setSig] = useState(true);
  const put = (patch) => {
    const n = { ...v, ...patch }; setV(n);
    if (i < 4 && n[MOVES[i][0]] * MOVES[i][1] > 0.75) { setMsg(['ok', MOVES[i][3]]); setI(i + 1); }
  };
  return html`<${Split} flat stage=${html`<div class="radio"><div class=${'tx' + (sig ? '' : ' off')}><${Stick} label="Left" axes=${['Throttle', 'Yaw']} onMove=${(x, y) => put({ yaw: x, thr: y })} /><${Stick} label="Right" axes=${['Pitch', 'Roll']} onMove=${(x, y) => put({ roll: x, pitch: y })} /></div>
      <div class="bars"><h2>What the flight controller hears</h2>${CH.map(([k, n]) => html`<div class="chan"><span>${n}</span><i><b style=${{ left: (sig ? (v[k] + 1) * 50 : 50) + '%' }}></b></i></div>`)}${!sig && html`<p class="t-bad">No signal</p>`}</div></div>`}>
    <p>Two sticks control everything. Drag them and watch the bars move.</p>
    ${i < 4 ? html`<p class="task"><b>${MOVES[i][2]}.</b></p>` : html`<p class="task done"><b>All four directions work.</b></p>`}
    ${msg && html`<${Say} tone=${msg[0]}>${msg[1]}</${Say}>`}
    ${i >= 4 && html`<h2>Now lose the signal</h2><p>Your transmitter battery dies while the drone is 80 metres away. You choose the drone’s answer now, on the ground.</p>
      <${Quiz} q="What should it do?" onRight=${() => { setSig(false); finish(); }} options=${[['Keep flying the way it was going', false, 'It would fly away until the battery is empty. This has happened to many people.'], ['Stop the motors', false, 'It would drop like a stone on whatever is below.'], ['Come home and land by itself', true, 'Yes. This setting is called a failsafe. Set it to return to launch, or to land if you have no GPS. Test it on the ground by switching the transmitter off.']]} />`}
  </${Split}>`;
}

// ------------------------------------------------------------------ motor test
function MotorTest() {
  const { finish, done } = useLesson(), { a } = useDesign(), rows = [...motorRows(a).rows].sort((x, y) => (x.test < y.test ? -1 : 1)), N = rows.length;
  // two faults hidden in the build: the second and third test positions have swapped leads, the last one spins backward
  const [swap, setSwap] = useState(!done), [rev, setRev] = useState(!done), [i, setI] = useState(done ? N : 0), [run, setRun] = useState(null), [msg, setMsg] = useState(null);
  const b = rows[1].n, c = rows[2].n, last = rows[N - 1].n, other = (n) => (n === 'CW' ? 'CCW' : 'CW');
  const actual = (r) => { const n = swap && r.n === b ? c : swap && r.n === c ? b : r.n; const q = rows.find((x) => x.n === n); return { n, spin: rev && n === last ? other(q.spin) : q.spin }; };
  const cur = rows[i], q = (n) => a.rotors.find((x) => x.n === n), dir = (s) => (s === 'CW' ? 'clockwise' : 'counterclockwise');
  const act = run ? actual(run) : null;
  const test = () => { setRun(cur); setMsg(null); };
  const judge = (say) => {
    const x = actual(cur), truth = x.n !== cur.n ? 'corner' : x.spin !== cur.spin ? 'way' : 'ok';
    if (say !== truth) { setMsg(['bad', truth === 'ok' ? 'This one is correct. Compare the corner and the arrow with what it should do.' : truth === 'corner' ? 'Look again. Which corner is spinning?' : 'The corner is right. Now check the arrow.']); return; }
    setRun(null);
    if (truth === 'corner') { setSwap(false); setMsg(['ok', 'You swap the two signal leads on the flight controller. Run the test again.']); return; }
    if (truth === 'way') { setRev(false); setMsg(['ok', 'You swap two of that motor’s three wires. Run the test again.']); return; }
    setMsg(['ok', `Motor ${cur.test} is right.`]); setI(i + 1); if (i + 1 === N && !done) finish();
  };
  return html`<${Split} flat stage=${html`<${TopView} a=${a} discs=${false} label="Motor test, seen from above" state=${(n) => (act?.n === n ? { text: '', tone: 'hot', spin: act.spin } : { spin: null, text: '' })} /><p class="stage-tip">No propellers fitted. A bit of tape on the motor shows its direction.</p>`}>
    <p>The laptop spins one motor at a time. Test A is the ${cur || rows[0] ? PLACE(q(rows[0].n)) : ''} motor, and the letters go around <b>clockwise</b>. Someone wired this drone in a hurry. Find what is wrong.</p>
    ${cur ? html`<div class="card"><h2>Test ${cur.test}</h2><p>Should spin: <b>${PLACE(q(cur.n))}, ${dir(cur.spin)}</b>.</p>
      ${!run ? html`<${Btn} kind="go" onClick=${test}>Spin motor ${cur.test}</${Btn}>` : html`<p>What do you see?</p><div class="stack"><${Btn} onClick=${() => judge('ok')}>Right corner, right way</${Btn}><${Btn} onClick=${() => judge('corner')}>Wrong corner is spinning</${Btn}><${Btn} onClick=${() => judge('way')}>Right corner, but backward</${Btn}></div>`}</div>`
    : html`<p class="task done"><b>All ${N} motors pass.</b> You found two faults that would have flipped the drone on its first take-off.</p>`}
    ${msg && html`<${Say} tone=${msg[0]}>${msg[1]}</${Say}>`}
    ${!cur && html`<${Btn} onClick=${() => { setSwap(true); setRev(true); setI(0); setMsg(null); setRun(null); }}>Break it and test again</${Btn}>`}
  </${Split}>`;
}

export default {
  id: 'test', title: 'Test it', line: 'Safe first power, sensors, radio and motors. No propellers yet.',
  lessons: [
    { id: 'first-power', title: 'The first power-up', Body: FirstPower, learned: 'Check for a short with a multimeter, then connect the battery through a smoke stopper.', real: ['Set the meter to the symbol that looks like a sound wave. Touch the probes together first, to hear what a short sounds like.', 'If you smell or see smoke, unplug the battery and carry nothing. Move away from a battery that swells or hisses.'] },
    { id: 'sensors', title: 'Teach it which way is down', Body: Level, learned: 'The flight controller learns its own position from six poses. The compass is learned by turning the drone in every direction.', real: ['Do this in Mission Planner or QGroundControl, free programs for your computer, over USB. First load the flight software and choose your frame type.', 'Hold each pose still, and press the key only when the drone does not move.'], src: [['ArduPilot setup in order', 'https://ardupilot.org/copter/docs/configuring-hardware.html'], ['Accelerometer calibration', 'https://ardupilot.org/copter/docs/common-accelerometer-calibration.html'], ['Compass calibration', 'https://ardupilot.org/copter/docs/common-compass-calibration-in-mission-planner.html']] },
    { id: 'radio', title: 'Sticks and failsafe', Body: Radio, learned: 'The left stick climbs and turns. The right stick moves the drone. A failsafe decides what happens when the signal is lost.', real: ['This is Mode 2, the most common layout. In Mode 1 the throttle is on the right stick. Ask which one your transmitter uses.', 'Set a second failsafe for low battery.'], src: [['Radio calibration', 'https://ardupilot.org/copter/docs/common-radio-control-calibration.html'], ['Radio failsafe', 'https://ardupilot.org/copter/docs/radio-failsafe.html'], ['Battery failsafe', 'https://ardupilot.org/copter/docs/failsafe-battery.html']] },
    { id: 'motor-test', title: 'Find the two motor faults', Body: MotorTest, learned: 'Every motor must spin on the right corner and in the right direction. You can find both faults and fix them.', real: ['Take the propellers off, even if you are sure. Run the test at low throttle, around 5 to 10 percent.', 'Let the speed controllers learn the throttle range first, if yours need it.'], src: [['Motor test', 'https://ardupilot.org/copter/docs/connect-escs-and-motors.html'], ['Speed controller calibration', 'https://ardupilot.org/copter/docs/esc-calibration.html']] },
  ],
};
