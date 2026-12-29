// Step-by-step build guide, generated from the design: from parts on the table to the first flight.
// Pure data (no DOM) so it can be tested in Node. js/ui/assemble.js renders it.
//
// Every procedure step links the page it is based on. ArduPilot steps follow the Copter docs'
// "First Time Setup" and "Mandatory Hardware Configuration" order; hardware facts come from the
// makers' pages (KDE Direct, CubePilot, Holybro, FrSky). Text that comes from the design (names,
// currents, motor table) is escaped, because a build can arrive from an untrusted share link.
import { wiringPlan, BATT_CONNECTORS, WIRING_SOURCES } from './wiring.js';
import { bomRows } from './export.js';
import { avionicsFor, MATERIALS } from './data/components.js';
import { TEMPLATES } from './geometry/printed.js';
import { CHECK_HELP, GUIDE } from './learn/content.js';

export const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export const SRC = {
  setup: ['ArduPilot: first time setup', 'https://ardupilot.org/copter/docs/initial-setup.html'],
  hw: ['ArduPilot: mandatory hardware setup', 'https://ardupilot.org/copter/docs/configuring-hardware.html'],
  firmware: ['ArduPilot: loading firmware', 'https://ardupilot.org/copter/docs/common-loading-firmware-onto-pixhawk.html'],
  frame: ['ArduPilot: frame type', 'https://ardupilot.org/copter/docs/frame-type-configuration.html'],
  accel: ['ArduPilot: accelerometer calibration', 'https://ardupilot.org/copter/docs/common-accelerometer-calibration.html'],
  compass: ['ArduPilot: compass calibration', 'https://ardupilot.org/copter/docs/common-compass-calibration-in-mission-planner.html'],
  radio: ['ArduPilot: radio calibration', 'https://ardupilot.org/copter/docs/common-radio-control-calibration.html'],
  esc: ['ArduPilot: ESC calibration', 'https://ardupilot.org/copter/docs/esc-calibration.html'],
  motors: ['ArduPilot: motor order and motor test', 'https://ardupilot.org/copter/docs/connect-escs-and-motors.html'],
  parameters: ['Mission Planner configuration', 'https://ardupilot.org/planner/docs/mission-planner-configuration-and-tuning.html'],
  switches: ['ArduPilot transmitter switches', 'https://ardupilot.org/copter/docs/common-rc-transmitter-flight-mode-configuration.html'],
  modes: ['ArduPilot: flight modes', 'https://ardupilot.org/copter/docs/flight-modes.html'],
  radioFs: ['ArduPilot: radio failsafe', 'https://ardupilot.org/copter/docs/radio-failsafe.html'],
  battFs: ['ArduPilot: battery failsafe', 'https://ardupilot.org/copter/docs/failsafe-battery.html'],
  battMon: ['ArduPilot: battery monitor setup', 'https://ardupilot.org/copter/docs/common-power-module-configuration-in-mission-planner.html'],
  arming: ['ArduPilot: arming the motors', 'https://ardupilot.org/copter/docs/arming_the_motors.html'],
  first: ['ArduPilot: first flights', 'https://ardupilot.org/copter/docs/flying-arducopter.html'],
  vibration: ['ArduPilot: measuring vibration', 'https://ardupilot.org/copter/docs/common-measuring-vibration.html'],
  tuning: ['ArduPilot: tuning process', 'https://ardupilot.org/copter/docs/tuning-process-instructions.html'],
  autotune: ['ArduPilot: AutoTune', 'https://ardupilot.org/copter/docs/autotune.html'],
  kdeEsc: ['KDE Direct: UAS ESC', 'https://www.kdedirect.com/collections/uas-multi-rotor-electronics/products/kdexf-uas35'],
  kdeProps: ['KDE Direct: propellers', 'https://www.kdedirect.com/pages/propellers'],
  here4: ['CubePilot · Here4 manual', WIRING_SOURCES.here4],
  kore: ['CubePilot · Kore labels', WIRING_SOURCES.kore],
  adsb: ['CubePilot · ADS-B carrier', WIRING_SOURCES.adsb],
  pix6c: ['PX4: Pixhawk 6C wiring quick start', WIRING_SOURCES.pix6c],
  pm07: ['Holybro: PM07 quick start', 'https://docs.holybro.com/power-module-and-pdb/power-module/pm07-quick-start-guide'],
  sik: ['Holybro: SiK telemetry radio V3', 'https://docs.holybro.com/radio/sik-telemetry-radio-v3'],
  archer: ['FrSky: Archer R10 Pro', 'https://www.frsky-rc.com/product/archer-r10-pro/'],
  faa: ['United States: FAA', 'https://www.faa.gov/uas'],
  easa: ['European Union: EASA', 'https://www.easa.europa.eu/en/domains/drones-air-mobility/operating-drone'],
  caa: ['United Kingdom: CAA', 'https://www.caa.co.uk/drones/'],
  tc: ['Canada: Transport Canada', 'https://tc.canada.ca/en/aviation/drone-safety'],
  casa: ['Australia: CASA', 'https://www.casa.gov.au/drones'],
};

// motor position in words from its angle (degrees clockwise from the nose, as in the wiring plan)
export function placeOf(angleDeg) {
  const d = ((Math.round(angleDeg ?? 0) % 360) + 540) % 360 - 180, ad = Math.abs(d), side = d > 0 ? 'right' : 'left';
  if (ad < 22.5) return 'front';
  if (ad > 157.5) return 'back';
  return ad < 67.5 ? `front ${side}` : ad <= 112.5 ? side : `back ${side}`;
}

// motor table: output, position, spin, and Mission Planner motor-test order (X frames: clockwise from
// the first motor right of the nose; ArduPilot docs). Not computed for coaxial frames.
export function motorRows(a) {
  const coax = a.r.layout.frameClass === 4 || a.rotors.some((q) => q.lower);
  const rows = a.rotors.map((q) => ({ n: q.n, out: `MAIN ${q.n}`, place: placeOf(q.angleDeg) + (coax ? (q.lower ? ', lower' : ', upper') : ''), spin: q.spin, angle: ((Math.round(q.angleDeg ?? 0) % 360) + 360) % 360, lower: !!q.lower }));
  if (!coax) {
    // straight ahead (+ frames) first, otherwise the first motor clockwise from the nose
    const order = [...rows].sort((x, y) => x.angle - y.angle);
    order.forEach((r, i) => { r.test = String.fromCharCode(65 + i); });
  }
  return { rows, coax };
}

// which build step a design or wiring check belongs to (hardware actions surface where you need them)
const CHECK_STEP = {
  xt60: 'power-connector', 'w-battconn': 'power-connector', pdb: 'power-solder', 'w-polarity': 'power-solder', 'w-escgauge': 'power-solder',
  'w-dclead': 'power-escs', 'w-escbec': 'power-ubec', 'w-ubec': 'power-ubec', ubecout: 'power-ubec', ubec: 'power-ubec',
  'w-outputs': 'fc-signal', 'w-rcin': 'fc-radio', rx: 'fc-radio', 'w-can': 'fc-gps', here4: 'fc-gps', 'w-nav': 'fc-tidy',
  payloadfit: 'fc-battery', cg: 'fc-battery', crate: 'prep-kit', 'w-spin': 'bench-motors', adapter: 'motor-adapters', propsize: 'motor-adapters',
  motorI: 'sw-params', escI: 'sw-params', pair: 'flight-first', mach: 'flight-first', coaxmount: 'motor-mount', clear: 'frame-build', hubclear: 'frame-build',
};
// checks that ask for a physical change when you build (flagged in the design panel too)
export const BUILD_ACTION = new Set(['xt60', 'w-battconn', 'w-polarity', 'w-dclead', 'w-escgauge', 'w-rcin', 'cg', 'crate', 'pdb', 'adapter', 'propsize', 'coaxmount', 'w-spin']);
export const stepForCheck = (id) => CHECK_STEP[id] || 'prep-notes';

// ---------------------------------------------------------------- the kit: parts, extras, tools
export function kitList(a, printed, byId = {}) {
  const { r, build } = a, plan = wiringPlan(a), av = build.avionics || {}, S = r.pack.S;
  const items = [];
  const add = (group, name, qty = 1, note = '', optional = false) => items.push({ key: `${group}:${name}`.toLowerCase(), group, name, qty, note, optional });
  const roleOf = (item) => {
    if (item === r.frame.name) return 'Frame';
    if (item === r.motor.id) return 'Motor';
    if (item === r.esc.id) return 'Speed controller (ESC)';
    if (item.startsWith(r.prop.id)) return 'Propeller blades';
    if (r.adapter && item === r.adapter.id) return 'Prop adapter';
    if (item === r.pdb.name) return r.pdb.id === 'kore' ? 'Carrier board' : 'Power module';
    const av = Object.entries(build.avionics || {}).find(([id, on]) => on && GUIDE[id] && item.includes((avionicsFor(build,id)?.name) || '§'));
    return av ? { cube: 'Flight controller', here4: 'GPS and compass', gpsmast: 'GPS mast', cubeid: 'Remote ID', ruko: 'Remote ID', rx: 'Radio receiver', sik: 'Telemetry radio', ubec: 'Voltage regulator (UBEC)', rail: 'Payload rail' }[av[0]] || '' : '';
  };
  for (const b of bomRows(a, printed)) {
    if (b.item.startsWith('Printed:')) { add('3D-printed parts', b.item.replace(/^Printed: /, ''), b.qty); continue; }
    if (b.item.startsWith('Battery')) { add('Drone parts', `Battery: ${b.item.replace(/^Battery /, '')}`, b.qty, `with ${plan.currents.battConn} connectors, able to deliver about ${plan.currents.iMax.toFixed(0)} A (check its C rating)`); continue; }
    const role = roleOf(b.item);
    add('Drone parts', role ? `${role}: ${b.item}` : b.item, b.qty);
  }
  add('To fly it', av.rx ? 'FrSky ACCESS radio transmitter (pairs with the Archer R10 Pro)' : 'Radio transmitter and matching receiver', 1, av.rx ? 'The receiver lists compatibility with FrSky ACCESS transmitters' : '');
  add('To fly it', `LiPo balance charger that handles ${S}S`);
  add('To fly it', 'LiPo-safe charging bag or metal box');
  add('To fly it', 'Windows laptop with Mission Planner (or QGroundControl on a laptop or tablet)', 1, av.sik ? 'Plug the ground telemetry radio into it' : 'Connects by USB for setup');
  add('To fly it', `Spare ${r.prop.id} blade set`, 1, 'Props are the first thing to break', true);
  const xt = byId.xt60;
  if (xt && xt.level !== 'pass') add('Wiring and fixings', `${plan.currents.battConn.split(' (')[0]} connector pair`, Math.max(1, r.pack.P) + 1, 'To replace the PM07 XT60 (one for the drone, one per battery)');
  if (plan.carrier.id === 'kore') add('Wiring and fixings', `${plan.currents.battGauge} silicone wire, red and black`, 1, 'For the battery leads to the carrier');
  add('Wiring and fixings', 'Heat-shrink tubing, assorted sizes');
  add('Wiring and fixings', 'Cable ties');
  add('Wiring and fixings', 'Battery strap (non-slip)', Math.max(1, r.pack.P));
  add('Wiring and fixings', 'Vibration-damping pads or foam tape for the flight controller');
  add('Wiring and fixings', 'Medium-strength (blue) threadlocker', 1, 'For metal screws into metal; keep it off plastic');
  add('Tools', 'Temperature-controlled soldering iron (60 W or more) and solder', 1, 'Thick battery wires need a lot of heat');
  add('Tools', 'Hex drivers to fit the frame and motor screws');
  add('Tools', 'Wire cutters and strippers');
  add('Tools', 'Heat gun (for heat-shrink)');
  add('Tools', 'Multimeter', 1, 'Polarity, short circuits and battery voltage');
  add('Tools', 'Smoke stopper (fused test lead) or a current-limited bench supply', 1, 'For the first power-up');
  add('Tools', 'Safety glasses');
  add('Tools', 'Fire extinguisher or a bucket of sand', 1, 'Near where you charge and test');
  add('Tools', 'Clamp meter', 1, 'Only to calibrate the current reading', true);
  add('Tools', 'Prop balancer', 1, 'Smoother flight, less vibration', true);
  return items;
}

// ---------------------------------------------------------------- the guide
// a: analysis, checks: design + wiring checks, printed: printed-part analysis
export function buildGuide(a, checks = [], printed = null) {
  const { r, build } = a, plan = wiringPlan(a), av = build.avionics || {};
  const n = a.rotors.length, S = r.pack.S, cur = plan.currents, kore = plan.carrier.id === 'kore', pix = plan.carrier.id === 'pix6c';
  const board = pix ? 'PM02' : 'PM07', fc = pix ? 'Pixhawk 6C' : 'Cube', gps = pix ? 'GPS' : 'Here4', boardSrc = pix ? SRC.pix6c : SRC.pm07;
  const byId = Object.fromEntries(checks.map((c) => [c.id, c]));
  const blocked = checks.filter((c) => c.level === 'fail');
  const notes = checks.filter((c) => c.level === 'warn');
  const linkRows = (pred) => plan.links.filter(pred);
  const once = (rows) => rows.filter((l) => !/^(escP|ph|sig)\d+$/.test(l.id) || /^(escP|ph|sig)1$/.test(l.id)).map((l) => {
    const multi = /^(escP|ph|sig)1$/.test(l.id) && n > 1, nn = (s) => (multi ? s.replace(/\b1\b/, 'n').replace(/ \((CW|CCW)\)/, '') : s);
    return `<b>${esc(nn(l.from))}</b> → <b>${esc(nn(l.to))}</b>${multi ? ` (× ${n})` : ''}: ${esc(l.conn)}${l.wire && l.wire !== '—' ? `, ${esc(l.wire)}` : ''}.${l.conf !== 'H' ? ' <i>Check this against your part.</i>' : ''}`;
  });
  const mr = motorRows(a);
  const stages = [];
  const stage = (id, icon, title, intro, steps) => stages.push({ id, icon, title, intro, steps: steps.filter(Boolean) });
  const step = (o) => ({ slots: [], do: [], src: [], ...o });

  // ---- 0. before you start
  stage('prep', '🧰', 'Before you start', 'Safety, parts and tools. Nothing gets plugged in yet.', [
    step({ id: 'prep-safety', title: 'Safety rules for the whole build', do: [
      '<b>Propellers stay off</b> until the very last stage. A spinning prop can cut deeply, and motors can start unexpectedly during setup.',
      'Charge LiPo batteries with a balance charger, <b>never unattended</b>, inside a LiPo-safe bag or metal box, on a surface that cannot burn.',
      'Never use a puffy, dented or damaged battery. Store batteries at storage charge (your charger\'s "storage" mode), not full.',
      'Wear safety glasses when soldering and testing. Keep a fire extinguisher or a bucket of sand nearby.',
    ], why: 'Most drone-building injuries come from spinning props and battery fires. These habits prevent nearly all of them.' }),
    step({ id: 'prep-kit', title: 'Check your parts and tools', kit: true, do: [
      'Tick off everything you already have. Whatever is left becomes your shopping list.',
      'Unbox the electronics and check each part against its name. Keep the manuals: you will need them.',
    ], why: 'The parts list from the design covers the drone itself. You also need a transmitter, a charger, connectors and a few tools, which are easy to forget.' }),
    notes.some((c) => stepForCheck(c.id) === 'prep-notes') ? step({ id: 'prep-notes', title: 'Read the notes from your design', notes: true, do: [
      'Your design passes, but the checks raised the points below. None stops the build; each is worth knowing before you buy or build.',
    ] }) : null,
    step({ id: 'prep-rules', title: 'Check the rules where you will fly', do: [
      `Your drone weighs about <b>${a.mp.mass.toFixed(1)} kg</b>. In many countries, drones over 250 g must be registered, need Remote ID, and may only fly in certain places and at limited heights.`,
      'Look up your national aviation authority\'s drone pages before the first outdoor flight, and register if required.',
    ], src: [SRC.faa, SRC.easa, SRC.caa, SRC.tc, SRC.casa], why: 'Rules differ by country and change over time, so check the official source rather than a summary.' }),
  ]);

  // ---- 1. frame
  stage('frame', '✚', 'Frame', 'The skeleton everything else bolts onto.', [
    step({ id: 'frame-build', title: `Assemble the ${esc(r.frame.name)}`, slots: ['frame', 'gear'], do: [
      'Follow the frame maker\'s manual for the arms, centre plates and landing gear.',
      'Use blue threadlocker on metal screws going into metal. Keep it off plastic parts: some threadlockers crack them.',
      'If the arms fold, check that each one locks firmly and does not wobble.',
      r.layout.frameClass === 4 ? 'This is a coaxial X8: each arm carries one motor on top and one underneath.' : `This frame has ${n} arms, one motor on each.`,
    ], why: 'A loose arm vibrates, and vibration confuses the flight controller\'s sensors.' }),
    (printed?.summaries || []).length ? step({ id: 'frame-printed', title: 'Print and fit your custom parts', slots: ['printed'], do: [
      ...printed.summaries.map((s) => `${s.count} × ${esc(TEMPLATES[s.part.template]?.name || s.part.template)} in ${esc(MATERIALS[s.part.material]?.name || s.part.material)}, ${esc(s.part.infill)}% infill`),
      'Print with the material and infill set in the design. Check the fit before tightening screws.',
      'Treat printed parts as untested: pull and twist each one by hand, and inspect them after every early flight.',
    ], why: 'Printed plastic is weaker along its layers and softens in the sun.' }) : null,
  ]);

  // ---- 2. motors
  stage('motors', '⚙', 'Motors', 'Motors and prop adapters go on now. The blades wait until the last stage.', [
    step({ id: 'motor-mount', title: `Mount the ${n} motors (${esc(r.motor.id)})`, slots: ['motor'], explode: 0.2, do: [
      'Bolt each motor to its arm mount with the screws that came with the motor or frame.',
      '<b>Check the screw length</b>: a screw that is too long touches the motor\'s windings and shorts it. After fitting, turn each motor by hand. It must spin freely with no scraping.',
      'Use blue threadlocker on the motor screws.',
      'Run the three motor wires along the arm towards the centre. Any motor can go on any arm: the numbering is set later, when you plug in the signal leads.',
    ], why: 'Motors vibrate hard. Screws without threadlocker work loose.' }),
    r.adapter && !r.prop.screw ? step({ id: 'motor-adapters', title: `Fit the prop adapters (${esc(r.adapter.id)}), no blades yet`, slots: ['prop', 'motor'], do: [
      `Fit one adapter to each motor. These ${r.prop.blades}-blade adapters take ${esc(r.adapter.screw || build.bladeScrew || '')} blade screws: check they match your blades.`,
      'Leave the blades in their box until the "First flight" stage.',
    ], src: [SRC.kdeProps] }) : null,
  ]);

  // ---- 3. power
  const xt = byId.xt60;
  const connStep = !!xt && xt.level !== 'pass';
  const conn = BATT_CONNECTORS.find((c) => c.id === cur.battConn) || { id: cur.battConn };
  stage('power', '⚡', 'Power wiring', 'Battery power to every motor. This is the soldering stage: work slowly and check polarity twice.', [
    connStep ? step({ id: 'power-connector', title: `Fit a stronger battery connector (${esc(conn.id)})`, slots: ['battery', 'pdb'], fix: true, do: [
      `This drone draws about ${cur.iHov.toFixed(0)} A in a hover and up to <b>${cur.iMax.toFixed(0)} A</b> at full throttle. Holybro rates the PM07's XT60 and its 12 AWG lead for <b>30 A continuous</b>, 60 A for under a minute.`,
      `Fit ${/^[AEIOUX]/.test(conn.id) ? 'an' : 'a'} <b>${esc(conn.id)}</b> instead${conn.cont ? ` (rated ${conn.cont} A continuous, ${conn.burst} A burst)` : ''}: cut off the XT60, solder the new connector to the lead, and fit the same connector to ${r.pack.P > 1 ? 'every battery' : 'the battery'}.`,
      'Red is positive (+), black is negative (−). Slide heat-shrink onto the wire before soldering, then shrink it over each joint.',
      'Even with the new connector, avoid long bursts of full throttle: the lead keeps its 30 A rating unless you replace it with thicker wire.',
    ], src: [SRC.pm07], why: 'An undersized connector or lead heats up at full throttle and can melt or start a fire.' }) : null,
    step({ id: 'power-escs', title: `Mount the ${n} speed controllers (${esc(r.esc.id)})`, slots: ['esc'], do: [
      'The model shows one ESC per motor around the central board. Check actual space, cable reach and cooling against the ESC manual before choosing a mounting point.',
      `Keep each ESC's battery-side power leads to <b>305 mm (12 in) or less</b>. Longer leads need an extra capacitor${/^KDE/.test(r.esc.id) ? ' (KDE)' : ''}.`,
      'Hold them on with cable ties. They must not touch the propeller\'s path.',
    ], src: /^KDE/.test(r.esc.id) ? [SRC.kdeEsc] : [], why: 'ESCs get hot when they carry big currents; moving air keeps them within their rating.' }),
    step({ id: 'power-solder', title: kore ? 'Solder the battery and ESC power leads to the carrier' : pix ? 'Connect the ESC power leads to the distribution board' : 'Solder the ESC power leads to the power module', slots: ['pdb', 'esc', 'battery'], explode: 0.3, do: [
      ...once(linkRows((l) => l.kind === 'power' && l.id !== 'pm07fmu' && l.slot !== 'ubec' && (kore || !connStep || l.slot !== 'battery'))),
      kore ? '<b>Watch polarity</b>: the Kore carrier has no reverse-polarity protection.' : pix ? 'In the X500 V2 kit these leads plug in. With other parts you solder them to the board.' : 'The PM07 has pads for up to 8 ESCs.',
      '<b>Before any battery goes near it</b>: set your multimeter to continuity and check there is no short between + and −.',
    ], src: kore ? [] : [boardSrc], why: 'A reversed or shorted power lead destroys electronics the moment the battery is connected.' }),
    step({ id: 'power-motors', title: 'Connect the motor wires to the ESCs', slots: ['motor', 'esc'], do: [
      ...once(linkRows((l) => l.kind === 'phase')),
      'The order of the three wires does not matter yet. You fix the spin direction in the motor test by swapping any two of them.',
    ], src: [SRC.motors] }),
    av.ubec ? step({ id: 'power-ubec', title: 'Wire the UBEC (power for accessories)', slots: ['ubec'], do: [
      ...once(linkRows((l) => l.slot === 'ubec')),
      'Set its output voltage to suit what it powers before connecting anything to it.',
    ] }) : null,
  ]);

  // ---- 4. flight controller and sensors
  const sigTable = { motors: mr };
  stage('fc', '◎', 'Flight controller and sensors', 'The brain, its senses and its radio links.', [
    step({ id: 'fc-mount', title: 'Mount the flight controller', slots: ['cube'], do: [
      `Mount the ${fc} at the centre of the frame with the <b>arrow pointing to the front</b>, on ${pix ? 'the foam pads supplied with it' : 'vibration-damping pads or mounts'}.`,
      ...once(linkRows((l) => l.id === 'pm07fmu')),
    ], why: 'The flight controller measures every tilt and shake. It needs to sit at the centre, facing forward, and be isolated from motor vibration.' }),
    step({ id: 'fc-signal', title: 'Plug in the motor signal leads in the right order', slots: ['esc', 'cube'], table: 'motors', do: [
      `Motor numbers describe positions. MAIN numbers identify output pins${pix ? ' (numbered 1 to 8 on the PWM board, whose ten-wire cable goes to I/O PWM OUT on the Pixhawk 6C)' : ''}. In this plan, <b>MAIN 1 drives motor 1</b>, and so on. Find each motor's place in the table below, and plug its ESC into that MAIN number.`,
      'The motor numbers come from ArduPilot\'s layout for this frame, not from which arm is nearest.',
    ], src: [SRC.motors], why: 'If two leads are swapped, the flight controller speeds up the wrong motor and the drone flips on take-off.' }),
    av.here4 ? step({ id: 'fc-gps', title: 'Mount the GPS and compass', slots: ['here4', 'gpsmast'], do: [
      `Mount the ${gps} on ${av.gpsmast ? 'the GPS mast' : 'a raised mount'}, <b>arrow forward</b>, as far as you can from power wires: their current disturbs the compass.`,
      ...once(linkRows((l) => l.slot === 'here4')),
      pix ? 'The safety switch and buzzer are built into this GPS.' : 'Here4 has no safety switch. Verify your external safety switch arrangement before testing.',
    ], src: [pix ? SRC.pix6c : SRC.here4] }) : null,
    av.rx ? step({ id: 'fc-radio', title: 'Fit the radio receiver', slots: ['rx'], do: [
      ...once(linkRows((l) => l.slot === 'rx')),
      ...(kore ? ['Kore labels the receiver input PPM. Its SBUS header is an output.'] : []),
      'Keep the antenna tips clear of carbon fibre and metal, and point them in different directions.',
      'You pair it with the transmitter in the setup stage. The Archer R10 Pro works with FrSky ACCESS transmitters.',
    ], src: [SRC.archer,kore?SRC.kore:pix?SRC.pix6c:SRC.adsb] }) : null,
    av.sik ? step({ id: 'fc-telemetry', title: 'Fit the telemetry radio', slots: ['sik'], do: [
      ...once(linkRows((l) => l.slot === 'sik')),
      'The second radio of the pair stays on the ground and plugs into your laptop by USB. Holybro\'s air and ground radios are interchangeable.',
    ], src: [SRC.sik] }) : null,
    av.cubeid || av.ruko ? step({ id: 'fc-rid', title: 'Fit the Remote ID module', slots: [av.cubeid ? 'cubeid' : 'ruko'], do: [
      ...once(linkRows((l) => l.slot === 'cubeid' || l.slot === 'ruko')),
      'Register its serial number where your rules require it (see "Check the rules where you will fly").',
    ] }) : null,
    step({ id: 'fc-battery', title: 'Fit the battery mount and check the balance', slots: ['battery', 'payload'], do: [
      `Strap the ${S}S battery to the top deck. The payload mount sits below the frame. Check clearance and balance with both in place.`,
      'Balance check: with the battery fitted, lift the drone by its centre. It should hang level. If it tips, move the battery towards the high side until it does not.',
    ], why: 'If the balance point is off-centre, the motors on the heavy side work harder and reach their limit first.' }),
    step({ id: 'fc-tidy', title: 'Tidy and secure every wire', slots: ['frame'], do: [
      'Cable-tie loose wires so nothing can reach a propeller.',
      'Protect wires where they cross the sharp edges of carbon plates. Carbon fibre also conducts electricity.',
      'Give every plug a gentle tug: it should not come out.',
    ] }),
  ]);

  // ---- 5. software (USB power, no battery)
  const kde = /^KDE/.test(r.esc.id);
  stage('setup', '💻', 'Mission Planner & radio setup', 'Remove the propellers. Use USB with the flight battery disconnected. If a device needs separate power, defer its checks until the protected power test and follow the board manual.', [
    step({ id: 'sw-firmware', title: 'Install Mission Planner and the ArduCopter firmware', slots: ['cube'], do: [
      'Install Mission Planner on Windows. These menus are for Mission Planner. If updating an existing controller, back up its configuration first.',
      `Connect the ${fc} by USB. In Mission Planner, open <b>SETUP → Install Firmware</b>, click the picture that matches your frame, and confirm. This installs the latest stable ArduCopter.`,
      'Do not press Connect while the firmware is loading.',
    ], src: [SRC.setup, SRC.firmware] }),
    step({ id: 'sw-params', title: 'Load this drone\'s settings', slots: ['cube'], params: true, do: [
      'After installation, connect to the controller. In <b>CONFIG → Full Parameter List</b>, use <b>Save to file</b> to back up its current settings.',
      'Review the suggested file alongside the backup and the documentation for your firmware and hardware. Compare frame geometry, output assignments, power sensor and failsafe actions. Simulator estimates need verification.',
      'Use <b>Load from file</b> only for reviewed settings. Inspect the changes before <b>Write Params</b>. Stop if a name or value is unfamiliar. Reboot as required, reconnect and read back the values.',
      `Check <b>SETUP → Mandatory Hardware → Frame Type</b> against the real frame (FRAME_CLASS ${r.layout.frameClass}, ${esc(r.layout.name)}). Verify the controller orientation before calibrating.`,
    ], src: [SRC.frame, SRC.parameters] }),
    step({ id: 'sw-accel', title: 'Calibrate the accelerometer', slots: ['cube'], do: [
      'Open <b>SETUP → Mandatory Hardware → Accel Calibration</b> and follow the prompts: place the drone level, then on its left and right sides, nose down, nose up and on its back.',
      'Keep each pose still until accepted. Check for calibration success. Then run <b>Calibrate Level</b> with the drone sitting level.',
    ], src: [SRC.accel] }),
    step({ id: 'sw-compass', title: 'Check and calibrate the compass', slots: av.here4 ? ['here4'] : ['cube'], do: [
      'Check which compasses are detected and enabled. If an expected sensor is missing, resolve that first. Work outdoors away from vehicles, steel and reinforced concrete. If GPS is installed, wait for a good fix.',
      'In <b>SETUP → Mandatory Hardware → Compass</b>, press <b>Start</b> under Onboard Mag Calibration and rotate the drone so that each side points down in turn, until you hear the rising tones.',
      'Reboot when it asks. If the drone is too heavy to turn over, ArduPilot\'s "Large Vehicle MagCal" uses the GPS and the drone\'s true heading instead.',
    ], src: [SRC.compass] }),
    step({ id: 'sw-bind', title: 'Set up the handheld transmitter', slots: ['rx'], do: [
      'Create a separate model on the transmitter. Use independent channels without aircraft mixing. Check the stick layout in its channel monitor.',
      av.rx ? 'For the Archer R10 Pro, check transmitter and firmware compatibility. Follow the FrSky ACCESS instructions to register and bind the receiver. Binding pairs the two radios.' : 'This design has no selected receiver. For manual flight, add a compatible receiver and follow the transmitter and receiver manuals to pair them.',
      'Assign a three-position switch to the mode channel (usually channel 5). Verify the receiver reports signal loss instead of holding the last commands. Follow its manual for a range check before flight.',
    ], src: [SRC.radio, SRC.switches, SRC.radioFs, ...(av.rx ? [SRC.archer] : [])] }),
    step({ id: 'sw-radio', title: 'Calibrate the radio channels', slots: ['rx'], do: [
      'Keep propellers off and the aircraft disarmed. In <b>SETUP → Mandatory Hardware → Radio Calibration</b>, move one stick axis at a time. No bars moving? Check receiver power, binding, output protocol and input wiring before continuing.',
      'Verify the channel labels. Roll, yaw and throttle bars follow the stick. The pitch bar moves the opposite way. Correct mapping or direction errors before calibration.',
      'Select <b>Calibrate Radio</b>. Move sticks, switches and knobs through their full travel. Follow the prompts, centre the steering controls and lower throttle fully when asked. Check the recorded endpoints and centres.',
    ], src: [SRC.radio] }),
    step({ id: 'sw-modes', title: 'Choose your flight modes', do: [
      'Open <b>SETUP → Mandatory Hardware → Flight Modes</b>. Move the switch through each position. Assign modes to the highlighted slots, save and verify each position again while disarmed.',
      'Stabilize levels the aircraft when steering is released. AltHold helps maintain altitude. ' + (av.here4 ? 'Loiter also holds position. Only use Loiter or return to launch (RTL) after confirming position, heading and home.' : 'Without a verified position source, avoid position-dependent modes such as Loiter and return to launch (RTL).'),
    ], src: [SRC.modes, SRC.switches] }),
    step({ id: 'sw-esc', title: 'Speed controller calibration', do: kde ? [
      'KDE says its UAS ESCs are factory calibrated and recognise the throttle signal automatically, so the ArduPilot ESC calibration should not be needed.',
      'In the motor test (bench stage), all motors should start together at the same low throttle. If they do not, follow the ESC manual or ArduPilot\'s ESC calibration page, with the props off.',
    ] : [
      'Most PWM speed controllers need calibrating once, so they all agree on what "zero" and "full" throttle mean. Follow ArduPilot\'s ESC calibration page, with the <b>props off</b>.',
    ], src: kde ? [SRC.kdeEsc, SRC.esc] : [SRC.esc] }),
    step({ id: 'sw-failsafe', title: 'Check the failsafes', do: [
      `The suggested file proposes: <b>low battery → ${av.here4 ? 'return home (RTL)' : 'land'}</b>, <b>critical battery → land</b>, and <b>radio signal lost → ${av.here4 ? 'return home (RTL)' : 'land'}</b>.`,
      'Look them over in <b>SETUP → Mandatory Hardware → Failsafe</b>. You test the radio failsafe in the bench stage.',
    ], src: [SRC.battFs, SRC.radioFs], why: 'Failsafes are what the drone does by itself when something goes wrong, so you never have to improvise.' }),
  ]);

  // ---- 6. bench tests: battery on, props off
  const motorFix = byId['w-spin'];
  stage('bench', '🔌', 'Bench tests', 'The first time the battery is connected. Props still off.', [
    step({ id: 'bench-smoke', title: 'First power-up through a smoke stopper', slots: ['battery', 'pdb'], do: [
      'Connect the battery through a <b>smoke stopper</b> (a fused test lead) the first time. If there is a short, the fuse blows instead of your electronics.',
      'Listen for the ESC start-up beeps and watch the flight controller\'s lights. If anything smells hot or a fuse blows, disconnect and recheck the power wiring.',
    ], why: 'This is the moment a wiring mistake shows up. A smoke stopper turns an expensive mistake into a cheap fuse.' }),
    step({ id: 'bench-battmon', title: 'Calibrate the battery reading', slots: ['battery'], do: [
      'Measure the battery voltage with your multimeter.',
      'In <b>SETUP → Optional Hardware → Battery Monitor</b>, adjust the measured voltage until Mission Planner shows the same value as your meter.',
      'If you have a clamp meter, compare the current reading in the same way.',
    ], src: [SRC.battMon], why: 'The failsafes rely on this reading. If it is wrong, the drone does not know when the battery is low.' }),
    step({ id: 'bench-motors', title: 'Motor test: order and spin direction', slots: ['motor'], table: 'motors', do: [
      '<b>Props off.</b> Open Mission Planner\'s <b>Motor Test</b> (under SETUP → Optional Hardware). Each button spins one motor for a few seconds.',
      `The test starts with the first motor to the right of straight ahead and goes clockwise${mr.coax ? ' (on an X8, the top front-right motor first)' : ''}. Check that each motor that spins is in the place shown in the table, and turns the way it says (look from above).`,
      'If the wrong motor spins, move the signal leads. If a motor spins the wrong way, <b>swap any two of its three motor wires</b>.',
      'If nothing spins, raise the test throttle to 10%, then 15%.',
      motorFix && motorFix.level !== 'pass' ? `<b>Note:</b> ${esc(motorFix.detail)}` : '',
    ].filter(Boolean), src: [SRC.motors] }),
    step({ id: 'bench-failsafe', title: 'Test the radio failsafe', do: [
      '<b>Remove all propellers and keep the aircraft disarmed.</b> Check the receiver’s signal-loss configuration against the radio failsafe guide. Monitor the receiver status and failsafe messages using the documented test for your receiver.',
      'A ground test does not always produce a flight mode change. A landed vehicle may disarm. Confirm the link is restored and all controls respond. Stop if the receiver holds stale commands or signal loss is not detected. Never bypass arming checks.',
    ], src: [SRC.radioFs, SRC.arming] }),
  ]);

  // ---- 7. first flight
  const tw = a.max.tw, pair = byId.pair;
  stage('flight', '✈', 'First flight', 'Props on, outside, slowly.', [
    step({ id: 'flight-sim', title: 'Practise in the simulator first', fly: true, do: [
      'Fly this design in the <b>Fly</b> tab: take off, hover, and land in Stabilize and AltHold until it feels easy. The drills give you something to aim for.',
    ], why: 'Crashing in a simulator is free.' }),
    step({ id: 'flight-props', title: 'Fit the propellers', slots: ['prop'], do: [
      'Each motor gets the blade that matches its spin in the motor table: <b>CW blades on CW motors, CCW blades on CCW motors</b>.',
      'The thicker, rounded edge of each blade leads: it faces the direction the motor turns.',
      r.prop.screw === 'lock' ? 'Push each propeller down on its hub and twist it until it locks. Pull gently: it must not come off.' : 'Tighten the blade screws to the maker\'s instructions, then check each blade cannot move.',
    ], table: 'motors', src: [SRC.motors, ...(r.prop.screw ? [] : [SRC.kdeProps])], why: 'A blade on the wrong motor pushes air upwards: the drone flips the moment it tries to lift.' }),
    step({ id: 'flight-check', title: 'Pre-flight checklist', do: [
      'Battery fully charged and strapped down. Props tight. Nothing loose.',
      'A large open space, away from people, buildings and roads, with no wind for the first flight.',
      av.here4 ? 'Wait for a GPS lock before arming, so RTL can work.' : 'Remember: without GPS the drone cannot hold its position or return home.',
      'Stand well back, behind the drone, so its left and right match yours.',
    ], src: [SRC.arming] }),
    step({ id: 'flight-first', title: 'First hover', do: [
      'In <b>Stabilize</b> or <b>AltHold</b>, arm (throttle down and yaw right for 5 seconds), then raise the throttle slowly until it lifts. Hover about 1 m up for a minute, then land.',
      `It should hover at about <b>${Math.round(a.hover.throttleMax * 100)}% throttle</b> (this design's estimate) and stay roughly level.`,
      'If it tips over the moment it lifts, cut the throttle: a motor is in the wrong output, spins the wrong way, or has the wrong blade. Recheck the motor test.',
      'If it wobbles or shakes, land and see the next step before flying again.',
      tw < 1.7 ? `<b>Note:</b> this design has modest spare lift (${tw.toFixed(1)}× its weight), so take off and climb gently.` : '',
      pair && pair.level !== 'pass' ? '<b>Note:</b> this motor and prop pair has no measured test data, so its real thrust may differ from the estimate.' : '',
    ].filter(Boolean), src: [SRC.first, SRC.modes] }),
    step({ id: 'flight-tune', title: 'Check vibration, then tune', do: [
      'After a few short hovers, download the flight log and check vibration: ArduPilot calls below 30 m/s/s normally acceptable, and clipping should stay at zero.',
      'Follow ArduPilot\'s tuning process. When the drone flies steadily in AltHold, run <b>AutoTune</b> on a calm day in a large open space.',
    ], src: [SRC.vibration, SRC.tuning, SRC.autotune], why: 'Every drone is a little different. Tuning matches the flight controller to your real one.' }),
  ]);

  // attach the checks that need action to the step where you do the work
  const byStep = {};
  for (const c of [...blocked, ...notes]) (byStep[stepForCheck(c.id)] ||= []).push(c);
  for (const s of stages) for (const st of s.steps) {
    st.checks = (byStep[st.id] || []).map((c) => ({ id: c.id, level: c.level, title: c.title, value: c.value, detail: c.detail, why: CHECK_HELP[c.id]?.why || '', fix: CHECK_HELP[c.id]?.fix || [], src: c.src }));
  }
  // notes whose step is not part of this build fall back to the general notes step
  const ids = new Set(stages.flatMap((s) => s.steps.map((st) => st.id)));
  const orphan = [...blocked, ...notes].filter((c) => !ids.has(stepForCheck(c.id)));
  if (orphan.length) {
    let host = stages[0].steps.find((st) => st.id === 'prep-notes');
    if (!host) { host = step({ id: 'prep-notes', title: 'Read the notes from your design', notes: true, do: ['The checks raised the points below. Read them before you buy or build.'], checks: [] }); stages[0].steps.splice(2, 0, host); }
    host.checks.push(...orphan.map((c) => ({ id: c.id, level: c.level, title: c.title, value: c.value, detail: c.detail, why: CHECK_HELP[c.id]?.why || '', fix: CHECK_HELP[c.id]?.fix || [], src: c.src })));
  }
  const kit = kitList(a, printed, byId);
  return { name: build.name, blocked, stages, kit, motors: mr, plan, steps: stages.flatMap((s) => s.steps) };
}
