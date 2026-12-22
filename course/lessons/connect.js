// Chapter 5: connect it.
import { html, useState, useDesign, Btn, Say, Quiz } from '../ui.js';
import { TopView, PLACE } from '../topview.js';
import { Split, useLesson } from '../frame.js';
import { wiring, whyNot } from '../wires.js';

const ROW = 74;
// Cables on the left, sockets on the right. Choose a cable, then a socket.
function useBoard({ cables, ports, tone, onDone, done }) {
  const [plugged, setPlugged] = useState(done ? cables.map((c) => c.id) : []), [sel, setSel] = useState(done ? null : cables[0].id), [bad, setBad] = useState(null), [say, setSay] = useState(null);
  const cur = cables.find((c) => c.id === sel), H = Math.max(cables.length, ports.length) * ROW;
  const y = (list, id) => { const i = list.findIndex((x) => x.id === id); return (i + 0.5) * H / list.length; };
  const plug = (p) => {
    if (!cur) return;
    if (p !== cur.to) { setBad(p); setSay(['bad', whyNot(cur.id, p, cables)]); return; }
    const all = [...plugged, cur.id], next = cables.find((c) => !all.includes(c.id));
    setPlugged(all); setBad(null); setSay(['ok', cur.say]); setSel(next?.id || null); if (!next) onDone();
  };
  return {
    say, cur, left: cables.length - plugged.length,
    reset: () => { setPlugged([]); setSel(cables[0].id); setSay(null); setBad(null); },
    view: html`<div class=${'board ' + tone} style=${{ height: H + 'px' }}>
      <div class="b-col" role="group" aria-label="Cables">${cables.map((c) => html`<button type="button" key=${c.id} class=${'b-end' + (sel === c.id ? ' on' : '') + (plugged.includes(c.id) ? ' in' : '')} aria-pressed=${sel === c.id} disabled=${plugged.includes(c.id)} onClick=${() => { setSel(c.id); setBad(null); setSay(null); }}><b>${c.name}</b><small>${plugged.includes(c.id) ? 'Connected' : c.line}</small></button>`)}</div>
      <svg class="b-wires" viewBox=${`0 0 100 ${H}`} preserveAspectRatio="none" aria-hidden="true">
        ${cables.filter((c) => plugged.includes(c.id)).map((c) => html`<path d=${`M0 ${y(cables, c.id)} C55 ${y(cables, c.id)} 45 ${y(ports, c.to)} 100 ${y(ports, c.to)}`} />`)}
        ${cur && html`<path class="loose" d=${`M0 ${y(cables, cur.id)} h34`} />`}
        ${cur && bad && html`<path class="bad" d=${`M0 ${y(cables, cur.id)} C55 ${y(cables, cur.id)} 45 ${y(ports, bad)} 100 ${y(ports, bad)}`} />`}
      </svg>
      <div class="b-col ports" role="group" aria-label="Sockets">${ports.map((p) => html`<button type="button" key=${p.id} class=${'b-end' + (bad === p.id ? ' bad' : '') + (cables.some((c) => c.to === p.id && plugged.includes(c.id)) ? ' in' : '')} disabled=${!cur} onClick=${() => plug(p.id)}><b>${p.name}</b>${p.line && html`<small>${p.line}</small>`}</button>`)}</div>
    </div>`,
  };
}

function Power() {
  const { finish, done } = useLesson(), { a } = useDesign(), w = wiring(a);
  const b = useBoard({ ...w.power, tone: 'power', onDone: finish, done });
  return html`<${Split} flat stage=${b.view}>
    <p>These wires carry the full current of your motors. Get them right and most of the danger is gone.</p>
    ${b.cur ? html`<p class="task">Where does the <b>${b.cur.name.toLowerCase()}</b> go? Tap a socket.</p>` : html`<p class="task done"><b>All power wires are in.</b> The battery itself stays unplugged.</p>`}
    ${b.say && html`<${Say} tone=${b.say[0]}>${b.say[1]}</${Say}>`}
    ${!b.cur && html`<${Quiz} q="Red goes to plus. What happens if you swap red and black?" options=${[['The motors spin backward', false, 'Motor direction is set by the three wires between the speed controller and the motor. Swapped battery wires never get that far.'], ['The electronics burn out at once', true, 'Yes. Most boards have no protection. Check the colours twice, then once with a meter.'], ['Nothing, it just will not start', false, 'Sadly not. Current rushes the wrong way through every part.']]} /><${Btn} onClick=${b.reset}>Wire it again</${Btn}>`}
  </${Split}>`;
}
function Signal() {
  const { finish, done } = useLesson(), { a } = useDesign(), w = wiring(a);
  const b = useBoard({ ...w.signal, tone: 'signal', onDone: finish, done });
  return html`<${Split} flat stage=${b.view}>
    <p>Signal wires are thin and carry messages. Each one has its own socket on the flight controller.</p>
    ${b.cur ? html`<p class="task">Where does this go: <b>${b.cur.name}</b>?</p>` : html`<p class="task done"><b>Everything is connected.</b></p>`}
    ${b.say && html`<${Say} tone=${b.say[0]}>${b.say[1]}</${Say}>`}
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
    { id: 'power-wires', title: 'Connect the power', Body: Power, learned: 'Battery current enters at one place and leaves through the speed controller outputs. The flight controller gets its own small supply.', real: ['This is a simplified picture that groups wires by job. Follow the maker’s wiring diagram for your exact board.', 'Slide heat-shrink tube onto the wire before you solder. Everyone forgets once.'], src: [['Pixhawk 6C quick start', 'https://docs.px4.io/main/en/assembly/quick_start_pixhawk6c'], ['Kore board manual', 'https://docs.cubepilot.org/carrier-boards/kore-carrier-board']] },
    { id: 'signal-wires', title: 'Connect the signals', Body: Signal, learned: 'Each part has its own socket: motors on the numbered outputs, the receiver on the radio input, and the GPS and telemetry on theirs.', real: ['Plugs with a clip only go in one way. If you have to push hard, turn it over or check the socket.', 'Keep signal wires away from the thick power wires, and leave a little slack so nothing pulls.'] },
    { id: 'motor-order', title: 'Number the motors', Body: Order, learned: 'Each motor number belongs to one corner and one direction. Neighbours spin opposite ways so their twists cancel.', real: ['Put a small numbered sticker on each arm. You will be glad during the motor test.', 'PX4 and Betaflight are other flight programs, and each numbers its motors differently. Use the diagram for the one you install.'], src: [['ArduPilot motor order', 'https://ardupilot.org/copter/docs/connect-escs-and-motors.html']] },
  ],
};
