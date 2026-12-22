// Chapter 7: fly it.
import { html, useState, useDesign, useMemo, useStore, Btn, Say, Rounds } from '../ui.js';
import { Drone3D } from '../view3d.js';
import { TopView, PLACE } from '../topview.js';
import { Split, useLesson } from '../frame.js';
import { useFlight, START, LAND, STOP, hold, height, Keys } from '../flight.js';

const go = (label, ok, a, b) => [['Fly', ok, ok ? a : b], ['Stay on the ground', !ok, ok ? b : a]];
const PRE = [
  { focus: ['frame', 'gear'], q: 'A calm, dry morning in an open field. No airport nearby, and you checked the local rules.', options: go('', true, 'Yes. This is what a first flight should look like.', 'The weather, the place and the rules all check out. This one is a go.') },
  { focus: ['prop'], q: 'One propeller has a small chip on its edge.', options: go('', false, 'Right. A chipped propeller shakes the drone and can break apart at full speed. Swap it. They are cheap.', 'A chip throws off the balance, and the blade can break in the air. Change it first.') },
  { focus: ['battery'], q: 'The battery reads 3.6 volts per cell. It flew yesterday and was not charged.', options: go('', false, 'Right. That is nearly empty. A full cell reads 4.2 volts.', 'A full cell is 4.2 volts. At 3.6 there is very little left.') },
  { focus: ['here4', 'gpsmast'], q: 'You just plugged in the battery. The GPS is still searching for satellites.', options: go('', false, 'Right. Wait for the lock. The drone saves the take-off point as home, and without a lock it does not know where home is.', 'Without a lock, the drone cannot hold its place or find its way home. Give it a minute or two.') },
  { focus: ['rx'], q: 'The transmitter is on, the failsafe is tested, and the sticks move the right bars. A child runs toward the drone.', options: go('', false, 'Right. Motors off until everyone is well back. Keep bystanders far away and in front of you.', 'People always come first. Nobody should be anywhere near spinning propellers.') },
  { focus: null, q: 'Everyone stands well back. Fresh battery, GPS locked, propellers whole and tight, strap done up.', options: go('', true, 'Yes. Say it out loud: “Clear!”', 'Every item is checked. You are ready.') },
];
function Preflight() {
  const { finish } = useLesson(), { build } = useDesign(), [i, setI] = useState(0);
  return html`<${Split} stage=${html`<${Drone3D} build=${build} focus=${PRE[i].focus} turntable=${true} alt="Your finished drone" />`}>
    <p>Pilots decide before every flight whether to go at all. What would you do?</p>
    <${Rounds} noun="situation" rounds=${PRE} onShow=${(_, k) => setI(k)} onDone=${finish} />
  </${Split}>`;
}

function Props() {
  const { finish, done } = useLesson(), { a } = useDesign(), rows = a.rotors;
  const [on, setOn] = useState(() => Object.fromEntries(rows.map((q) => [q.n, done ? q.spin : null]))), [msg, setMsg] = useState(null);
  const flip = (n) => { setMsg(null); setOn({ ...on, [n]: on[n] === 'CCW' ? 'CW' : 'CCW' }); }, all = rows.every((q) => on[q.n]), good = rows.every((q) => on[q.n] === q.spin);
  const check = () => { const w = rows.filter((q) => on[q.n] !== q.spin); if (!w.length) { setMsg(['ok', 'Every blade pushes air down. Now tighten each one and check it by hand.']); if (!done) finish(); } else setMsg(['bad', `Look at the ${w.map(PLACE).join(' and the ')}. A propeller on the wrong motor pushes air up, and the drone flips as it takes off.`]); };
  return html`<${Split} flat stage=${html`<${TopView} a=${a} onPick=${flip} spins=${true} state=${(n) => ({ text: rows.find((q) => q.n === n).spin === 'CW' ? '↻' : '↺', spin: on[n], tone: on[n] ? (msg?.[0] === 'bad' && on[n] !== rows.find((q) => q.n === n).spin ? 'bad' : 'set') : '', label: on[n] ? (on[n] === 'CW' ? 'clockwise propeller' : 'counterclockwise propeller') : 'no propeller' })} /><p class="stage-tip">The small arrow is the motor’s direction. The big one is the propeller you fitted.</p>`}>
    <p>The battery is <b>unplugged</b>. You are at the field. At last, the propellers go on.</p>
    <p>Half of them are made to spin clockwise and half counterclockwise. Tap a motor to fit a propeller, and tap again to change it.</p>
    <${Btn} kind="go" onClick=${check} disabled=${!all}>Check my propellers</${Btn}>
    ${!all && html`<p class="soft">${rows.filter((q) => !on[q.n]).length} motors still need one.</p>`}
    ${msg && html`<${Say} tone=${msg[0]}>${msg[1]}</${Say}>`}
    ${good && done && html`<p class="soft">On most propellers, the side with writing faces up.</p>`}
  </${Split}>`;
}

const HOVER = [START, { text: 'Climb to about 2 metres', done: (f) => height(f) > 1.8 }, hold('Hover between 1 and 4 metres for 6 seconds', (f) => height(f) > 1 && height(f) < 4, 6), LAND, STOP];
function FlyPage({ intro, steps, after, ...opts }) {
  const { finish, done } = useLesson(), { build } = useStore(), fixed = useMemo(() => build, []);
  const f = useFlight({ build: fixed, steps, onDone: () => { if (!done) finish(); }, ...opts });
  return html`<${Split} stage=${f.view}>
    ${intro}
    ${f.list}
    ${f.over && html`<${Say} tone="ok">${after}</${Say}><${Btn} onClick=${f.again}>Fly it again</${Btn}>`}
    <${Keys} />
  </${Split}>`;
}
const Hover = () => html`<${FlyPage} steps=${HOVER} after="Up, still, down. That is a complete first flight." intro=${html`<p>This is <b>your drone</b>, with its real weight, motors and battery. The GPS holds it in place when you let go of the sticks.</p><p>Small movements. If you feel lost, let go.</p>`} />`;

const SQ = [[-5, -5], [5, -5], [5, -14], [-5, -14]];
const at = (i) => ({ text: ['Fly to the front left marker', 'Go across to the right', 'Go forward to the far marker', 'Go across to the left'][i], target: i, done: (f) => height(f) > 0.6 && Math.hypot(f.pos[0] - SQ[i][0], f.pos[2] - SQ[i][1]) < 1.6 });
const SQUARE = [START, { text: 'Climb to 2 metres', done: (f) => height(f) > 1.8 }, at(0), at(1), at(2), at(3), { text: 'Land anywhere safe', done: LAND.done }, STOP];
const Square = () => html`<${FlyPage} steps=${SQUARE} targets=${SQ} after="You can fly where you want and stop when you want. That is the core skill." intro=${html`<p>Visit the four markers in order. Use only the <b>right stick</b> to move and keep the nose pointing away from you.</p><p class="soft">Let go of the stick a little early. The drone needs a moment to stop.</p>`} />`;

const NOGPS = [START, { text: 'Climb to 2 metres', done: (f) => height(f) > 1.8 }, hold('Stay within 8 metres of the pad for 10 seconds', (f) => height(f) > 0.8 && Math.hypot(f.pos[0], f.pos[2]) < 8, 10, { home: true }), { text: 'Land anywhere safe', done: LAND.done }, STOP];
const NoGps = () => html`<${FlyPage} steps=${NOGPS} mode="althold" env=${{ wind_ms: 2.5, gust_ms: 1, windDir: 270 }} after="You held it against the wind yourself. If the GPS drops out one day, you will know what to do." intro=${html`<p>The GPS just dropped out, and there is a light wind. The drone still keeps its <b>height</b> and stays <b>level</b>, but now it drifts.</p><p>The arrow at the top points back to the pad. Lean gently that way to hold it there.</p>`} />`;

const TROUBLE = [
  { q: 'It flips over the moment it lifts off.', options: [['Low battery', false, 'A low battery makes it weak, but it would still rise level.'], ['Motors in the wrong order or a propeller on the wrong motor', true, 'Yes. The flight controller pushes the wrong side harder. Go back to the motor test.'], ['No GPS lock', false, 'Without GPS it drifts, but it stays upright.']] },
  { q: 'It hovers, but slowly turns by itself.', options: [['One motor is tilted on its arm', true, 'Yes. A twisted arm pushes sideways. Look along each arm and level the motors. Then check the compass.'], ['The payload is too heavy', false, 'Weight pulls down. It does not make the drone turn.'], ['The transmitter is too close', false, 'Distance to the transmitter does not turn it.']] },
  { q: 'With GPS on, it flies in growing circles instead of holding still.', options: [['The battery is loose', false, 'A loose battery shifts the balance. Growing circles point to a sensor.'], ['The compass is disturbed or badly calibrated', true, 'Yes. It thinks north is somewhere else, so every correction goes the wrong way. Switch to a mode without GPS and land. Then calibrate again, away from metal.'], ['The propellers are too big', false, 'That would overheat the motors.']] },
  { q: 'It sounds rough, and the video shakes like jelly.', options: [['A chipped or unbalanced propeller', true, 'Yes. Change the propellers first. It is the cheapest fix and usually the right one.'], ['Weak radio signal', false, 'That would trigger the failsafe. It would not shake the drone.'], ['The battery is too large', false, 'That makes it heavy and slow to climb. It does not make it shake.']] },
  { q: 'One motor is much hotter than the others after landing.', options: [['That is normal', false, 'All motors should feel about the same. One hot motor is a warning.'], ['That motor is working harder, or its bearing or screw is bad', true, 'Yes. Check for a screw touching the windings, a rough bearing and a battery sitting off-centre.'], ['The GPS is too close', false, 'The GPS has no effect on motor heat.']] },
];
const PARTS = [['prop'], ['frame', 'motor'], ['here4', 'gpsmast'], ['prop'], ['motor']];
function Trouble() {
  const { finish } = useLesson(), { build } = useDesign(), [i, setI] = useState(0);
  return html`<${Split} stage=${html`<${Drone3D} build=${build} focus=${PARTS[i]} turntable=${true} alt="Your drone" />`}>
    <p>Something will go wrong one day. Good builders read the symptom and know where to look. What is the likely cause?</p>
    <${Rounds} noun="problem" rounds=${TROUBLE} onShow=${(_, k) => setI(k)} onDone=${finish} />
  </${Split}>`;
}

export default {
  id: 'fly', title: 'Fly it', line: 'Go or no go, your first hover, and what to do when something is wrong.',
  lessons: [
    { id: 'preflight', title: 'Go or no go?', Body: Preflight, learned: 'You check the weather, the place, the people, the battery, the propellers and the GPS before every flight.', real: ['Rules vary by country. In the US, recreational flyers take a free safety test called TRUST, register drones of 250 g or more, keep the drone in sight and stay at or below 400 feet in uncontrolled airspace.', 'Take a friend along on the first day. One flies, one watches the surroundings.'], src: [['FAA rules for recreational flyers', 'https://www.faa.gov/uas/recreational_flyers'], ['ArduPilot tips for new pilots', 'https://ardupilot.org/copter/docs/ac_tipsfornewpilots.html']] },
    { id: 'props-on', title: 'Propellers on, at last', Body: Props, learned: 'Each propeller must match the direction of its motor, and the battery stays unplugged while you fit them.', real: ['Spin each propeller by hand. Nothing should touch it.', 'Then connect the battery, step back and wait for the GPS.'] },
    { id: 'first-hover', title: 'Your first hover', Body: Hover, learned: 'Take off, hover, land and stop the motors. Letting go of the sticks makes a GPS drone stop and wait.', real: ['On a real ArduPilot drone you arm by holding the left stick down and to the right for a few seconds.', 'Many instructors have you take off in Stabilize or AltHold first, because those modes do not depend on GPS. Practise both here.', 'Climb past knee height without waiting. Air bouncing off the ground makes a low hover wobbly.'], src: [['Arming the motors', 'https://ardupilot.org/copter/docs/arming_the_motors.html'], ['First flight', 'https://ardupilot.org/copter/docs/flying-arducopter.html']] },
    { id: 'square', title: 'Fly a square', Body: Square, learned: 'You can move in every direction, stop where you want and land.', real: ['When the nose points at you, left and right swap. Practise that later, high up and in a wide open space.', 'Land when the battery is at about 20 to 30 percent.'] },
    { id: 'no-gps', title: 'When the GPS drops out', Body: NoGps, learned: 'Without GPS a drone still balances and holds its height, but you have to stop it from drifting.', real: ['This mode is called AltHold in ArduPilot. Put it on a switch you can find without looking.'], src: [['Flight modes', 'https://ardupilot.org/copter/docs/flight-modes.html']] },
    { id: 'trouble', title: 'Read the symptoms', Body: Trouble, learned: 'You can go from a symptom to the part that most likely caused it.', real: ['Change one thing at a time, then test again.', 'The flight controller records every flight. Learn to download the log. It often names the problem.'] },
  ],
};
