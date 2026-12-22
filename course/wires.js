// Which plug goes where, for each set of brain and power board. Used by chapter 5, the build plan and the tests.
// Teaching view: grouped by job, not a pin drawing. The maker's diagram always wins.
import { motorRows } from '../js/assemble.js';

const POWER_CABLES = {
  battery: { name: 'Battery lead', line: 'Thick red and black' },
  escp: { name: 'Speed controller power leads', line: 'One red and black pair per motor' },
  sense: { name: 'Thin six-wire cable', line: 'Low voltage and battery readings' },
};
const P = {
  batt: { name: 'Battery input', line: 'Takes the full pack voltage' },
  esc: { name: 'Speed controller outputs', line: 'Plus and minus pairs' },
  power: { name: 'POWER1', line: 'On the flight controller' },
  main: { name: 'Motor outputs 1 to 8', line: 'Signals only' },
  gps: { name: 'GPS1', line: '' }, can1: { name: 'CAN1', line: '' }, can2: { name: 'CAN2', line: '' },
  telem: { name: 'TELEM1', line: '' }, rc: { name: 'RC input', line: '' },
  sbus: { name: 'SBUS', line: '' }, usb: { name: 'USB', line: 'For your computer' },
};
const KIT = {
  pm02: { names: { batt: 'PM02 battery plug (XT60)', esc: 'Distribution board outputs', power: 'POWER1', main: 'I/O PWM OUT 1 to 8', gps: 'GPS1', rc: 'PPM/SBUS RC', telem: 'TELEM1' },
    power: ['main', 'esc', 'batt', 'power'], signal: ['telem', 'main', 'usb', 'gps', 'rc'], gps: 'gps',
    src: ['Pixhawk 6C wiring quick start', 'https://docs.px4.io/main/en/assembly/quick_start_pixhawk6c'] },
  kore: { names: { batt: 'MAIN PWR pads', esc: 'ESC pads at the corners', main: 'MAIN 1 to 8', rc: 'PPM', telem: 'TELEM1' },
    power: ['main', 'esc', 'batt', 'telem'], signal: ['sbus', 'can1', 'main', 'rc', 'telem', 'can2'], gps: 'can1',
    src: ['Kore carrier board manual', 'https://docs.cubepilot.org/carrier-boards/kore-carrier-board'] },
  pm07: { names: { batt: 'PM07 battery plug (XT60)', esc: 'PM07 ESC pads', power: 'POWER1', main: 'MAIN OUT 1 to 8', rc: 'RCIN', telem: 'TELEM1' },
    power: ['main', 'esc', 'batt', 'power'], signal: ['telem', 'can1', 'main', 'usb', 'rc', 'can2'], gps: 'can1',
    src: ['PM07 quick start', 'https://docs.px4.io/main/en/power_module/holybro_pm07_pixhawk4_power_module.html'] },
};

const WHY = {
  'battery>esc': 'These pads carry power out to the motors. The battery has its own input.',
  'battery>power': 'This socket takes about 5 volts. The full battery would destroy the flight controller.',
  'battery>main': 'These pins only carry tiny signals. Battery voltage here would destroy the flight controller.',
  'battery>telem': 'This socket is for a small radio. Battery voltage here would destroy the flight controller.',
  'escp>batt': 'That is where the battery comes in. The speed controllers take power from the outputs.',
  'escp>power': 'That socket feeds the flight controller. It could never carry motor current.',
  'escp>main': 'Those are signal pins. The thin signal leads go there, and the thick power leads do not.',
  'escp>telem': 'That socket is for a radio. It cannot supply a motor.',
  'sense>batt': 'That plug carries tens of amps. This cable is far too thin.',
  'sense>esc': 'Those pads carry full battery voltage. This cable carries about 5 volts to the flight controller.',
  'sense>main': 'Those pins send signals to the motors. The flight controller takes its power at POWER1.',
  'rx>sbus': 'A trap! On this board the SBUS pins are an output. The receiver goes to the pins marked PPM.',
  'rx>main': 'Those pins send orders to the motors. Your stick commands have to come in, not go out.',
  'esc>rc': 'That is where your stick commands come in. The motors listen on the outputs.',
  'esc>sbus': 'One SBUS wire is for other devices. Each speed controller needs its own numbered pin.',
};
const USUAL = { usb: 'Keep USB free for setting up from your computer.', sbus: 'That is an output for other devices.', main: 'Those pins send orders to the motors.', rc: 'That input is for the radio receiver.', telem: 'That socket is for the telemetry radio.', gps: 'That socket is for the GPS and compass.', can1: 'The GPS uses that one.', can2: 'That one is spare or used by Remote ID.' };
const CAN = ['can1', 'can2'];
// `used` is the list of signal cables on this drone, so the CAN hints name what really goes where.
export const whyNot = (cable, port, used = []) => {
  if (WHY[`${cable}>${port}`]) return WHY[`${cable}>${port}`];
  const owner = CAN.includes(port) && used.length && used.find((c) => c.to === port);
  if (CAN.includes(port) && used.length) return owner ? `The ${owner.name} goes there.` : 'That one stays free on your drone.';
  return USUAL[port] || 'Not that one.';
};

export function wiring(a) {
  const { build } = a, kit = KIT[build.pdb] || KIT.pm07, av = build.avionics, n = a.rotors.length;
  const port = (id) => ({ id, ...P[id], name: kit.names[id] || P[id].name });
  const power = [{ id: 'battery', to: 'batt', say: 'All the power enters here. Check red to plus and black to minus every single time.' },
    { id: 'escp', to: 'esc', say: `${n} pairs, one toward each motor. Thick wire and solid joints matter most here.` },
    kit.power.includes('power') && { id: 'sense', to: 'power', say: 'It powers the flight controller and tells it how full the battery is.' }]
    .filter(Boolean).map((c) => ({ ...POWER_CABLES[c.id], ...c }));
  const signal = [{ id: 'esc', name: 'Speed controller signal leads', line: `${n} thin leads, one per motor`, to: 'main', say: 'Motor 1 goes on output 1, motor 2 on output 2, and so on. The next lesson shows which motor is which.' },
    av.rx && { id: 'rx', name: 'Radio receiver', line: 'Your stick commands', to: 'rc', say: build.pdb === 'kore' ? 'PPM is this board’s receiver input. It reads SBUS receivers too.' : 'Your commands come in here.' },
    av.here4 && { id: 'gps', name: build.pdb === 'pm02' ? 'GPS and compass' : 'Here4 GPS and compass', line: 'Position and direction', to: kit.gps, say: kit.gps === 'gps' ? 'One plug carries the GPS, the compass and the safety switch.' : 'This GPS talks over CAN, a two-wire network that shrugs off electrical noise.' },
    av.sik && { id: 'sik', name: 'Telemetry radio', line: 'Talks to your laptop', to: 'telem', say: 'Now your laptop can show battery level and warnings.' },
    av.cubeid && { id: 'rid', name: 'Remote ID module', line: 'Broadcasts who is flying', to: av.here4 && kit.gps === 'can1' ? 'can2' : 'can1', say: 'It shares the drone’s position with the network rules require.' }].filter(Boolean);
  const mr = motorRows(a).rows;
  return {
    src: kit.src, power: { cables: power, ports: kit.power.map(port) }, signal: { cables: signal, ports: [...new Set([...kit.signal, ...signal.map((c) => c.to)])].map(port) },
    motors: mr, alone: av.ruko ? 'The Remote ID module runs on its own battery and plugs into nothing.' : '',
    table: [...power, ...signal].map((c) => ({ from: c.name, to: port(c.to).name })),
  };
}
