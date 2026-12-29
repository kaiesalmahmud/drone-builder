// Chapter 5: connect it.
import { html, useState, useDesign, Btn, Say, Quiz } from '../ui.js';
import { TopView, PLACE } from '../topview.js';
import { Split, useLesson } from '../frame.js';
import { wiring } from '../wires.js';
import { Bench, PinRow } from '../connectors.js';

// Cables on one side, the real boards on the other. Choose a cable, then the socket it goes into.
function useBench({ cables, ports, scene, why, tone, onDone, done }) {
  const [plugged, setPlugged] = useState(done ? cables.map((c) => c.id) : []), [sel, setSel] = useState(done ? null : cables[0].id), [bad, setBad] = useState(null), [say, setSay] = useState(null);
  const cur = cables.find((c) => c.id === sel);
  const plug = (id, n) => { // n tells sockets with the same name apart
    if (!cur) return;
    const port = ports.find((q) => q.id === id);
    if (id !== cur.to) { setBad({ id, n }); setSay(['bad', html`<b>${port.name}.</b> ${why(cur, port)}`]); return; }
    const all = [...plugged, cur.id], next = cables.find((c) => !all.includes(c.id));
    setPlugged(all); setBad(null); setSay(['ok', html`<b>${port.name}.</b> ${cur.say}`, cur.pins]); setSel(next?.id || null); if (!next) onDone();
  };
  return {
    say: say && html`<${Say} tone=${say[0]}>${say[1]}</${Say}>${say[2] && html`<${PinRow} names=${say[2]} />`}`, cur,
    reset: () => { setPlugged([]); setSel(cables[0].id); setSay(null); setBad(null); },
    view: html`<${Bench} ...${{ cables, ports, scene, tone, plugged, sel, bad }} onCable=${(id) => { setSel(id); setBad(null); setSay(null); }} onPort=${plug}
      note=${say ? html`<p class=${'say ' + say[0]}>${say[1]}</p>${cur && !bad && html`<p>Next: <b>${cur.name.toLowerCase()}</b></p>`}` : cur && html`<p>Where does this go: <b>${cur.name.toLowerCase()}</b>?</p>`} />`,
  };
}

function Power() {
  const { finish, done } = useLesson(), { a } = useDesign(), w = wiring(a);
  const b = useBench({ ...w.power, tone: 'power', onDone: finish, done });
  return html`<${Split} flat stage=${b.view}>
    <p>These wires carry the full current of your motors. Get them right and most of the danger is gone.</p>
    ${b.cur ? html`<p class="task">Where does the <b>${b.cur.name.toLowerCase()}</b> go? Tap its place on the board.</p>` : html`<p class="task done"><b>All power wires are in.</b> The battery itself stays unplugged.</p>`}
    ${b.say}
    ${!b.cur && html`<${Quiz} q="Red goes to plus. What happens if you swap red and black?" options=${[['The motors spin backward', false, 'Motor direction is set by the three wires between the speed controller and the motor. Swapped battery wires never get that far.'], ['The electronics burn out at once', true, 'Yes. Most boards have no protection. Check the colours twice, then once with a meter.'], ['Nothing, it just will not start', false, 'Sadly not. Current rushes the wrong way through every part.']]} /><${Btn} onClick=${b.reset}>Wire it again</${Btn}>`}
  </${Split}>`;
}
function Signal() {
  const { finish, done } = useLesson(), { a } = useDesign(), w = wiring(a);
  const b = useBench({ ...w.signal, tone: 'signal', onDone: finish, done });
  return html`<${Split} flat stage=${b.view}>
    <p>Signal wires are thin and carry messages. Many sockets have the same shape, so go by the printed label.</p>
    ${b.cur ? html`<p class="task">Where does this go: <b>${b.cur.name}</b>?</p>` : html`<p class="task done"><b>Everything is connected.</b></p>`}
    ${b.say}
    ${!b.cur && w.alone && html`<p class="soft">${w.alone}</p>`}
    ${!b.cur && html`<${Btn} onClick=${b.reset}>Wire it again</${Btn}>`}
  </${Split}>`;
}

function Order() {
  const { finish, done } = useLesson(), { a } = useDesign(), rows = [...a.rotors].sort((p, q) => p.n - q.n), N = rows.length;
  const [n, setN] = useState(done ? N : 0), [msg, setMsg] = useState(null), cur = rows[n];
  const pick = (m) => {
    if (!cur) return; const q = a.rotors.find((r) => r.n === m);
    if (m === cur.n) { setMsg(['ok', `Motor ${m}: ${PLACE(q)}, ${q.spin === 'CW' ? 'clockwise' : 'counterclockwise'}.`]); setN(n + 1); if (n + 1 === N && !done) finish(); } else setMsg(['bad', `That is the ${PLACE(q)} motor. Look for the ${PLACE(cur)}.`]);
  };
  return html`<${Split} flat stage=${html`<${TopView} a=${a} onPick=${pick} state=${(m) => { const on = rows.findIndex((r) => r.n === m) < n; return { text: on ? m : '?', spin: on ? undefined : null, tone: on ? 'set' : '', label: on ? 'number ' + m : 'not numbered yet' }; }} />`}>
    <p>The flight controller only knows motors by number. It has to know which corner each number is on, or it will push the wrong side and flip.</p>
    <p>This is the ${N === 4 ? 'four' : 'six'}-motor order used by ArduPilot, the flight software in this course:</p>
    <ol class="order">${rows.map((r, i) => html`<li class=${i < n ? 'in' : i === n ? 'now' : ''}><b>${r.n}</b> ${PLACE(r)}</li>`)}</ol>
    ${cur ? html`<p class="task">Tap the motor that belongs on <b>output ${cur.n}</b>.</p>` : html`<p class="task done"><b>All motors are in order.</b> Look at the arrows. Next-door neighbours spin opposite ways.</p>`}
    ${msg && html`<${Say} tone=${msg[0]}>${msg[1]}</${Say}>`}
    ${!cur && html`<${Quiz} q="A motor spins the wrong way. How do you reverse it?" options=${[['Turn the motor upside down', false, 'It would still turn the same way, and it could not lift.'], ['Swap any two of its three wires', true, 'Yes. The order of the three wires sets the direction, so swapping any two reverses it.'], ['Swap red and black at the battery', false, 'Never. That destroys the electronics.']]} /><${Btn} onClick=${() => { setN(0); setMsg(null); }}>Number them again</${Btn}>`}
  </${Split}>`;
}

export default {
  id: 'connect', title: 'Connect it', line: 'Power wires, signal wires and the order of the motors.',
  lessons: [
    { id: 'power-wires', title: 'Connect the power', Body: Power, learned: 'Battery current enters at one place and leaves through the speed controller outputs. The flight controller gets its own small supply.', real: ['Each board and its sockets are drawn to scale, but boards change between versions. Check the label on yours, and follow the maker’s diagram.', 'On yellow XT plugs, the side with the cut corners is minus.', 'Slide heat-shrink tube onto the wire before you solder. Everyone forgets once.'], src: [['Pixhawk 6C quick start', 'https://docs.px4.io/main/en/assembly/quick_start_pixhawk6c'], ['Kore board manual', 'https://docs.cubepilot.org/carrier-boards/kore-carrier-board']] },
    { id: 'signal-wires', title: 'Connect the signals', Body: Signal, learned: 'Each part has its own socket: motors on the numbered outputs, the receiver on the radio input, and the GPS and telemetry on theirs.', real: ['Plugs with a clip only go in one way. If you have to push hard, turn it over or check the socket.', 'Keep signal wires away from the thick power wires, and leave a little slack so nothing pulls.', 'Wire colours differ between makers. Follow the pin order in the maker’s diagram, not the colours drawn here.'] },
    { id: 'motor-order', title: 'Number the motors', Body: Order, learned: 'Each motor number belongs to one corner and one direction. Neighbours spin opposite ways so their twists cancel.', real: ['Put a small numbered sticker on each arm. You will be glad during the motor test.', 'PX4 and Betaflight are other flight programs, and each numbers its motors differently. Use the diagram for the one you install.'], src: [['ArduPilot motor order', 'https://ardupilot.org/copter/docs/connect-escs-and-motors.html']] },
  ],
};
