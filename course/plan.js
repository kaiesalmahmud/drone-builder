// The learner's own build plan: what to buy, how it connects, and a checklist to work through at the bench. Prints cleanly.
import { html, store, useStore, useDesign, useEffect, useState, Btn, fmt } from './ui.js';
import { Drone3D } from './view3d.js';
import { partsList, JOBS } from './model.js';
import { wiring } from './wires.js';
import { Parts } from './lessons/choose.js';
import { PLACE } from './topview.js';
import { encodeBuild } from '../js/share.js';

const ALSO = [
  ['Transmitter', 'Two sticks and at least eight channels, matched to your receiver'], ['LiPo charger', 'With balance and storage settings'], ['Fireproof battery bag', 'For charging and storage'],
  ['Multimeter', 'With a beep for continuity'], ['Smoke stopper', 'With the same plug as your battery'], ['Soldering iron, solder and heat-shrink', 'At least 60 W for power wires'],
  ['Hex drivers and blue threadlocker', ''], ['Spare propellers', 'At least one full set'], ['Safety glasses', ''],
];
const AP = 'https://ardupilot.org/copter/docs/';
const steps = (a) => [
  ['Prepare', [['rules', 'Check the drone rules where you live. Register if you need to.'], ['parts', 'Tick off every part and tool. Read the manuals.'], ['charge', 'Charge the battery in its bag, and stay in the room.']]],
  ['Build', [['frame', 'Assemble the lower frame and the legs.'], ['pdb', 'Fit the power board and solder or plug in the speed controllers.'], ['motors', 'Fit the motors. No screw may touch the windings.'], ['fc', 'Mount the flight controller in the centre with its arrow to the front.'], ['wires', 'Connect the signal wires and tie everything down.'], ['top', 'Tug every plug, then close the top plate and fit the GPS.']]],
  ['Test, propellers off', [['short', 'Check that plus and minus do not touch, with the multimeter.'], ['smoke', 'Connect the battery through the smoke stopper first.'], ['firmware', 'Load the flight software and choose the frame type.', AP + 'common-loading-firmware-onto-pixhawk.html'], ['accel', 'Teach it the six positions.', AP + 'common-accelerometer-calibration.html'], ['compass', 'Calibrate the compass outdoors.', AP + 'common-compass-calibration-in-mission-planner.html'], ['radio', 'Calibrate the radio and set up the flight mode switch.', AP + 'common-radio-control-calibration.html'], ['failsafe', 'Set the radio and battery failsafes. Test them.', AP + 'radio-failsafe.html'], ['motortest', 'Test each motor for corner and direction.', AP + 'connect-escs-and-motors.html'], ['weigh', `Weigh the finished drone. The plan says ${a.mp.mass.toFixed(1)} kg.`]]],
  ['First flight', [['field', 'Go to an open field on a calm day. Bring a friend.'], ['props', 'Battery unplugged: fit the propellers, each in its matching direction.'], ['lock', 'Connect the battery, step back and wait for the GPS.'], ['hover', 'Hover at about 2 metres for a few seconds, then land.'], ['feel', 'Feel the motors. All of them should be about equally warm.']]],
];
// Starter kit parts exist only in the course, so only the other builds can open in the workbench.
export const workbenchable = (b) => b.frameId !== 'x500' && b.pdb !== 'pm02' && ![b.motorId, b.propId, b.escId].some((x) => ['2216-920', 'T1045', 'BLS-20A'].includes(x));

export function Plan() {
  const { ticks, job } = useStore(), { build, a, m } = useDesign(), w = wiring(a), [link, setLink] = useState(null);
  useEffect(() => { let on = true; if (workbenchable(build)) encodeBuild(build).then((s) => { if (on) setLink('workbench.html#b=' + s); }); else setLink(null); return () => { on = false; }; }, [build]);
  const flip = (id) => store.set({ ticks: ticks.includes(id) ? ticks.filter((x) => x !== id) : [...ticks, id] });
  const groups = steps(a), total = groups.reduce((s, g) => s + g[1].length, 0), n = groups.flatMap((g) => g[1]).filter(([id]) => ticks.includes(id)).length;
  const Tick = ({ id, children }) => html`<li><label><input type="checkbox" checked=${ticks.includes(id)} onChange=${() => flip(id)} /><span>${children}</span></label></li>`;
  return html`<div class="page plan">
    <header class="plan-head"><div><h1 tabindex="-1">Your build plan</h1>
      <p>${a.r.frame.name}, for: ${JOBS[job].name.toLowerCase()}. ${m.kg.toFixed(1)} kg ready to fly, about ${fmt.min(m.minutes)} minutes of hover, about ${fmt.usd(m.cost)} in parts.</p>
      <div class="row noprint"><${Btn} kind="go" onClick=${() => print()}>Print this plan</${Btn}><a class="btn" href="#/job">Change the design</a>${link && html`<a class="btn" href=${link}>Open in the workbench</a>`}</div></div>
      <div class="plan-3d noprint"><${Drone3D} build=${build} turntable=${true} alt="Your drone" /></div></header>
    <section><h2>Parts to buy</h2><${Parts} rows=${partsList(a)} /><p class="soft">Prices are in US dollars and change often. A ~ marks an estimate. Shipping, tax and tools are extra.</p></section>
    <section><h2>Tools and gear</h2><ul class="ticks">${ALSO.map(([t, d]) => html`<${Tick} key=${t} id=${'tool:' + t}>${t}${d && html`<small>${d}</small>`}</${Tick}>`)}</ul></section>
    <section class="two"><div><h2>What plugs in where</h2><table class="parts"><tbody>${w.table.map((r) => html`<tr><td>${r.from}</td><td>${r.to}</td></tr>`)}</tbody></table><p class="soft">Follow the maker’s diagram for exact pins: <a href=${w.src[1]} target="_blank" rel="noopener">${w.src[0]}</a>. ${w.alone}</p></div>
      <div><h2>Motors</h2><table class="parts"><thead><tr><th>Output</th><th>Corner</th><th>Spins</th></tr></thead><tbody>${[...a.rotors].sort((p, q) => p.n - q.n).map((q) => html`<tr><td>${q.n}</td><td>${PLACE(q)}</td><td>${q.spin === 'CW' ? 'clockwise' : 'counterclockwise'}</td></tr>`)}</tbody></table><p class="soft">Seen from above, in ArduPilot order.</p></div></section>
    <section><h2>Checklist</h2><p class="count">${n} of ${total} done. Your ticks are saved in this browser.</p>
      ${groups.map(([title, items]) => html`<h3>${title}</h3><ul class="ticks">${items.map(([id, text, url]) => html`<${Tick} key=${id} id=${id}>${text}${url && html` <a href=${url} target="_blank" rel="noopener">How to</a>`}</${Tick}>`)}</ul>`)}</section>
  </div>`;
}
