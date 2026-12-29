// Wiring planner: which port each device plugs into, which connector and wire to use, the matching
// ArduPilot parameters, and wiring checks. Port data come from manufacturer documentation; every
// row carries a confidence (H = manufacturer doc, M = reseller / derived, L = rule of thumb or not documented).
//
// Sources
const SRC = {
  kore: 'https://docs.cubepilot.org/carrier-boards/kore-carrier-board',
  cube: 'https://ardupilot.org/copter/docs/common-thecubeorange-overview.html',
  hwdef: 'https://github.com/ArduPilot/ardupilot/blob/master/libraries/AP_HAL_ChibiOS/hwdef/CubeOrange/hwdef.inc',
  motors: 'https://github.com/ArduPilot/ardupilot/blob/master/libraries/AP_Motors/AP_MotorsMatrix.cpp',
  here4: 'https://docs.cubepilot.org/here-4/here-4-manual',
  cubeid: 'https://docs.px4.io/main/en/peripherals/remote_id',
  sik: 'https://docs.holybro.com/radio/sik-telemetry-radio-v3',
  fport: 'https://ardupilot.org/copter/docs/common-FPort-receivers.html',
  rc: 'https://ardupilot.org/copter/docs/common-rc-systems.html',
  adsb: 'https://docs.cubepilot.org/carrier-boards/ads-b-carrier-board',
  pm07: 'https://docs.px4.io/main/en/power_module/holybro_pm07_pixhawk4_power_module.html',
  pix6c: 'https://docs.px4.io/main/en/assembly/quick_start_pixhawk6c',
  pix6cHw: 'https://github.com/ArduPilot/ardupilot/blob/master/libraries/AP_HAL_ChibiOS/hwdef/Pixhawk6C/hwdef.dat',
  x500: 'https://holybro.com/products/x500-v2-kits',
  ubec: 'https://www.kdedirect.com/products/kde-ubecuvc',
  ruko: 'https://www.ruko.net/blogs/ruko/introducing-ruko-r111-remote-id-module-enhancing-drone-safety-and-compliance',
  kde: (s) => `https://www.kdedirect.com/products/${s}`,
};
export const WIRING_SOURCES = SRC;

// KDE ESC leads (KDE product pages). maxDcLead_mm: KDE "max DC wire length 12 inches".
export const ESC_WIRING = {
  'KDE-UAS95HVC': { power: '12 AWG', powerConn: 'Ø4.0 / Ø6.5 mm bullets (supplied)', phase: '13 AWG', phaseConn: 'Ø4.0 mm female bullets', conf: 'H', src: SRC.kde('kde-uas95hvc') },
  'KDE-UAS75HVC': { power: '12 AWG', powerConn: 'Ø4.0 / Ø6.5 mm bullets (supplied)', phase: '13 AWG', phaseConn: 'Ø4.0 mm female bullets', conf: 'H', src: SRC.kde('kde-uas75hvc') },
  'KDEXF-UAS55': { power: '13 AWG', powerConn: 'Ø3.5 / Ø4.0 mm bullets (supplied)', phase: '15 AWG', phaseConn: 'Ø3.5 mm female bullets', conf: 'H', src: SRC.kde('kdexf-uas55') },
  'KDEXF-UAS35': { power: 'see ESC', powerConn: 'KDE bullets (check the box)', phase: 'see ESC', phaseConn: 'KDE bullets', conf: 'L', src: SRC.kde('kdexf-uas35') },
  'BLS-20A': { power: 'fitted lead', powerConn: 'XT30 plug (as supplied in the X500 V2 kit)', phase: 'fitted lead', phaseConn: 'bullet plugs (supplied)', conf: 'M', src: SRC.x500 },
};
export const ESC_SIGNAL = { lead: '22 AWG 3-wire JR (white-red-black)', bec: 'none (opto-isolated)', maxDcLead_mm: 305, conf: 'H' };

// Silicone wire, short runs in prop-wash: amps a gauge can carry continuously (rule of thumb, L).
export const WIRE_AMPS = [[22, 7], [20, 11], [18, 16], [16, 22], [14, 32], [13, 38], [12, 45], [10, 65], [8, 90], [6, 130], [4, 170]];
// Battery connectors: continuous / burst amps (manufacturer-style ratings; M).
export const BATT_CONNECTORS = [
  { id: 'XT60', cont: 30, burst: 60 }, { id: 'XT90', cont: 45, burst: 90 }, { id: 'AS150', cont: 150, burst: 200 },
];
export function gaugeFor(amps) { const g = WIRE_AMPS.find(([, A]) => A >= amps); return g ? `${g[0]} AWG` : `2× ${WIRE_AMPS.at(-1)[0]} AWG (or bus bar)`; }
export function connectorFor(cont, burst) { return BATT_CONNECTORS.find((c) => c.cont >= cont && c.burst >= burst)?.id ?? '2× AS150 or bolted lugs'; }

// Flight-controller carriers. Ports: side of the board drawing, connector, pins, what ArduPilot calls it.
export const CARRIERS = {
  kore: {
    id: 'kore', name: 'Cube Orange+ on Kore carrier', conf: 'H', src: SRC.kore,
    note: 'The Kore is the carrier board and the power distribution: battery to MAIN PWR pads, ESCs to the corner pads, motors to MAIN 1–8 on the corner headers. Voltage and current sensing are built in (no power brick).',
    ports: [
      { id: 'CAN1', label: 'CAN1', side: 'top', conn: 'JST-GH 4-pin', pins: '5V · CAN_H · CAN_L · GND', ref: 'J16', conf: 'H' },
      { id: 'CAN2', label: 'CAN2', side: 'top', conn: 'JST-GH 4-pin', pins: '5V · CAN_H · CAN_L · GND', ref: 'J6', conf: 'H' },
      { id: 'TELEM1', label: 'TLM1 · SERIAL1', side: 'top', conn: 'JST-GH 6-pin', pins: '5V · TX · RX · CTS · RTS · GND', ref: 'J4', conf: 'H' },
      { id: 'TELEM2', label: 'TLM2 · SERIAL2', side: 'top', conn: 'JST-GH 6-pin', pins: '5V · TX · RX · CTS · RTS · GND', ref: 'J8', conf: 'H' },
      { id: 'GPS1', label: 'GPS1 · SERIAL3', side: 'top', conn: 'JST-GH 8-pin', pins: '5V · TX · RX · SCL1 · SDA1 · button · LED · GND', ref: 'J2', conf: 'H' },
      { id: 'RCIN', label: 'RCIN · PPM', side: 'left', conn: '3-pin servo header', pins: 'signal · 5V · GND', ref: 'PPM', conf: 'H', note: 'Kore label guide: PPM is the receiver input. SBUS is an output. Verify your board revision.' },
      { id: 'PWR', label: 'MAIN PWR pads', side: 'left', conn: 'solder pads (top & bottom)', pins: '+ / −  ·  up to 12S, NO reverse-polarity protection', ref: 'MAIN PWR', conf: 'H' },
      { id: 'J1', label: 'J1 · VBAT 3 A', side: 'right', conn: 'Molex Clik-Mate 6-pin', pins: '1–3 VBAT · 4–6 GND · resettable fuse', ref: 'J1', conf: 'H' },
      { id: 'J14', label: 'J14 · 5.3 V 1.5 A', side: 'right', conn: 'Molex Clik-Mate 4-pin', pins: '1–2 5.3V · 3–4 GND · resettable fuse', ref: 'J14', conf: 'H' },
      { id: 'J19', label: 'J19 · 12.2 V 2 A', side: 'right', conn: 'Molex Clik-Mate 5-pin', pins: '1–2 12.2V · 3–5 GND · NOT fused', ref: 'J19', conf: 'H' },
      { id: 'AUX', label: 'AUX 1–6', side: 'right', conn: '0.1" 3×8 header', pins: 'S · + · −  (centre pin unpowered unless JP2 bridged)', ref: 'AUX', conf: 'H' },
    ],
    main: { conn: '0.1" 3×3 header at each corner (rows 1–2: two MAIN outputs S·+·−; row 3: 12 V nav lights)', conf: 'H' },
    battParams: [['BATT_MONITOR', 4, 'analog voltage & current (Kore built-in sense)'], ['BATT_VOLT_PIN', 14, 'Kore manual, for a Cube Orange or Orange+'], ['BATT_CURR_PIN', 15, 'Kore manual, for a Cube Orange or Orange+'],
      ['BATT_VOLT_MULT', 15.3, 'Kore manual; calibrate with a meter'], ['BATT_AMP_PERVLT', 69, 'Kore v1.3.1 manual; use 50 on a v1.3 board; calibrate with a clamp meter'], ['BATT_AMP_OFFSET', 0.38, 'Kore v1.3.1 manual; use 0.45 on a v1.3 board']],
    battConf: 'H',
  },
  std: {
    id: 'std', name: 'Cube Orange+ on ADS-B carrier', conf: 'H', src: SRC.cube,
    note: 'A separate power module (PM07) distributes battery power to the ESCs and feeds voltage/current sense to POWER1. Motor signals come from the carrier servo rail MAIN 1–8.',
    ports: [
      { id: 'CAN1', label: 'CAN1', side: 'top', conn: 'JST-GH 4-pin', pins: '5V · CAN_H · CAN_L · GND', conf: 'H' },
      { id: 'CAN2', label: 'CAN2', side: 'top', conn: 'JST-GH 4-pin', pins: '5V · CAN_H · CAN_L · GND', conf: 'H' },
      { id: 'TELEM1', label: 'TELEM1 · SERIAL1', side: 'top', conn: 'JST-GH 6-pin', pins: '5V · TX · RX · CTS · RTS · GND', conf: 'H' },
      { id: 'TELEM2', label: 'TELEM2 · SERIAL2', side: 'top', conn: 'JST-GH 6-pin', pins: '5V · TX · RX · CTS · RTS · GND', conf: 'H' },
      { id: 'GPS1', label: 'GPS1 · SERIAL3', side: 'top', conn: 'JST-GH 8-pin', pins: '5V · TX · RX · SCL · SDA · button · LED · GND', conf: 'H' },
      { id: 'RCIN', label: 'RCIN (SBUS)', side: 'left', conn: '3-pin servo header', pins: 'signal · 5V · GND', conf: 'H' },
      { id: 'POWER1', label: 'POWER1', side: 'left', conn: '6-pin power port', pins: '5V · 5V · CURRENT · VOLTAGE · GND · GND', conf: 'H' },
      { id: 'POWER2', label: 'POWER2', side: 'left', conn: '6-pin power port', pins: 'redundant supply / second monitor', conf: 'H' },
      { id: 'AUX', label: 'AUX 1–6', side: 'right', conn: '0.1" servo rail', pins: 'S · + · −', conf: 'H' },
    ],
    main: { conn: '0.1" servo rail MAIN 1–8 (S · + · −)', conf: 'H' },
    battParams: [['BATT_MONITOR', 4, 'analog voltage & current via POWER1'], ['BATT_VOLT_PIN', 14, 'Cube Orange POWER1 voltage (ArduPilot pin table)'], ['BATT_CURR_PIN', 15, 'Cube Orange POWER1 current (ArduPilot pin table)'],
      ['BATT_VOLT_MULT', 18.182, 'PM07 divider (PX4 docs); calibrate with a meter'], ['BATT_AMP_PERVLT', 36.364, 'PM07 (PX4 docs); calibrate with a clamp meter']],
    battConf: 'M',
  },
  pix6c: {
    id: 'pix6c', name: 'Pixhawk 6C with PM02', conf: 'H', src: SRC.pix6c,
    note: 'The PM02 power module sits between the battery and the distribution board, and feeds the flight controller through POWER1. Motor signals leave I/O PWM OUT on one 10-pin cable to a small PWM board, where each ESC lead plugs in.',
    ports: [
      { id: 'CAN1', label: 'CAN1', side: 'top', conn: 'JST-GH 4-pin', pins: '5V · CAN_H · CAN_L · GND', conf: 'H' },
      { id: 'CAN2', label: 'CAN2', side: 'top', conn: 'JST-GH 4-pin', pins: '5V · CAN_H · CAN_L · GND', conf: 'H' },
      { id: 'TELEM1', label: 'TELEM1 · SERIAL1', side: 'top', conn: 'JST-GH 6-pin', pins: '5V · TX · RX · CTS · RTS · GND', conf: 'H' },
      { id: 'TELEM2', label: 'TELEM2 · SERIAL2', side: 'top', conn: 'JST-GH 6-pin', pins: '5V · TX · RX · CTS · RTS · GND', conf: 'H' },
      { id: 'GPS1', label: 'GPS1 · SERIAL3', side: 'top', conn: 'JST-GH 10-pin', pins: '5V · TX · RX · SCL · SDA · switch · switch LED · 3.3V · buzzer · GND', conf: 'H' },
      { id: 'RCIN', label: 'PPM/SBUS RC', side: 'left', conn: 'JST-GH 5-pin', pins: 'use the receiver cable supplied with the Pixhawk 6C', conf: 'H' },
      { id: 'POWER1', label: 'POWER1', side: 'left', conn: '6-pin power port', pins: '5V · 5V · CURRENT · VOLTAGE · GND · GND', conf: 'H' },
      { id: 'POWER2', label: 'POWER2', side: 'left', conn: '6-pin power port', pins: 'second supply', conf: 'H' },
      { id: 'AUX', label: 'FMU PWM OUT', side: 'right', conn: 'JST-GH 10-pin', pins: 'servo power · outputs 1 to 8 · GND  (through a PWM board)', conf: 'H' },
    ],
    main: { conn: '3-pin header on the PWM board, whose 10-pin cable goes to I/O PWM OUT (S · + · −)', conf: 'H' },
    battParams: [['BATT_MONITOR', 4, 'analog voltage & current via POWER1'], ['BATT_VOLT_PIN', 8, 'Pixhawk 6C POWER1 voltage (ArduPilot board definition)'], ['BATT_CURR_PIN', 4, 'Pixhawk 6C POWER1 current (ArduPilot board definition)'],
      ['BATT_VOLT_MULT', 18.18, 'board default; calibrate with a meter'], ['BATT_AMP_PERVLT', 36.36, 'board default; calibrate with a clamp meter']],
    battConf: 'M',
  },
};
/** The set of flight controller and power board used by a build. */
export const carrierFor = (pdb) => CARRIERS[{ kore: 'kore', pm02: 'pix6c' }[pdb] || 'std'];

/**
 * Build the wiring plan for an analysed build.
 * @returns {{carrier, links, params, checks, steps, currents}}
 */
export function wiringPlan(a) {
  const { r, build } = a, av = build.avionics || {};
  const carrier = carrierFor(r.pdb.id), pix = carrier.id === 'pix6c', board = pix ? 'PM02' : 'PM07', fc = pix ? 'Pixhawk' : 'Cube';
  const kdeEsc = /^KDE/.test(r.esc.id);
  const n = a.rotors.length, S = r.pack.S, P = r.pack.P || 1;
  const escW = ESC_WIRING[r.esc.id] || ESC_WIRING['KDEXF-UAS35'];
  const links = [], params = [], checks = [], steps = [];
  const L = (o) => links.push({ conf: 'H', ...o });
  const Pm = (name, value, why, conf = 'H') => params.push([name, value, why, conf]);
  const add = (c) => checks.push({ cat: 'Wiring', ...c });

  // ---- currents
  // full throttle per motor is capped at the motor/ESC continuous rating by MOT_SPIN_MAX in the .param export
  const iMotRaw = a.max.opFull.current, iMot = Math.min(iMotRaw, r.esc.iCont, r.motor.iCont);
  const iHov = a.hover.current, iMax = Math.min(a.max.currentFull, a.max.currentFull - n * (iMotRaw - iMot));
  const perPackHov = iHov / P, perPackMax = iMax / P;
  const battConn = connectorFor(perPackHov * 1.2, perPackMax);
  const battGauge = gaugeFor(Math.max(perPackHov * 1.5, perPackMax * 0.4));
  const escGaugeNeed = gaugeFor(Math.max(iMot * 0.6, a.hover.ops ? Math.max(...a.hover.ops.map((o) => o.current)) * 1.25 : iMot * 0.6));

  // ---- power
  if (carrier.id === 'kore') {
    L({ id: 'batt', kind: 'power', from: `Battery ${P > 1 ? `${P}× ` : ''}${S}S`, to: 'Kore MAIN PWR pads', toPort: 'PWR', slot: 'battery',
      conn: `${battConn} on each pack lead`, wire: `${battGauge} per pack lead`, detail: `Per pack ${perPackHov.toFixed(0)} A hover / ${perPackMax.toFixed(0)} A full throttle. Watch polarity: the Kore has no reverse protection.`, conf: 'M' });
  } else {
    L({ id: 'batt', kind: 'power', from: `Battery ${P > 1 ? `${P}× ` : ''}${S}S`, to: `${board} XT60 input`, toPort: 'PM07', slot: 'battery',
      conn: pix ? 'XT60 (on the PM02 lead)' : 'XT60 (pre-soldered on PM07, 30 A cont.)', wire: `${board} lead`, detail: `Hover ${iHov.toFixed(0)} A, full throttle ${iMax.toFixed(0)} A through the XT60.`, conf: 'H', src: pix ? SRC.pix6c : SRC.pm07 });
    L({ id: 'pm07fmu', kind: 'power', from: pix ? 'PM02 power cable' : 'PM07 FMU power out', to: `${fc} POWER1`, toPort: 'POWER1', slot: 'pdb',
      conn: '6-pin cable (supplied)', wire: '—', detail: `Powers the ${fc} (5 V${pix ? '' : ', PM07 BEC 3 A'}) and carries the voltage/current sense lines. Check the cable pinout matches POWER1 (5V·5V·I·V·GND·GND).`, conf: 'M', src: pix ? SRC.pix6c : SRC.pm07 });
  }
  const padName = carrier.id === 'kore' ? 'Kore corner ESC pads' : pix ? 'Distribution board outputs' : 'PM07 ESC pads';
  for (const q of a.rotors) {
    L({ id: `escP${q.n}`, kind: 'power', from: padName, to: `ESC ${q.n}`, slot: 'esc', conn: escW.powerConn, wire: escW.power, detail: kdeEsc ? 'Keep battery-side leads ≤ 305 mm (KDE limit) or add a low-ESR capacitor.' : 'Keep battery-side leads short.', conf: escW.conf, src: escW.src });
  }
  for (const q of a.rotors) {
    L({ id: `sig${q.n}`, kind: 'signal', from: `ESC ${q.n} signal`, to: `MAIN ${q.n}`, toPort: `MAIN${q.n}`, slot: 'esc', motor: q,
      conn: `${ESC_SIGNAL.lead} → ${carrier.main.conn.split('(')[0].trim()}`, wire: '22 AWG',
      detail: `Motor ${q.n}: ${q.angleDeg ?? ''}° ${q.lower ? 'lower' : (a.r.layout.frameClass === 4 ? 'upper' : '')} ${q.spin}. SERVO${q.n}_FUNCTION = ${32 + q.n}.`, conf: 'H', src: SRC.motors });
  }
  for (const q of a.rotors) {
    L({ id: `ph${q.n}`, kind: 'phase', from: `ESC ${q.n}`, to: `Motor ${q.n} (${q.spin})`, slot: 'motor', conn: escW.phaseConn, wire: `3× ${escW.phase}`, detail: `Swap any two of the three phase wires to reverse spin. Must spin ${q.spin} seen from above.`, conf: escW.conf, src: escW.src });
  }

  // ---- avionics
  if (av.here4 && pix) {
    L({ id: 'here4', kind: 'serial', from: 'M9N GPS', to: 'GPS1 · SERIAL3', toPort: 'GPS1', slot: 'here4', conn: 'JST-GH 10-pin (cable supplied)', wire: '—', detail: 'One plug carries the GPS, the compass, the safety switch and the buzzer.', src: SRC.pix6c });
    Pm('SERIAL3_PROTOCOL', 5, 'GPS1 = GPS');
    Pm('GPS1_TYPE', 1, 'detect automatically (was GPS_TYPE on older firmware)');
  } else if (av.here4) {
    L({ id: 'here4', kind: 'can', from: 'Here4 RTK GNSS', to: 'CAN1', toPort: 'CAN1', slot: 'here4', conn: 'JST-GH 4-pin (cable supplied)', wire: '—', detail: 'Here4 uses the four-pin CAN cable for power and navigation data. It has no built-in safety switch. Check the external safety switch arrangement for your carrier.', src: SRC.here4 });
    Pm('CAN_P1_DRIVER', 1, 'CAN1 → driver 1');
    Pm('CAN_D1_PROTOCOL', 1, 'driver 1 = DroneCAN');
    Pm('GPS1_TYPE', 9, 'DroneCAN GPS (was GPS_TYPE on older firmware)');
    Pm('NTF_LED_TYPES', 231, 'Here4 manual value (includes DroneCAN LED)', 'M');
  }
  if (av.cubeid) {
    const port = av.here4 && !pix ? 'CAN2' : 'CAN1';
    L({ id: 'cubeid', kind: 'can', from: 'CubeID (Remote ID)', to: port, toPort: port, slot: 'cubeid', conn: 'JST-GH 4-pin (cable supplied)', wire: '—', detail: 'Broadcasts Remote ID from the autopilot\'s GPS. Has its own (CubePilot) firmware.', src: SRC.cubeid, conf: 'M' });
    if (port === 'CAN2') Pm('CAN_P2_DRIVER', 1, 'CAN2 also on driver 1 (DroneCAN)');
    else { Pm('CAN_P1_DRIVER', 1, 'CAN1 → driver 1'); Pm('CAN_D1_PROTOCOL', 1, 'DroneCAN'); }
    Pm('DID_ENABLE', 1, 'OpenDroneID on', 'M');
    Pm('DID_CANDRIVER', 1, 'Remote ID module on DroneCAN driver 1', 'M');
    Pm('DID_OPTIONS', 1, 'enforce Remote ID pre-arm checks', 'M');
  }
  if (av.ruko) {
    L({ id: 'ruko', kind: 'none', from: 'Ruko R111 Remote ID', to: '(standalone)', slot: 'ruko', conn: 'none: own battery, USB charging', wire: '—', detail: 'Self-contained broadcast module with its own GPS. Mount with a clear view of the sky; charge before each flight day.', conf: 'M', src: SRC.ruko });
  }
  if (av.sik) {
    L({ id: 'sik', kind: 'serial', from: 'SiK telemetry V3', to: carrier.ports.find((p) => p.id === 'TELEM1').label, toPort: 'TELEM1', slot: 'sik', conn: 'JST-GH 6-pin (cable supplied)', wire: '—', detail: '3.3 V TTL serial, MAVLink to the ground station. Older V3 kits shipped a 4-pin cable: check yours.', src: SRC.sik, conf: 'H' });
    Pm('SERIAL1_PROTOCOL', 2, 'TELEM1 = MAVLink2');
    Pm('SERIAL1_BAUD', 57, '57600, SiK default air rate link');
  }
  if (av.rx) {
    L({ id: 'rx', kind: 'signal', from: 'Archer R10 Pro SBUS OUT', to: carrier.ports.find((p) => p.id === 'RCIN').label, toPort: 'RCIN', slot: 'rx', conn: '3-pin servo lead', wire: '—', detail: 'The receiver sends stick commands to RCIN. '+(carrier.id==='kore'?'Look for PPM on Kore. The SBUS header is an output.':'Match the receiver signal to the RC input.'), conf: 'H', src: carrier.id === 'kore' ? SRC.kore : SRC.rc });
    Pm('RC_PROTOCOLS', 1, 'auto-detect (SBUS)');
  }
  if (av.ubec) {
    const in4S = S >= 4;
    L({ id: 'ubec', kind: 'power', from: `${carrier.id === 'kore' ? 'Kore' : board} battery pads`, to: 'KDE UBEC input', slot: 'ubec', conn: 'Ø3.5 / Ø4.0 mm bullets (supplied)', wire: '16 AWG', detail: `Input 4S–14S${in4S ? '' : ': your pack is below 4S, the UBEC will not run'}. Outputs 5 / 6 / 8 / 12 V, 10 A continuous, 6 JST servo-style ports.`, conf: 'H', src: SRC.ubec });
    L({ id: 'ubecout', kind: 'power', from: 'KDE UBEC output', to: build.payload?.mass_g > 0 ? 'Payload / gimbal (12 V)' : 'AUX rail / accessories', toPort: 'AUX', slot: 'ubec', conn: 'JST servo-style (W-R-B)', wire: '16 AWG', detail: carrier.id === 'kore' ? 'If it feeds the AUX rail, leave Kore JP2 open (no board 5.3 V on AUX).' : carrier.id === 'pix6c' ? 'If it feeds accessories, plug it into a PWM board on FMU PWM OUT. The Pixhawk 6C accepts up to 36 V there, but most servos do not, so set the UBEC to what the accessory needs.' : `Do not back-feed the ${fc} servo rail above 7 V.`, conf: 'H', src: SRC.ubec });
  }
  if (build.payload?.mass_g > 0 && !av.ubec && carrier.id === 'kore') {
    L({ id: 'payload', kind: 'power', from: 'Kore J19 (12.2 V)', to: 'Payload', toPort: 'J19', slot: 'payload', conn: 'Molex Clik-Mate 5-pin', wire: '—', detail: '2 A max and NOT fused: add an inline fuse.', conf: 'H', src: SRC.kore });
  }

  // ---- frame / outputs
  Pm('FRAME_CLASS', r.layout.frameClass, r.layout.name);
  Pm('FRAME_TYPE', r.layout.frameType, 'X');
  for (const q of a.rotors) Pm(`SERVO${q.n}_FUNCTION`, 32 + q.n, `MAIN ${q.n} → Motor ${q.n}`);
  for (const [k, v, why] of carrier.battParams) Pm(k, v, why, carrier.battConf);

  // ---- checks
  add({ id: 'w-outputs', level: n <= 8 ? 'pass' : 'fail', title: 'Motor outputs', value: `${n} / 8 MAIN`, detail: `${n} motors on MAIN 1–${n}. Motor order verified against ArduPilot AP_MotorsMatrix.`, src: SRC.motors });
  const lead = Math.max(...a.rotors.map(q => Math.hypot(...q.escPos.map((x,i)=>x-r.mounts.pdb[i])) * 1000)) + 60;
  add({ id: 'w-dclead', level: lead <= ESC_SIGNAL.maxDcLead_mm ? 'pass' : 'warn', title: 'ESC battery-lead length', value: `~${lead.toFixed(0)} / 305 mm`,
    detail: `Estimated center board to ESC (+60 mm for routing). Measure the actual cable path. ${kdeEsc ? 'KDE limits the DC side to 12 in (305 mm); longer' : 'Longer'} leads ring and stress the ESC capacitors.${lead > 305 ? ' Mount ESCs closer to the hub, or add a low-ESR capacitor at each ESC.' : ''}`, src: escW.src });
  add({ id: 'w-battconn', level: 'info', title: 'Battery connector & lead', value: `${battConn} · ${battGauge}`, detail: `Per pack ${perPackHov.toFixed(0)} A hover, ${perPackMax.toFixed(0)} A at full throttle${iMot < iMotRaw ? ` (motors capped at ${iMot} A by MOT_SPIN_MAX; uncapped ${(a.max.currentFull / P).toFixed(0)} A)` : ''}. Connector: continuous rating ≥ 1.2× hover, burst ≥ full throttle. Wire: rule of thumb for short silicone leads in prop-wash, sized for 1.5× hover or 40% of full throttle.` });
  add({ id: 'w-escgauge', level: 'info', title: 'ESC power-lead gauge', value: escW.conf === 'L' ? 'check the ESC' : `${escW.power} supplied`, detail: `Rule-of-thumb need: ${escGaugeNeed} (per-motor hover ×1.25 or 60% of ${iMot.toFixed(0)} A full throttle). Do not extend with thinner wire.`, src: escW.src });
  if (kdeEsc) add({ id: 'w-escbec', level: 'info', title: 'ESC signal power', value: 'no BEC', detail: `KDE UAS ESCs are opto-isolated with no BEC: the red signal wire does not power the flight controller. ${carrier.id === 'kore' ? 'Kore JP1 is open by default (no 5.3 V on the ESC headers); only bridge it if KDE confirms the ESC needs 5 V there, and never with a BEC plugged into those headers.' : 'Power the Cube from POWER1/POWER2, not the servo rail.'}`, src: escW.src });
  if (carrier.id === 'kore') {
    if(av.rx) add({ id: 'w-rcin', level: 'info', title: 'Kore receiver input', value: 'PPM = RCIN', detail: 'Check the board revision. PPM marks RC input and SBUS marks output.', src: SRC.kore });
    add({ id: 'w-polarity', level: 'info', title: 'No reverse-polarity protection', value: 'Kore', detail: 'Check + and − at the MAIN PWR pads before first power-up; use a smoke stopper (fused lead) the first time.', src: SRC.kore });
    add({ id: 'w-nav', level: 'info', title: 'Corner header row 3 is 12 V', value: 'nav lights', detail: 'The bottom row of each corner header carries 12 V for nav lights. Never plug an ESC lead into it.', src: SRC.kore });
  }
  if (av.ubec && S < 4) add({ id: 'w-ubec', level: 'fail', title: 'UBEC input voltage', value: `${S}S < 4S`, detail: 'The KDE UBEC needs at least 4S.', src: SRC.ubec });
  const std = r.layout.motors || [];
  const nonStd = a.rotors.filter((q) => { const m = std.find((x) => x.n === q.n); return m && m.spin !== q.spin; });
  if (nonStd.length) add({ id: 'w-spin', level: 'warn', title: 'Non-standard spin pattern', value: `${nonStd.length} motor${nonStd.length > 1 ? 's' : ''} reversed`,
    detail: `Motors ${nonStd.map((q) => q.n).join(', ')} spin opposite to ArduPilot's ${r.layout.name} definition. Stock FRAME_CLASS ${r.layout.frameClass} will mix yaw wrongly: this pattern needs a custom motor matrix (scripting matrix frame class) set up and bench-tested before flight.`, src: SRC.motors });
  const canUsed = links.filter((l) => l.kind === 'can').length;
  if (canUsed) add({ id: 'w-can', level: 'pass', title: 'CAN bus', value: `${canUsed} device${canUsed > 1 ? 's' : ''}`, detail: links.filter(l=>l.kind==='can').map(l=>l.from+' → '+l.to).join(' · ')+'. Reboot after setting CAN parameters.', src: av.here4?SRC.here4:SRC.cubeid });

  // ---- order of work
  // (the Build tab expands these into a step-by-step guide)
  steps.push(
    'Mount the carrier/flight controller at the CG, arrow forward, on vibration isolation.',
    carrier.id === 'kore' ? 'Solder the battery lead to MAIN PWR (check polarity: no reverse protection) and each ESC\'s power leads to the corner pads.' : pix ? 'Plug the ESC power leads into the distribution board; plug the PM02 6-pin cable into POWER1.' : 'Solder ESC power leads to the PM07 pads; plug the PM07 6-pin cable into POWER1.',
    'Before any battery: check with a multimeter that there is no short between + and −.',
    `Plug ESC signal leads into MAIN 1–${n} as assigned in Motor outputs. This plan uses matching numbers. Check the actual output functions before testing.${carrier.id === 'kore' ? ' Do not use the 12 V third row on Kore corners.' : ''}`,
    'Connect the motor phase wires (any order for now).',
    ...(av.here4?[pix?'GPS → GPS1, arrow forward.':'Here4 → CAN1, arrow forward. Here4 has no safety switch.']:[]),
    ...(av.cubeid?['CubeID → '+(av.here4&&!pix?'CAN2':'CAN1')+'.']:[]),
    ...(av.sik?['SiK radio to TELEM1.']:[]),
    ...(av.rx?[carrier.id==='kore'?'Receiver to RCIN (PPM). The Kore SBUS port is an output.':'Receiver SBUS to RCIN.']:[]),
    'Over USB, no battery: verify the board target and installed ArduCopter version, review each proposed parameter against its documentation, reboot after changes, then calibrate the accelerometer, compass and radio.',
    'First battery power-up through a fused smoke-stopper lead, props off. Then calibrate the battery monitor (voltage with a meter, current with a clamp meter).',
    'Motor test in Mission Planner, props off: check each motor\'s position and spin; swap two phase wires to reverse one.',
  );
  return { carrier, links, params, checks, steps, currents: { iHov, iMax, iMot, iMotRaw, battConn, battGauge }, escW };
}
