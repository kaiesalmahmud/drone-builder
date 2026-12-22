// Chapter 2: meet the parts.
import { html, useState, Btn, Say } from '../ui.js';
import { Drone3D } from '../view3d.js';
import { Split, useLesson } from '../frame.js';
import { demoDrone } from './fly.js';

export const TOUR = [
  ['frame', 'Frame', 'The skeleton. It holds the motors apart and carries everything else.', 'Without it, nothing stays in line.'],
  ['motor', 'Motors', 'One at the end of each arm. They turn electricity into spin.', 'Each has three wires and no brushes to wear out.'],
  ['prop', 'Propellers', 'They turn spin into lift. Two spin clockwise and two spin counterclockwise.', 'The twists cancel, so the body does not spin.'],
  ['battery', 'Battery', 'The fuel tank. It is one of the heaviest things on board.', 'Drones use LiPo batteries, which are light for the energy they hold and need careful handling.'],
  ['pdb', 'Power board', 'Shares the battery’s power between the motors and measures how much is left.', 'It also makes the low voltage the electronics need.'],
  ['esc', 'Speed controllers', 'One for each motor. Each takes battery power and drives its motor at the speed it is told.', 'People call them ESCs, for electronic speed controllers.'],
  ['cube', 'Flight controller', 'The brain. It senses tilt, listens to you, and tells every speed controller what to do.', 'The arrow on it has to point to the front.'],
  ['here4', 'GPS and compass', 'Tells the brain where the drone is and which way it faces.', 'It sits on a mast, away from power wires that would disturb the compass.'],
  ['rx', 'Radio receiver', 'Listens to the transmitter in your hands and passes your stick movements to the brain.', 'If it loses your signal, the brain takes over and brings the drone home or lands it.'],
];
const name = (p) => TOUR.find(([k]) => k === p)?.[1];
const PLURAL = ['motor', 'prop', 'esc'], low = (p) => name(p).replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase()); // GPS keeps its capitals
const alias = (p) => ({ deck: 'frame', gear: 'frame', gpsmast: 'here4' }[p] || p);

function Tour() {
  const { finish, done } = useLesson(), { build } = demoDrone();
  const [sel, setSel] = useState('frame'), [seen, setSeen] = useState(done ? TOUR.map((t) => t[0]) : ['frame']);
  const pick = (raw) => { const p = alias(raw); if (!name(p)) return; setSel(p); if (!seen.includes(p)) { const s = [...seen, p]; setSeen(s); if (s.length === TOUR.length) finish(); } };
  const [, title, role, extra] = TOUR.find(([k]) => k === sel);
  return html`<${Split} stage=${html`<${Drone3D} build=${build} pad=${1.25} explode=${0.55} focus=${sel === 'frame' ? ['frame', 'gear', 'deck'] : [sel]} labels=${[sel]} onPick=${pick} alt=${'The drone spread apart, with the ' + title + ' picked out'} /><p class="stage-tip">Drag to turn the drone. Tap a part to pick it.</p>`}>
    <p>Nine kinds of part make a drone. Visit each one.</p>
    <div class="chips" role="group" aria-label="Parts">${TOUR.map(([k, n]) => html`<button type="button" key=${k} class=${'chip' + (k === sel ? ' on' : '') + (seen.includes(k) ? ' seen' : '')} aria-pressed=${k === sel} onClick=${() => pick(k)}>${n}</button>`)}</div>
    <div class="card" aria-live="polite"><h2>${title}</h2><p>${role}</p><p class="soft">${extra}</p></div>
    <p class="count">${seen.length} of ${TOUR.length} visited</p>
  </${Split}>`;
}

const CHAINS = [
  { title: 'Follow the power', tone: 'power', chain: ['battery', 'pdb', 'esc', 'motor', 'prop'], start: 'Power starts in the battery. Where does it go first?',
    says: ['', 'The power board splits it, one share for each corner.', 'The speed controllers decide how much each motor gets.', 'The motor turns it into spin.', 'The propeller turns spin into lift. That is the whole power path.'],
    wrong: { cube: 'The flight controller only sips a little power. The heavy current never goes through it.', rx: 'The receiver only handles commands.', here4: 'The GPS only sends information.' } },
  { title: 'Follow a command', tone: 'signal', chain: ['rx', 'cube', 'esc', 'motor'], start: 'You push a stick. The radio receiver hears it. What gets the message next?',
    says: ['', 'The brain combines your command with what its sensors feel.', 'It sends each speed controller its own order.', 'The motor changes speed and the drone moves. That is the whole command path.'],
    wrong: { battery: 'The battery supplies energy. It does not take orders.', pdb: 'The power board shares out power. Commands go another way.', here4: 'The GPS informs the brain. It does not receive your commands.' } },
];
function Paths() {
  const { finish, done } = useLesson(), { build } = demoDrone();
  const [c, setC] = useState(0), [n, setN] = useState(1), [msg, setMsg] = useState(null);
  const C = CHAINS[c], over = n === C.chain.length;
  const pick = (raw) => {
    const p = alias(raw); if (over || !name(p)) return;
    if (p === C.chain[n]) { setMsg(['ok', C.says[n]]); setN(n + 1); if (n + 1 === C.chain.length && c === 1 && !done) finish(); }
    else if (!C.chain.slice(0, n).includes(p)) setMsg(['bad', C.wrong[p] || (C.chain.includes(p) ? `Not the ${low(p)} yet. Something comes before.` : `The ${low(p)} ${PLURAL.includes(p) ? 'are' : 'is'} not on this path.`)]);
  };
  return html`<${Split} stage=${html`<${Drone3D} build=${build} pad=${1.25} explode=${0.55} focus=${C.chain.slice(0, n)} labels=${C.chain.slice(0, n)} onPick=${pick} alt=${'Parts reached so far: ' + C.chain.slice(0, n).map(name).join(', ')} />`}>
    <p>Two things travel through a drone. <b class="t-power">Power</b> does the work. <b class="t-signal">Signals</b> say what to do. Keep them apart in your mind and wiring gets easy.</p>
    <h2 class=${'t-' + C.tone}>${C.title}</h2>
    <ol class=${'chain ' + C.tone}>${C.chain.map((p, i) => html`<li key=${p} class=${i < n ? 'in' : ''}>${i < n ? name(p) : '?'}</li>`)}</ol>
    ${!over && html`<p class="task">${n === 1 ? C.start : 'And then?'}</p>`}
    <div class="chips" role="group" aria-label="Next part">${TOUR.filter(([k]) => k !== 'frame').map(([k, label]) => html`<button type="button" key=${k} class="chip" disabled=${C.chain.slice(0, n).includes(k)} onClick=${() => pick(k)}>${label}</button>`)}</div>
    ${msg && html`<${Say} tone=${msg[0]}>${msg[1]}</${Say}>`}
    ${over && c === 0 && html`<${Btn} kind="go" onClick=${() => { setC(1); setN(1); setMsg(null); }}>Now follow a command</${Btn}>`}
    ${over && c === 1 && html`<${Btn} onClick=${() => { setC(0); setN(1); setMsg(null); }}>Start over</${Btn}>`}
  </${Split}>`;
}

const FIND = [
  ['cube', 'It senses every tilt and decides all the motor speeds.'], ['esc', 'There is one per motor, and it carries the motor’s full current.'],
  ['here4', 'It has to sit far from the power wires, or it will point the wrong way.'], ['rx', 'It hears the transmitter in your hands.'],
  ['pdb', 'It measures how much battery is left.'], ['prop', 'Fit two of these on the wrong corners and the drone flips on take-off.'],
];
function Find() {
  const { finish, done } = useLesson(), { build } = demoDrone();
  const [i, setI] = useState(0), [msg, setMsg] = useState(null), [hit, setHit] = useState(false);
  const [want, clue] = FIND[i];
  const pick = (raw) => { if (hit) return; const p = alias(raw); if (!name(p)) return; if (p === want) { setHit(true); setMsg(['ok', `Yes, the ${low(p)}.`]); if (i === FIND.length - 1 && !done) finish(); } else setMsg(['bad', `${PLURAL.includes(p) ? 'Those are' : 'That is'} the ${low(p)}. ${TOUR.find((t) => t[0] === p)[2]}`]); };
  return html`<${Split} stage=${html`<${Drone3D} build=${build} pad=${1.25} explode=${0.55} focus=${hit ? [want] : null} labels=${hit ? [want] : []} onPick=${pick} alt="The drone spread apart. Pick the part that fits the clue." /><p class="stage-tip">Tap the part on the drone.</p>`}>
    <p>Can you find a part from the job it does? Tap it on the drone or choose its name.</p>
    <p class="count">Clue ${i + 1} of ${FIND.length}</p>
    <blockquote class="clue">${clue}</blockquote>
    <div class="chips" role="group" aria-label="Answers">${TOUR.map(([k, n]) => html`<button type="button" key=${k} class=${'chip' + (hit && k === want ? ' on' : '')} onClick=${() => pick(k)}>${n}</button>`)}</div>
    ${msg && html`<${Say} tone=${msg[0]}>${msg[1]}</${Say}>`}
    ${hit && i < FIND.length - 1 && html`<${Btn} kind="go" onClick=${() => { setI(i + 1); setHit(false); setMsg(null); }}>Next clue</${Btn}>`}
  </${Split}>`;
}

export default {
  id: 'parts', title: 'Meet the parts', line: 'Nine parts, what each one does and how they work together.',
  lessons: [
    { id: 'tour', title: 'Take a drone apart', Body: Tour, learned: 'You can name the nine parts of a drone and say what each one is for.', real: ['Parts look different from maker to maker, but every multirotor has these nine jobs. Some boards do two of them at once.'] },
    { id: 'paths', title: 'Power and signals', Body: Paths, learned: 'Power runs from the battery through the power board and speed controllers to the motors. Commands run from the receiver through the flight controller.', real: ['Power wires are thick because they carry tens of amps. Signal wires are thin.', 'A fault on the power side can start a fire. A fault on the signal side can make the drone do the wrong thing. You will check for both.'] },
    { id: 'find', title: 'Find it by its job', Body: Find, learned: 'You know the parts by what they do, which is how you will choose them next.' },
  ],
};
