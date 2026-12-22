// Chapter 3: choose your parts. Every choice changes the learner's own drone, which the later chapters use.
import { html, useState, useMemo, useEffect, store, useStore, useDesign, Btn, Say, Choice, Meter, Stat, Quiz, fmt } from '../ui.js';
import { Drone3D } from '../view3d.js';
import { TopView } from '../topview.js';
import { Split, useLesson } from '../frame.js';
import { Plot } from '../plot.js';
import { BOARDS, partLabel } from '../data.js';
import { FIX_FOR_CHECK } from '../../js/links.js';
import { voltageLimits } from '../../js/physics/checks.js';
import { JOBS, options, withFrame, withJob, withPart, evaluate, issues, maxPropIn, hasRemoteId, batterySweep, partsList, CAPACITIES } from '../model.js';
import { FRAMES } from '../../js/data/components.js';

const save = (build) => store.set({ build });
// Finish a lesson once the learner has a working choice and says so.
const Keep = ({ ok, label = 'Keep this choice', no = 'Pick one that works to go on.' }) => { const { finish, done } = useLesson(); return done ? null : ok ? html`<${Btn} kind="go" onClick=${finish}>${label}</${Btn}>` : html`<p class="soft">${no}</p>`; };
// Nothing in the list works: say so and point at the choice that unblocks it.
const Stuck = ({ opts, what, links }) => (opts.some((o) => !o.why) ? null : html`<${Say} tone="bad">No ${what} here works with the rest of your drone. Change ${links.map(([to, label], i) => html`${i ? ' or ' : ''}<a href=${'#/' + to}>${label}</a>`)} first.</${Say}>`);
// The parts on offer for one slot. A part that works is saved at once. One that does not is only looked at, so the learner
// can read why and still go on with a drone that was not changed. `cur` is the part on show, `held` the one still on the drone.
function useOptions(kind, savedId) {
  const { build } = useStore(), [look, setLook] = useState(null);
  const opts = useMemo(() => options(kind, build), [JSON.stringify(build)]), held = opts.find((o) => o.id === savedId);
  const seen = opts.find((o) => o.id === look && o.id !== savedId && o.why);
  return { opts, cur: seen || held, held: seen && held, pick: (o) => { if (o.why) setLook(o.id); else { setLook(null); save(o.build); } } };
}
const Held = ({ name }) => (name ? html`<p class="soft">You are only looking. Your drone still has the ${name}.</p>` : null);
const Strip = ({ m }) => html`<div class="strip"><${Stat} label="Weight" value=${fmt.kg(m.kg)} unit="kg" /><${Stat} label="Spare lift" value=${m.lift.toFixed(1) + '×'} tone=${m.lift < 1.6 ? 'bad' : ''} /><${Stat} label="Hover time" value=${m.lift < 1.05 ? 'None' : fmt.min(m.minutes)} unit=${m.lift < 1.05 ? '' : 'min'} /><${Stat} label="Parts" value=${fmt.usd(m.cost)} /></div>`;

const FRAME_NOTE = {
  x500: ['Start here', 'A 50 cm kit that beginners and universities use. The motors come already fitted.'],
  zd550: ['', 'A 55 cm folding frame. A little bigger, and you fit every motor yourself.'],
  tarotx4: ['Big', 'A 96 cm frame that lifts real loads. Expensive to crash.'],
  tarotx6: ['Big', 'Six motors on a 96 cm frame. More lift and more wiring.'],
};
function Job() {
  const { job, build } = useStore(), { m } = useDesign();
  const choose = (j, f = build.frameId) => store.set({ job: j, build: f === build.frameId ? withJob(build, j) : withFrame(f, j) });
  const J = JOBS[job], light = m.lift >= 1.8;
  return html`<${Split} stage=${html`<${Drone3D} build=${build} spin=${0} turntable=${true} alt=${'Your drone on the ' + FRAMES[build.frameId].name + ' frame'} /><div class="stage-foot"><${Strip} m=${m} /></div>`}>
    <p>From here on you design <b>your own drone</b>. You will wire it, test it and fly it in the later chapters.</p>
    <h2>What should it do?</h2>
    <div class="opts">${Object.entries(JOBS).map(([k, x]) => html`<${Choice} key=${k} on=${job === k} title=${x.name} line=${x.line} onClick=${() => choose(k)} />`)}</div>
    <h2>Which frame?</h2>
    <div class="opts">${Object.entries(FRAME_NOTE).map(([k, [tag, line]]) => html`<${Choice} key=${k} on=${build.frameId === k} tag=${tag} title=${FRAMES[k].name} line=${line} side=${'$' + FRAMES[k].price} onClick=${() => choose(job, k)} />`)}</div>
    <${Say} tone=${light ? 'ok' : 'bad'}>${light ? `Good match. It can lift ${m.lift.toFixed(1)} times its own weight, payload included.` : `With ${J.payload ? 'this load' : 'this job'} it lifts only ${m.lift.toFixed(1)} times its weight. Choose a bigger frame or a lighter job.`}</${Say}>
    <${Keep} ok=${light} label="Design this drone" />
  </${Split}>`;
}

const RowSide = ({ o }) => html`<b>${o.m.lift.toFixed(1)}×</b><small>${o.m.lift < 1.05 ? 'won’t fly' : fmt.min(o.m.minutes) + ' min'}</small>`;

function Prop() {
  const { build } = useStore(), { a } = useDesign(), { opts, cur, held, pick } = useOptions('prop', build.propId), o = cur || opts[0];
  return html`<${Split} flat stage=${html`<${TopView} a=${a} propIn=${o.part.d} spins=${false} state=${() => ({ tone: o.why ? 'bad' : '' })} label=${`${o.part.d}-inch propellers on your frame`} /><p class="stage-tip">${o.part.d}-inch propellers on your frame, from above</p>`}>
    <p>Start with the propeller, because everything else follows from it. A big, slow propeller moves more air for the same power, so it is <b>more efficient</b>. The frame sets the limit.</p>
    <div class="opts">${opts.map((x) => html`<${Choice} key=${x.id} on=${o.id === x.id} bad=${!!x.why} title=${x.part.d + ' inches'} line=${partLabel(x.id)} note=${o.id === x.id ? x.why : ''} side=${x.why ? 'Doesn’t fit' : ''} onClick=${() => pick(x)} />`)}</div>
    <${Say} tone=${o.why ? 'bad' : 'ok'}>${o.why || `The blades clear each other and the centre. This frame takes up to about ${Math.floor(maxPropIn(build.frameId) * 2) / 2} inches.`}</${Say}>
    <${Held} name=${held && `${held.part.d}-inch propellers`} />
    <${Keep} ok=${!o.why} />
  </${Split}>`;
}

function Motor() {
  const { build } = useStore(), own = useDesign(), { opts, cur, held, pick } = useOptions('motor', build.motorId);
  const { build: shown, m, a } = held ? cur : own; // the picture and the numbers follow the motor on show
  const each = m.liftKg * 1000 / a.rotors.length, need = m.kg * 1000 / a.rotors.length, curve = useMemo(() => a.unit.curve(a.hover.V, 40), [a]);
  return html`<${Split} stage=${html`<${Drone3D} build=${shown} focus=${['motor', 'prop']} spin=${0.6} alt="Your motors and propellers" /><div class="stage-foot"><${Meter} label="Most one motor can lift" value=${each} max=${need * 4} lo=${need * 1.8} text=${Math.round(each) + ' g'} tone=${cur?.why ? 'bad' : ''} /><p class="soft">Each motor holds up ${Math.round(need)} g in a hover. The green area is about twice that or more.</p></div>`}>
    <p>Your propeller is <b>${a.r.prop.d} inches</b>. The motor has to turn it without overheating, and lift about <b>twice</b> the drone’s weight at full power. You hover on half and keep the rest for wind and climbing.</p>
    <p>The <b>Kv</b> number is how fast a motor spins for each volt. Small propellers want a high number. Big propellers want a low one.</p>
    <div class="opts">${opts.map((o) => html`<${Choice} key=${o.id} on=${o === cur} bad=${!!o.why} title=${partLabel(o.id)} line=${`${o.part.kv} Kv, ${o.part.mass_g} g, up to ${o.part.iCont} A`} note=${o.why} side=${!o.why && html`<${RowSide} o=${o} />`} onClick=${() => pick(o)} />`)}</div>
    <${Plot} alt="Thrust and current of one motor against throttle" height=${300} series=${[{ points: curve.map((q) => [q.throttle * 100, q.thrust_g]) }, { points: curve.map((q) => [q.throttle * 100, q.current]), axis: 'right', color: '#d9540f' }]}
      xLabel="Throttle (%)" yLabel="Thrust of one motor (g)" y2Label="Current of one motor (A)" xMin=${0} xMax=${100} markers=${[{ x: a.hover.throttleMax * 100, label: 'hover', color: '#c9430a' }, { y: a.r.motor.iCont, axis: 'right', label: `limit ${a.r.motor.iCont} A`, color: '#c22f2f' }]} />
    ${!cur?.why && html`<${Say} tone="ok">This motor has been tested with your propeller. Together they lift ${m.lift.toFixed(1)} times the drone’s weight.</${Say}>`}
    <${Held} name=${held && partLabel(held.id) + ' motor'} />
    <${Stuck} opts=${opts} what="motor" links=${[['prop-choice', 'the propeller'], ['battery-choice', 'the battery']]} />
    <${Keep} ok=${cur && !cur.why} />
  </${Split}>`;
}

// a battery set in the workbench can sit between the sizes offered here
const nearest = (cap) => CAPACITIES.reduce((best, c, i) => (Math.abs(c - cap) < Math.abs(CAPACITIES[best] - cap) ? i : best), 0);
function Curve({ sweep, cap, target, minutes }) {
  const pts = (list) => list.map((s) => [s.capacity / 1000, s.flies ? s.minutes : 0]), weak = sweep.filter((s) => s.lift < 1.6);
  return html`<div class="plot-wide"><${Plot} alt=${`Hover time for each battery size. Yours, ${cap} mAh, gives ${minutes.toFixed(0)} minutes.`} height=${300}
    series=${[{ name: 'Lifts at least 1.6 times its weight', points: pts(sweep), dots: true }, ...(weak.length ? [{ name: 'Too heavy to be safe', points: pts(weak), scatter: true, color: '#c22f2f', r: 4 }] : [])]}
    xLabel="Battery size (Ah)" yLabel="Hover time (min)" xMin=${0} xMax=${22} yLeft=${[0, Math.max(target * 1.2, ...pts(sweep).map((q) => q[1]))]} markers=${[{ y: target, label: `your job: ${target} min`, color: '#1d7a4c' }]} point=${{ x: cap / 1000 }} /></div>`;
}
function Battery() {
  const { build, job } = useStore(), { m, a, checks } = useDesign(), S = build.battery.cells, cap = build.battery.capacity, target = JOBS[job].minutes;
  const sweep = useMemo(() => batterySweep(build), [JSON.stringify({ ...build, battery: { ...build.battery, capacity: 0 } })]);
  const setB = (k, v) => { const b = structuredClone(build); b.battery[k] = v; save(b); };
  const i = nearest(cap), bad = issues(checks).filter((x) => ['volt', 'crate', 'mtow', 'motorI', 'pair'].includes(x.id) && x.level === 'fail'), lowV = bad.find((x) => x.id === 'volt');
  const clash = voltageLimits(a).filter((x) => S < x.cells[0] || S > x.cells[1]);
  const good = !bad.length && m.lift >= 1.6, enough = m.minutes >= target - 0.5;
  const last = sweep.filter((s) => s.capacity < cap).pop() || sweep[0], kgMore = m.kg - last.kg, minMore = m.minutes - last.minutes;
  return html`<${Split} flat stage=${html`<${Curve} sweep=${sweep} cap=${cap} target=${target} minutes=${m.minutes} /><${Strip} m=${m} />`}>
    <p>Two numbers describe a drone battery. <b>S</b> is how many cells sit in a row, which sets the voltage. <b>mAh</b> is how much it stores.</p>
    <h2>Voltage</h2>
    <div class="chips" role="group" aria-label="Cells">${[...new Set([3, 4, 6, 8, S])].sort((p, q) => p - q).map((n) => html`<button type="button" class=${'chip' + (n === S ? ' on' : '')} aria-pressed=${n === S} onClick=${() => setB('cells', n)}>${n}S, ${(n * 3.7).toFixed(1)} V</button>`)}</div>
    ${lowV && html`<${Say} tone="bad">${S}S does not suit this drone. ${clash.map((x) => `Your ${x.plain} ${x.cells[0] > 1 ? `${x.cells[0]}S to` : 'up to'} ${x.cells[1]}S.`).join(' ')} ${clash.some((x) => S > x.cells[1]) ? 'Too much voltage destroys parts in an instant.' : 'With too little voltage they do not run as they should.'}</${Say}>`}
    <h2>Size</h2>
    <label class="slider"><span>mAh</span><input type="range" min="0" max=${CAPACITIES.length - 1} value=${i} aria-valuetext=${cap + ' milliamp hours'} onInput=${(e) => setB('capacity', CAPACITIES[+e.target.value])} /><output>${cap.toLocaleString('en-US')}</output></label>
    ${!lowV && html`<${Say} tone=${good && enough ? 'ok' : good ? '' : 'bad'}>${m.lift < 1.05 ? 'Too heavy to take off.' : m.lift < 1.6 ? `It flies for ${fmt.min(m.minutes)} minutes but lifts only ${m.lift.toFixed(1)} times its weight. One gust could push it into the ground.` : bad.length ? `${bad[0].title}. ${bad[0].why}` : enough ? `${fmt.min(m.minutes)} minutes covers your job, with power to spare.` : `${fmt.min(m.minutes)} minutes. Your job needs about ${target}. Try the next size up.`}</${Say}>`}
    ${i > 0 && !lowV && m.lift > 1.05 && html`<p class="soft">The last step up added ${(kgMore * 1000).toFixed(0)} g and ${minMore > 0 ? minMore.toFixed(1) + ' minutes' : 'no flight time at all'}. Try the right end of the scale. Weight climbs fast there and time hardly grows.</p>`}
    ${good && !enough && html`<p class="soft">You can go on with a shorter flight. Many beginners do.</p>`}
    <${Keep} ok=${good} label="Keep this battery" />
  </${Split}>`;
}

function Esc() {
  const { build } = useStore(), { m } = useDesign();
  const { opts, cur, held, pick } = useOptions('esc', build.escId), { opts: boards, cur: curB, held: heldB, pick: pickB } = useOptions('board', build.pdb);
  return html`<${Split} flat stage=${html`<div class="bars"><h2>Current through one speed controller</h2>${opts.map((o) => html`<${Meter} key=${o.id} label=${partLabel(o.id)} value=${o.m.motorA} max=${100} lo=${0} hi=${o.part.iCont * 0.85} text=${`${Math.round(o.m.motorA)} of ${o.part.iCont} A`} tone=${o.why ? 'bad' : ''} />`)}<p class="soft">The bar is what your motor pulls at full throttle. The green area is what each controller handles with room to stay cool.</p></div>`}>
    <p>Current is how much electricity flows, measured in amps (A). At full throttle one of your motors pulls <b>${Math.round(m.motorA)} A</b>, and all of it passes through its speed controller.</p>
    <p>Pick one rated for more than that. A controller at its limit overheats, and it can shut down in the air.</p>
    <div class="opts">${opts.map((o) => html`<${Choice} key=${o.id} on=${o === cur} bad=${!!o.why} title=${partLabel(o.id)} line=${`${o.part.iCont} A, ${o.part.mass_g} g`} note=${o.why} side=${'$' + o.part.price} onClick=${() => pick(o)} />`)}</div>
    <${Held} name=${held && partLabel(held.id) + ' speed controller'} />
    ${cur && !cur.why && html`<${Say} tone="ok">Enough headroom. Bigger ones would work too, but they weigh and cost more.</${Say}>`}
    <${Stuck} opts=${opts} what="speed controller" links=${[['battery-choice', 'the battery'], ['motor-choice', 'the motor']]} />
    <h2>Brain and power board</h2>
    <p>All your motors together can pull <b>${Math.round(m.totalA)} A</b>. The power board has to carry it.</p>
    <div class="opts">${boards.map((o) => html`<${Choice} key=${o.id} on=${o === curB} bad=${!!o.why} title=${BOARDS[o.id].name} line=${BOARDS[o.id].line} note=${o.why} onClick=${() => pickB(o)} />`)}</div>
    <${Held} name=${heldB && BOARDS[heldB.id].name} />
    <${Stuck} opts=${boards} what="power board" links=${[['battery-choice', 'the battery'], ['motor-choice', 'the motor']]} />
    ${curB && !curB.why && m.totalA > curB.a.r.pdb.iCont && html`<${Say}>Full throttle is a little over this board’s steady rating of ${curB.a.r.pdb.iCont} A. It handles ${curB.a.r.pdb.iSurge} A for short bursts, and you hover at ${Math.round(m.hoverA)} A.</${Say}>`}
    <${Keep} ok=${cur && !cur.why && curB && !curB.why} />
  </${Split}>`;
}

const EXTRAS = [
  ['rx', 'Radio receiver', 'Without it you cannot fly by hand or take over in trouble.', 'must'],
  ['here4', 'GPS and compass', 'Lets the drone hold its position and come home by itself.', 'should'],
  ['sik', 'Telemetry radio', 'Sends battery level and warnings to a laptop while you fly.', 'nice'],
  ['rid', 'Remote ID', 'Broadcasts the drone’s identity. In the US, drones of 250 g or more generally need it.', 'should'],
];
const WORD = { must: 'You need this', should: 'Strongly advised', nice: 'Nice to have' };
function Electronics() {
  const { build } = useStore(), { m } = useDesign(), idKey = build.avionics.ruko ? 'ruko' : build.avionics.cubeid ? 'cubeid' : build.pdb === 'pm02' ? 'ruko' : 'cubeid';
  const on = (k) => (k === 'rid' ? hasRemoteId(build) : !!build.avionics[k]);
  const flip = (k) => { const b = structuredClone(build), was = on(k); if (k === 'rid') b.avionics.ruko = b.avionics.cubeid = 0; b.avionics[k === 'rid' ? idKey : k] = was ? 0 : 1; if (k === 'here4') b.avionics.gpsmast = b.avionics.here4; save(b); };
  const show = EXTRAS.filter(([k]) => on(k)).flatMap(([k]) => (k === 'rid' ? [idKey] : k === 'here4' ? ['here4', 'gpsmast'] : [k]));
  return html`<${Split} stage=${html`<${Drone3D} build=${build} pad=${1.1} explode=${0.35} focus=${['cube', ...show]} labels=${show.filter((x) => x !== 'gpsmast')} alt="The electronics on your drone" /><div class="stage-foot"><${Strip} m=${m} /></div>`}>
    <p>The brain is on board. Now give it senses and a voice. Switch each one off and on to see what you would lose.</p>
    <div class="opts">${EXTRAS.map(([k, n, line, need]) => html`<${Choice} key=${k} on=${on(k)} title=${n} tag=${WORD[need]} line=${line} onClick=${() => flip(k)} />`)}</div>
    <${Say} tone=${!on('rx') ? 'bad' : ''}>${!on('rx') ? 'You have no way to control this drone. Put the receiver back.' : !on('here4') ? 'Without GPS it will drift with the wind, and it cannot come home if it loses your signal.' : !on('rid') ? 'Check the rules where you live before you fly without Remote ID.' : 'Everything a first drone needs.'}</${Say}>
    <${Quiz} q="Your transmitter battery dies in mid-air. Which part lets the drone fly itself home?" options=${[['The telemetry radio', false, 'That only reports to your laptop.'], ['The GPS', true, 'Yes. The brain knows where it took off and steers back there. You will set this up in chapter 6.'], ['Remote ID', false, 'That tells other people who is flying.']]} />
    <${Keep} ok=${on('rx')} no="Your drone needs a receiver." />
  </${Split}>`;
}

function Review() {
  const { finish, done } = useLesson(), { build, job } = useStore(), { a, m, checks } = useDesign(), list = issues(checks), fails = list.filter((x) => x.level === 'fail'), rows = partsList(a);
  const J = JOBS[job], ok = !fails.length;
  return html`<${Split} stage=${html`<${Drone3D} build=${build} spin=${0.35} turntable=${true} alt="Your finished design" /><div class="stage-foot"><${Strip} m=${m} /></div>`}>
    <${Say} tone=${ok ? 'ok' : 'bad'}>${ok ? 'This design works. Here is what it can do.' : `This drone is not ready. ${fails.length === 1 ? 'One thing needs' : fails.length + ' things need'} to change.`}</${Say}>
    <ul class="facts">
      <li><b>${m.lift.toFixed(1)} times its weight in lift.</b> ${m.lift >= 2 ? 'Plenty for wind and mistakes.' : m.lift >= 1.6 ? 'Enough on a calm day.' : 'Too little to be safe.'}</li>
      <li><b>${Math.round(m.hover * 100)}% throttle to hover.</b> ${m.hover < 0.65 ? 'That leaves room to climb and correct.' : 'That leaves little room to climb and correct.'}</li>
      <li><b>${fmt.min(m.minutes)} minutes of hover,</b> landing with ${Math.round((1 - (build.usableFrac ?? 0.8)) * 100)}% of the battery left. ${J.name} needs about ${J.minutes}.</li>
    </ul>
    ${list.length > 0 && html`<h2>${ok ? 'Good to know' : 'Fix these'}</h2><ul class="issues">${list.map((x) => html`<li class=${x.level}><b>${x.title}.</b> <span>${x.why}</span> ${x.value && html`<small>${x.value}</small>`} ${FIX_FOR_CHECK[x.id] && html`<a href=${FIX_FOR_CHECK[x.id]}>${x.level === 'fail' ? 'Change it' : 'Look again'}</a>`}</li>`)}</ul>`}
    <details class="real"><summary>Parts list, about ${fmt.usd(m.cost)}</summary><${Parts} rows=${rows} /></details>
    ${!done && ok && html`<${Btn} kind="go" onClick=${finish}>This is my drone</${Btn}>`}
  </${Split}>`;
}
export const Parts = ({ rows }) => html`<table class="parts"><tbody>${rows.map((r) => html`<tr key=${r.role + r.name}><td>${r.qty > 1 ? r.qty + ' × ' : ''}${r.role}</td><td>${r.src ? html`<a href=${r.src} target="_blank" rel="noopener">${r.name}</a>` : r.name}</td><td>${r.total == null ? 'not priced' : (r.est ? '~' : '') + '$' + Math.round(r.total)}</td></tr>`)}</tbody></table>`;

export default {
  id: 'choose', title: 'Choose your parts', line: 'Design your own drone, one decision at a time.',
  lessons: [
    { id: 'job', title: 'Pick a job and a frame', Body: Job, learned: 'A drone starts with its job. The job sets how much it carries, and that sets how big it has to be.', real: ['A small drone hurts less when it hits something and costs less to repair. Most people should learn on one before building a big one.', 'These are the parts this tool has reliable data for. The same steps work for any brand.'] },
    { id: 'prop-choice', title: 'Choose the propeller', Body: Prop, learned: 'Pick the largest propeller that fits the frame with a gap between the blade tips.', real: ['Propellers are sold in pairs: one clockwise and one counterclockwise. Buy spares, because they break first.', 'The code on a blade gives its size. 1045 means 10 inches across and 4.5 inches of pitch.'] },
    { id: 'motor-choice', title: 'Match a motor to it', Body: Motor, learned: 'A motor must suit the propeller, and the full set should lift about twice the drone’s weight.', real: ['Look for the maker’s test table. It lists thrust and current for each propeller at each throttle setting.', 'A number like 2216 is the size of the motor’s inner core: 22 mm wide and 16 mm tall.'], src: [['Test data for the 2216 motor', 'https://cdn.robotshop.com/media/T/Tmo/RB-Tmo-266/pdf/ligpower_airgear_450ii_combo_set_multi_rotor_uav_p_datasheet.pdf'], ['KDE Direct motor data', 'https://www.kdedirect.com/products/kde2814xf-515']] },
    { id: 'battery-choice', title: 'Size the battery', Body: Battery, learned: 'A bigger battery adds flight time and weight. Each step up gives you less, until the drone is too heavy to be safe.', real: ['Land with about 20% left. Running a LiPo battery flat ruins it, and the drone can drop without warning.', 'The C number on the label is how fast it can give up its energy. Too low, and the voltage collapses when you climb.'] },
    { id: 'esc-choice', title: 'Carry the current', Body: Esc, learned: 'Speed controllers and the power board must be rated above the current your motors pull at full throttle.', real: ['The plug and wires need the same care. A plug that is too small melts.', 'Look for the steady rating on the label. The bigger number next to it is only for a few seconds.'] },
    { id: 'electronics', title: 'Add senses and radio', Body: Electronics, learned: 'A receiver is essential. GPS lets the drone hold still and return home, and telemetry keeps you informed.', real: ['Rules differ by country and change. Check your aviation authority’s drone pages before you buy.'], src: [['FAA rules for recreational flyers', 'https://www.faa.gov/uas/recreational_flyers'], ['EASA drone rules', 'https://www.easa.europa.eu/en/domains/drones-air-mobility/operating-drone']] },
    { id: 'review', title: 'Check the whole design', Body: Review, learned: 'You designed a complete drone and checked its lift, hover throttle, flight time and current.', real: ['These results are estimates from test data. Weigh the real drone before its first flight and compare.'] },
  ],
};
