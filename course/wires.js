// Which plug goes where, for each set of brain and power board. Used by chapter 5, the build plan and the tests.
// The boards themselves are in boards.js. The maker's diagram always wins.
import { motorRows } from '../js/assemble.js';
import { carrierFor } from '../js/wiring.js';
import { SCENES, portsOn, fits, kindOf } from './boards.js';

const KIT = {
  pm02: { names: { batt: 'PM02 battery plug (XT60)', esc: 'Distribution board outputs (XT30)', pdbin: 'Distribution board input, BAT IN', main: 'I/O PWM OUT', pwm: 'PWM board, outputs 1 to 8' }, gps: 'gps',
    src: ['Pixhawk 6C wiring quick start', 'https://docs.px4.io/main/en/assembly/quick_start_pixhawk6c'] },
  kore: { names: { batt: 'MAIN PWR pads', esc: 'ESC pads at the corners', main: 'MAIN 1 to 8, at the corners' }, gps: 'can1',
    src: ['Kore carrier board manual', 'https://docs.cubepilot.org/carrier-boards/kore-carrier-board'] },
  pm07: { names: { batt: 'PM07 battery plug (XT60)', esc: 'PM07 ESC pads' }, gps: 'can1',
    src: ['PM07 quick start', 'https://docs.px4.io/main/en/power_module/holybro_pm07_pixhawk4_power_module.html'] },
};

const HOT = ['battery', 'escp', 'pmout'], LIVE = ['batt', 'esc', 'pdbin'];
const WHY = {
  'battery>esc': 'These carry power out to the motors. The battery has its own input.',
  'battery>pdbin': 'The motors would run, but the flight controller would get no power and could not read the battery. The battery goes into the power module first.',
  'battery>power': 'This socket takes about 5 volts. The full battery would destroy the flight controller.',
  'battery>main': 'These pins only carry tiny signals. Battery voltage here would destroy the flight controller.',
  'escp>batt': 'That is where the battery comes in. The speed controllers take power from the outputs.',
  'escp>pdbin': 'That is the way in, from the power module. The speed controllers use the outputs around it.',
  'escp>power': 'That socket feeds the flight controller. It could never carry motor current.',
  'escp>main': 'Those are signal pins. The thin signal leads go there, and the thick power leads do not.',
  'pmout>batt': 'That is the way in, from the battery. This lead carries the power out.',
  'pmout>esc': 'Those are the outputs to the motors. This lead feeds the whole board, so it goes into the input.',
  'sense>batt': 'That plug carries tens of amps. This cable is far too thin.',
  'sense>esc': 'Those carry full battery voltage. This cable carries about 5 volts to the flight controller.',
  'sense>pdbin': 'That plug carries tens of amps at battery voltage. This cable is far too thin.',
  'sense>main': 'Those pins send signals to the motors. The flight controller takes its power at POWER1.',
  'sense>power2': 'That is the backup supply. The flight software reads the battery at POWER1.',
  'sense>source2': 'That is the second output of the same board. The cable runs from here to the flight controller.',
  'sense>source': 'This is where the cable starts. The other end goes to the flight controller.',
  'esc>main': 'These leads have single three-pin plugs. They go into the PWM board, and its ten-wire cable goes here.',
  'esc>rc': 'That is where your stick commands come in. The motors listen on the outputs.',
  'esc>sbus': 'One SBUS wire is for other devices. Each speed controller needs its own numbered pin.',
  'esc>aux': 'Those are extra outputs, for things like a camera trigger. The motors use MAIN.',
  'pwmc>fmu': 'Those are the extra outputs. Motors 1 to 8 are on I/O PWM OUT.',
  'pwmc>gps': 'It has ten pins too, but it is for the GPS. Read the label before you push.',
  'pwmc>pwm': 'Those pins are for the speed controllers. This cable runs from the back of the PWM board to the flight controller.',
};
const RX_SBUS = { kore: 'A trap! On this board the SBUS pins are an output. The receiver goes to the pins marked PPM.', any: 'A trap! This one is an output. The receiver sends SBUS in, at the receiver input.' };
const USUAL = {
  usb: 'Keep USB free for setting up from your computer.', sbus: 'That is an output for other devices.', main: 'Those pins send orders to the motors.', pwm: 'Those pins send orders to the motors.',
  rc: 'That input is for the radio receiver.', telem: 'That socket is for the telemetry radio.', gps: 'That socket is for a GPS that talks over a serial cable.', can1: 'The GPS uses that one.', can2: 'That one is spare or used by Remote ID.',
  dsm: 'That one is only for small Spektrum receivers.', gps2: 'That socket is for a second GPS.', telem2: 'That socket is for a second radio or a computer on board.', telem3: 'That socket is for a third radio or a computer on board.',
  i2c: 'That socket is for small sensors, such as a second compass.', i2c2: 'That socket is for small sensors, such as a second compass.', fmu: 'Those are extra outputs, for things like a camera trigger.', aux: 'Those are extra outputs, for things like a camera trigger.',
  power: 'That socket is the flight controller’s own power supply.', power2: 'That socket is for a backup power supply.', source: 'The thin power cable starts there. It stays as it is.', source2: 'That is a second supply output. It stays free.',
  adc: 'That socket measures a small voltage from a sensor.', spi: 'That socket is for special sensors.', batt2: 'That socket measures a second battery.', j1: 'That socket gives battery voltage to a payload.', j14: 'That socket gives 5.3 volts to a payload.', j19: 'That socket gives 12 volts to a payload.',
  batt: 'The full battery goes in there. It would destroy a small device.', esc: 'Those carry full battery voltage. They would destroy a small device.', pdbin: 'The full battery goes in there. It would destroy a small device.',
};
const CAN = ['can1', 'can2'];
// `used` is the list of cables in this lesson, so the CAN hints name what really goes where.
export const whyNot = (cable, port, used = [], pdb) => {
  if (cable === 'rx' && port === 'sbus') return RX_SBUS[pdb === 'kore' || !pdb ? 'kore' : 'any'];
  if (WHY[`${cable}>${port}`] && !(cable === 'esc' && port === 'main' && pdb && pdb !== 'pm02')) return WHY[`${cable}>${port}`];
  if (HOT.includes(cable) && !LIVE.includes(port)) return 'This socket is for thin wires and small voltages. Battery voltage here would destroy the electronics.';
  const signal = used.some((c) => c.id === 'esc'), owner = CAN.includes(port) && signal && used.find((c) => c.to === port);
  if (CAN.includes(port) && signal) return owner ? `The ${owner.name} goes there.` : 'That one stays free on your drone.';
  if (port === 'gps' && signal && used.some((c) => c.id === 'gps' && c.to === 'gps')) return 'That socket is for the GPS and compass.';
  return USUAL[port] || 'Not that one.';
};

// Pin names, printed under a finished connection. They come from the same tables as the wiring sheet.
const PIN_ID = { power: 'POWER1', gps: 'GPS1', telem: 'TELEM1', can1: 'CAN1', can2: 'CAN2' };
const pinNames = (pdb, port) => { const t = carrierFor(pdb).ports.find((q) => q.id === PIN_ID[port])?.pins; return t ? t.split(' · ') : null; };

export function wiring(a) {
  const { build } = a, pdb = KIT[build.pdb] ? build.pdb : 'pm07', kit = KIT[pdb], av = build.avionics, n = a.rotors.length, pix = pdb === 'pm02', kore = pdb === 'kore', kde = /^KDE/.test(a.r.esc.id);
  const ports = Object.fromEntries(['power', 'signal'].map((side) => [side, portsOn(pdb, side).map((q) => ({ ...q, name: kit.names[q.id] || q.name, kind: kindOf(q.plug) }))]));
  const escEnd = pix ? (kde ? 'Solder an XT30 plug on each pair first' : 'XT30 plugs') : 'Bare ends, soldered';
  const power = [
    { id: 'battery', name: kore ? 'Battery lead' : 'Battery plug', line: kore ? 'Thick, bare ends' : 'XT60, thick wires', end: kore ? 'bare' : 'xt60f', wires: 'rb', to: 'batt', say: 'All the power enters here. Check red to plus and black to minus every single time.' },
    pix && { id: 'pmout', name: 'Power module output', line: 'XT60, thick wires', end: 'xt60f', wires: 'rb', to: 'pdbin', say: 'The power module measures the current on its way through, then this lead feeds the board that shares it out.' },
    { id: 'escp', name: 'Speed controller power leads', line: escEnd, end: pix ? 'xt30m' : 'bare', wires: 'rb', to: 'esc', count: n, say: pix ? `${n} plugs, one for each motor. The board has six equal outputs, so any of them will do.` : `${n} pairs, one toward each motor. Thick wire and solid joints matter most here.` },
    !kore && { id: 'sense', name: 'Thin six-wire cable', line: 'About 5 volts, and battery readings', end: pix ? 'gh6' : 'clik6', to: 'power', say: pix ? 'It powers the flight controller and tells it how full the battery is.' : 'It powers the flight controller and tells it how full the battery is. The Cube’s socket is wider than the one on the PM07, so this cable needs a different plug at each end.' },
  ].filter(Boolean);
  const signal = [
    { id: 'esc', name: 'Speed controller signal leads', line: `${n} three-pin plugs`, end: 'servo', wires: kde ? 'wrb' : 'w-b', to: pix ? 'pwm' : 'main', count: n,
      say: `Motor 1 goes on output 1, motor 2 on output 2, and so on.${kore ? ' Each corner has two outputs, one above the other. Never use the bottom row: it carries 12 volts for lights.' : pix ? ' White faces up, on the row marked S.' : ' Black faces up, and the signal wire is at the bottom.'} The next lesson shows which motor is which.` },
    pix && { id: 'pwmc', name: 'Ten-wire cable', line: 'From the back of the PWM board', end: 'gh10', to: 'main', say: 'One cable carries all eight motor signals. The socket beside it has the same shape, so always read the label.' },
    av.rx && { id: 'rx', name: 'Radio receiver', line: 'Your stick commands', end: pix ? 'gh5' : 'servo', wires: 'yrb', to: 'rc', say: kore ? 'PPM is this board’s receiver input. It reads SBUS receivers too.' : pix ? 'Your commands come in here. Use the receiver cable from the Pixhawk box.' : 'Your commands come in here.' },
    av.here4 && { id: 'gps', name: pix ? 'GPS and compass' : 'Here4 GPS and compass', line: 'Position and direction', end: pix ? 'gh10' : 'gh4', to: kit.gps, say: pix ? 'One plug carries the GPS, the compass and the safety switch.' : 'This GPS talks over CAN, a two-wire network that shrugs off electrical noise.' },
    av.sik && { id: 'sik', name: 'Telemetry radio', line: 'Talks to your laptop', end: 'gh6', to: 'telem', say: 'Now your laptop can show battery level and warnings.' },
    av.cubeid && { id: 'rid', name: 'Remote ID module', line: 'Broadcasts who is flying', end: 'gh4', to: av.here4 && kit.gps === 'can1' ? 'can2' : 'can1', say: 'It shares the drone’s position with the network rules require.' },
  ].filter(Boolean);
  const board = (side, cables) => ({
    cables: cables.map((c) => ({ ...c, pins: pinNames(pdb, c.to) })), ports: ports[side], scene: SCENES[pdb][side],
    why: (c, q) => { const reason = whyNot(c.id, q.id, cables, pdb); return fits(c.end, q.plug) && !q.id.startsWith('source') && !reason.startsWith('A trap') ? `The plug fits here, but this is the wrong place. ${reason}` : reason; },
  });
  const nameOf = (side, id) => ports[side].find((q) => q.id === id).name;
  return {
    src: kit.src, power: board('power', power), signal: board('signal', signal),
    motors: motorRows(a).rows, alone: av.ruko ? 'The Remote ID module runs on its own battery and plugs into nothing.' : '',
    table: [...power.map((c) => ['power', c]), ...signal.map((c) => ['signal', c])].map(([side, c]) => ({ from: c.name, to: nameOf(side, c.to) })),
  };
}
