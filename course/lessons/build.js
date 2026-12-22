// Chapter 4: put it together.
import { html, useState, useDesign, Btn, Say, Rounds } from '../ui.js';
import { Drone3D } from '../view3d.js';
import { Split, useLesson } from '../frame.js';

// ------------------------------------------------------------------ tools
const Tool = ({ kind }) => html`<svg class="fig" viewBox="0 0 240 120" aria-hidden="true">${{
  meter: html`<rect x="80" y="8" width="80" height="104" rx="10" class="f-body" /><rect x="91" y="18" width="58" height="28" rx="3" class="f-screen" /><text x="143" y="39" text-anchor="end" class="f-seg">0.00</text><circle cx="120" cy="76" r="20" class="f-knob" /><path d="M120 76 V60" class="f-line" /><path d="M95 108 C40 118 30 90 26 40" class="f-red" /><path d="M145 108 C200 118 210 90 214 40" class="f-blk" />`,
  iron: html`<path d="M28 84 L120 60 L126 74 L36 100 Z" class="f-orange" /><path d="M120 62 L176 47 L180 59 L126 74 Z" class="f-metal" /><path d="M176 48 L214 40 L180 59 Z" class="f-copper" /><path d="M206 30 q6 -8 0 -16 m-12 18 q6 -8 0 -16" class="f-line soft" />`,
  hex: html`<path d="M60 30 H190 V42 H72 V100 H60 Z" class="f-metal" /><path d="M176 18 l14 -8 14 8 v16 l-14 8 -14 -8 z" transform="translate(14 14)" class="f-body" />`,
  smoke: html`<path d="M10 60 H70 M170 60 H230" class="f-red" /><path d="M10 74 H230" class="f-blk" /><circle cx="120" cy="52" r="26" class="f-glow" /><path d="M108 56 l6 -14 6 14 6 -14 6 14" class="f-line" /><rect x="106" y="76" width="28" height="18" rx="3" class="f-metal" />`,
  bag: html`<path d="M60 30 H180 V104 H60 Z" class="f-body" /><path d="M60 30 L120 56 L180 30" class="f-line" /><path d="M120 66 q14 14 0 28 q-14 -14 0 -28" class="f-orange" />`,
}[kind]}</svg>`;
const t = (kind, q, right, wrongs) => ({ figure: html`<${Tool} kind=${kind} />`, q, options: [wrongs[0], right, wrongs[1]].map(([l, e, ok]) => [l, !!ok, e]) });
const TOOL_ROUNDS = [
  t('meter', 'A multimeter. What will you use it for first?', ['Checking that plus and minus are not touching', 'Yes. One wire bridge between plus and minus can start a fire, so you check before any battery goes near the drone.', 1], [['Tightening screws', 'It measures. It has no grip.'], ['Charging the battery', 'It measures voltage but cannot charge anything.']]),
  t('iron', 'A soldering iron. What does it do?', ['Joins thick power wires to the board with melted metal', 'Yes. Twisted or taped power wires get hot and shake loose. Solder holds and conducts.', 1], [['Cuts carbon fibre', 'Never do that. Carbon dust is harmful, and it conducts electricity.'], ['Dries threadlocker', 'Threadlocker sets by itself between metal threads.']]),
  t('smoke', 'A smoke stopper, a test lead with a bulb or fuse in it. When do you use it?', ['The first time you connect a battery', 'Yes. If something is wired wrong, the bulb lights up and takes the current that would have burned your parts.', 1], [['On every flight', 'It would starve the motors. It is only for testing.'], ['When the motors get hot', 'Then you land and find out why.']]),
  t('bag', 'A fireproof bag. When does the battery go in it?', ['Every time it charges', 'Yes. Charge in the bag, on something that cannot burn, and stay in the room.', 1], [['While flying', 'In the air it needs a strap that holds it tight.'], ['Never, bags are for show', 'LiPo batteries can catch fire when they are damaged or charged wrongly.']]),
  t('hex', 'Hex drivers and blue threadlocker. Why the threadlocker?', ['Motors shake screws loose', 'Yes. Use the blue kind on metal screws that go into metal. Keep it off plastic, which it can crack.', 1], [['To make screws waterproof', 'That is not its job.'], ['To glue parts forever', 'Blue threadlocker still lets you undo the screw with a hand tool.']]),
];
function Tools() {
  const { finish } = useLesson(), [fig, setFig] = useState(TOOL_ROUNDS[0].figure);
  return html`<${Split} flat stage=${fig}>
    <p>Five tools prevent most beginner accidents. For each one, choose what it is for.</p>
    <${Rounds} noun="tool" rounds=${TOOL_ROUNDS.map((r) => ({ ...r, figure: null }))} onShow=${(_, i) => setFig(TOOL_ROUNDS[i].figure)} onDone=${finish} />
    <div class="card warn"><h2>One rule for the whole build</h2><p><b>The propellers stay off</b> until you are standing in the field, ready to fly.</p></div>
  </${Split}>`;
}

// ------------------------------------------------------------------ assembly order
const ORDER = [
  { id: 'frame', name: 'Lower frame and legs', show: ['frame', 'gear'], say: 'Everything bolts to this. Check that the arms lock without wobble.', },
  { id: 'pdb', name: 'Power board', show: ['pdb'], say: 'It goes in the middle, so the wires to each corner are short.', early: 'It needs a frame to sit on.' },
  { id: 'esc', name: 'Speed controllers', show: ['esc'], say: 'One toward each arm, where air can cool them. Solder or plug their power leads into the board now, while you can still reach.', early: 'They connect to the power board. Fit that first.' },
  { id: 'motor', name: 'Motors', show: ['motor'], say: 'Turn each one by hand after fitting. It should spin freely with no scraping.', early: 'Their wires run back to the speed controllers. Fit those first.' },
  { id: 'cube', name: 'Flight controller', show: ['cube'], say: 'At the centre, arrow to the front, on soft pads that soak up vibration.', early: 'It sits above the power wiring. Finish the heavy wiring underneath first.' },
  { id: 'radio', name: 'Receiver and small radios', show: ['rx', 'sik', 'cubeid', 'ruko', 'ubec'], say: 'Keep the antenna tips clear of carbon fibre, which blocks radio.', early: 'They plug into the flight controller. Fit that first.' },
  { id: 'deck', name: 'Top plate', show: ['deck', 'payload'], say: 'Once it is on, the wiring is hard to reach. Tug every plug before you close it.', early: 'Stop! Close the top now and you cannot reach the parts inside.' },
  { id: 'here4', name: 'GPS on its mast', show: ['here4', 'gpsmast'], say: 'High up and far from the power wires. Arrow to the front, same as the flight controller.', early: 'The mast stands on the top plate.' },
];
const TRAY = [...ORDER.map((o) => o.id), 'prop', 'battery'].sort((x, y) => (x.charCodeAt(1) * 7 + x.length * 3) % 11 - (y.charCodeAt(1) * 7 + y.length * 3) % 11);
function Assemble() {
  const { finish, done } = useLesson(), { build } = useDesign();
  const steps = ORDER.filter((o) => o.id !== 'here4' || build.avionics.here4);
  const [n, setN] = useState(done ? steps.length : 0), [msg, setMsg] = useState(null), over = n >= steps.length;
  const label = (id) => ORDER.find((o) => o.id === id)?.name || { prop: 'Propellers', battery: 'Battery' }[id];
  const pick = (id) => {
    if (id === 'prop') return setMsg(['bad', 'Not today. A motor that starts by surprise with a propeller on it can cut you badly. They go on at the flying field.']);
    if (id === 'battery') return setMsg(['bad', 'Not yet. No battery touches this drone until you have tested the wiring in chapter 6.']);
    if (id === steps[n]?.id) { setMsg(['ok', steps[n].say]); setN(n + 1); if (n + 1 === steps.length && !done) finish(); return undefined; }
    return setMsg(['bad', ORDER.find((o) => o.id === id).early || 'Not yet.']);
  };
  const show = n ? steps.slice(0, n).flatMap((s) => s.show) : ['nothing'];
  return html`<${Split} stage=${html`<${Drone3D} build=${build} show=${show} labels=${n ? [steps[n - 1].show[0]].map((x) => (x === 'deck' ? 'battery' : x)).filter((x) => x !== 'battery') : []} alt=${n ? 'Fitted so far: ' + steps.slice(0, n).map((s) => s.name).join(', ') : 'An empty workbench'} />${!n && html`<p class="stage-empty">Your workbench is empty.<br />What goes first?</p>`}`}>
    <p>Build it from the inside out. Choose what goes on next. If you pick too early, you will find out why.</p>
    <p class="count">${Math.min(n, steps.length)} of ${steps.length} fitted</p>
    <div class="tray" role="group" aria-label="Parts on the bench">${TRAY.filter((id) => id !== 'here4' || build.avionics.here4).map((id) => { const i = steps.findIndex((s) => s.id === id), used = i >= 0 && i < n; return html`<button type="button" key=${id} class=${'chip' + (used ? ' seen' : '')} disabled=${used} onClick=${() => pick(id)}>${label(id)}</button>`; })}</div>
    ${msg && html`<${Say} tone=${msg[0]}>${msg[1]}</${Say}>`}
    ${over && html`<p>Notice what is still on the bench: <b>the battery and the propellers</b>. That is on purpose.</p><${Btn} onClick=${() => { setN(0); setMsg(null); }}>Build it again</${Btn}>`}
  </${Split}>`;
}

// ------------------------------------------------------------------ good or bad work
const pair = (a, b) => html`<svg class="fig wide" viewBox="0 0 480 190" aria-hidden="true"><g>${a}</g><g transform="translate(240 0)">${b}</g><path d="M240 10 V180" class="f-div" /><text x="120" y="184" text-anchor="middle" class="f-cap">A</text><text x="360" y="184" text-anchor="middle" class="f-cap">B</text></svg>`;
const pad = (x) => html`<rect x=${x} y="118" width="70" height="10" class="f-copper" />`;
const F = {
  solder: pair(
    html`<rect x="20" y="128" width="200" height="16" class="f-pcb" />${pad(85)}<path d="M120 20 V122" class="f-wire" /><circle cx="120" cy="96" r="26" class="f-solder dull" /><path d="M106 92 q8 -8 16 0 M112 104 q10 6 18 -2" class="f-line soft" />`,
    html`<rect x="20" y="128" width="200" height="16" class="f-pcb" />${pad(85)}<path d="M120 20 V122" class="f-wire" /><path d="M86 118 Q112 114 114 74 H126 Q128 114 154 118 Z" class="f-solder" /><path d="M100 112 Q112 104 115 86" class="f-shine" />`),
  screw: pair(
    html`<rect x="50" y="96" width="140" height="18" class="f-body" /><rect x="60" y="40" width="120" height="56" rx="6" class="f-metal" />${[85, 105, 125, 145].map((x) => html`<ellipse cx=${x + 5} cy="62" rx="8" ry="14" class="f-coil" />`)}<path d="M90 130 H102 V84 H90 Z" class="f-screw" /><rect x="84" y="126" width="24" height="8" class="f-screw" />`,
    html`<rect x="50" y="96" width="140" height="18" class="f-body" /><rect x="60" y="40" width="120" height="56" rx="6" class="f-metal" />${[85, 105, 125, 145].map((x) => html`<ellipse cx=${x + 5} cy="62" rx="8" ry="14" class="f-coil" />`)}<path d="M90 130 H102 V46 H90 Z" class="f-screw bad" /><rect x="84" y="126" width="24" height="8" class="f-screw" />`),
  wire: pair(
    html`<rect x="20" y="104" width="180" height="16" rx="4" class="f-body" /><rect x="172" y="70" width="30" height="34" class="f-metal" /><ellipse cx="187" cy="62" rx="48" ry="5" class="f-prop" /><path d="M30 112 H170" class="f-red" /><path d="M60 98 V126 M100 98 V126 M140 98 V126" class="f-tie" />`,
    html`<rect x="20" y="104" width="180" height="16" rx="4" class="f-body" /><rect x="172" y="70" width="30" height="34" class="f-metal" /><ellipse cx="187" cy="62" rx="48" ry="5" class="f-prop" /><path d="M30 106 C80 100 110 30 160 58 C172 66 168 84 174 92" class="f-red" />`),
  polarity: pair(
    html`<rect x="50" y="70" width="140" height="76" rx="6" class="f-pcb" /><rect x="70" y="86" width="36" height="28" class="f-copper" /><rect x="134" y="86" width="36" height="28" class="f-copper" /><text x="88" y="136" text-anchor="middle" class="f-sym">+</text><text x="152" y="136" text-anchor="middle" class="f-sym">−</text><path d="M88 100 V14" class="f-red thick" /><path d="M152 100 V14" class="f-blk thick" />`,
    html`<rect x="50" y="70" width="140" height="76" rx="6" class="f-pcb" /><rect x="70" y="86" width="36" height="28" class="f-copper" /><rect x="134" y="86" width="36" height="28" class="f-copper" /><text x="88" y="136" text-anchor="middle" class="f-sym">+</text><text x="152" y="136" text-anchor="middle" class="f-sym">−</text><path d="M88 100 V14" class="f-blk thick" /><path d="M152 100 V14" class="f-red thick" />`),
};
const ab = (good, right, wrong) => (good === 'A' ? [['A', true, right], ['B', false, wrong]] : [['A', false, wrong], ['B', true, right]]);
const LOOK = [
  { figure: F.solder, q: 'Which solder joint would you fly with?', options: ab('B', 'Yes. The solder is shiny and flows up the wire and out over the pad, so it has gripped both.', 'This one is a dull ball sitting on top. It never got hot enough to grip the pad. Heat the pad and wire first, then add solder.') },
  { figure: F.screw, q: 'Which motor is safe to power up?', options: ab('A', 'Yes. The screw stops before the copper windings.', 'This screw is too long and digs into the windings. The motor would short out and burn.') },
  { figure: F.wire, q: 'Which wire is routed well?', options: ab('A', 'Yes. It lies flat along the arm, tied down every few centimetres.', 'This loop reaches into the propeller’s path. One gust and the blade cuts it.') },
  { figure: F.polarity, q: 'Which board would survive the battery?', options: ab('A', 'Yes. Red goes to plus and black goes to minus.', 'Red and black are swapped. Most boards have no protection, and this destroys them at once.') },
];
function Inspect() {
  const { finish } = useLesson(), [fig, setFig] = useState(LOOK[0].figure);
  return html`<${Split} flat stage=${fig}>
    <p>Good builders check their own work. Look at both pictures and choose the safe one.</p>
    <${Rounds} noun="check" rounds=${LOOK.map((r) => ({ ...r, figure: null }))} onShow=${(_, i) => setFig(LOOK[i].figure)} onDone=${finish} />
  </${Split}>`;
}

export default {
  id: 'build', title: 'Put it together', line: 'Tools, the order of work, and how to spot a bad joint.',
  lessons: [
    { id: 'tools', title: 'Tools that keep you safe', Body: Tools, learned: 'You know what each safety tool is for, and that the propellers stay off until you are at the field.', real: ['Wear safety glasses when you solder. Keep a bucket of sand or an extinguisher nearby when you charge.', 'Never use a battery that is puffy, dented or torn.', 'Store LiPo batteries about half full, at 3.8 volts per cell. Most chargers have a storage setting.'] },
    { id: 'assemble', title: 'Build from the inside out', Body: Assemble, learned: 'Fit parts from the middle outward, finish the wiring before you close the top, and leave the battery and propellers for later.', real: ['Follow the frame maker’s manual for screws and spacers. Kits differ. On the X500 the motors come already fitted to the arms.', 'Leave the screws a little loose until every arm is in place, then tighten them all.'], src: [['X500 V2 build, step by step with videos', 'https://docs.px4.io/main/en/frames_multicopter/holybro_x500v2_pixhawk6c']] },
    { id: 'inspect', title: 'Spot bad work', Body: Inspect, learned: 'You can recognize a weak solder joint, a screw that is too long, a loose wire and swapped polarity.', real: ['Pull gently on every joint and plug. A good one does not move.', 'Practise soldering on scrap wire of the same thickness before you touch the drone.'] },
  ],
};
