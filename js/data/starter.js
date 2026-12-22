// The starter drone: Holybro X500 V2, a widely documented teaching kit that costs well under half of the KDE
// builds. Importing this file adds its parts to the shared catalogue, for the lessons and the workbench alike.
//
// Motor data: T-Motor AIR2216 II KV920 with the T1045 propeller at 16 V, published by the maker. Holybro
// lists its own 2216 KV920 motor without a thrust table; this is the closest published sweep for the same
// size, Kv and propeller. The predicted hover time is checked against Holybro's figure in tests/course.test.js.
import { FRAMES, MOTORS, ESCS, PROPS, ADAPTERS, PDBS, PRESETS } from './components.js';
import { setTables, getTables, RHO_TEST } from '../physics/propulsion.js';

const HOLYBRO = 'https://holybro.com/products/x500-v2-kits';
const TMOTOR = 'https://cdn.robotshop.com/media/T/Tmo/RB-Tmo-266/pdf/ligpower_airgear_450ii_combo_set_multi_rotor_uav_p_datasheet.pdf';
const PIX6C = 'https://docs.px4.io/main/en/flight_controller/pixhawk6c';
const SET = 'https://www.getfpv.com/holybro-pixhawk-6c-pm02-v3-power-module-m8n-gps.html';

FRAMES.x500 = {
  id: 'x500', name: 'Holybro X500 V2', layout: 'quadx', wheelbase: 500, armTube: 16, armWall: 1, hubDia: 190, plateThk: 2,
  mass_g: 610, mtow_g: 3250, maxCells: 4, gearHeight: 215, gearSpread: 250, price: 135, conf: 'H',
  unverified: ['hubDia', 'gearSpread', 'mtow_g'], src: HOLYBRO,
  notes: 'Take-off limit derived from Holybro: total thrust at 70% throttle.',
};
MOTORS['2216-920'] = {
  id: '2216-920', kv: 920, kt: 60 / (2 * Math.PI * 920), rm: 0.115, i0: 0.8, iCont: 17, pCont: 272, cells: [3, 4],
  mass_g: 64, massBare_g: 60, dia: 28, height: 30, poles: 14, rotorJ_kgcm2: 0.05, maxPropIn: 10, minPropIn: 9,
  price: 28, conf: 'M', source: 'T-Motor', kit: { frameId: 'x500', escId: 'BLS-20A', pdb: 'pm02', bladeScrew: 'lock' }, notes: 'Peak 17 A and 272 W for up to 180 s.', unverified: ['dia', 'height', 'rotorJ_kgcm2', 'price'], src: TMOTOR,
};
ESCS['BLS-20A'] = { id: 'BLS-20A', iCont: 20, iPeak: 30, cells: [3, 4], mass_g: 21, price: 15, conf: 'M', unverified: ['price'], src: HOLYBRO };
PROPS.T1045 = { id: 'T1045', d: 10, p: 4.5, blades: 2, bladeMass_g: 6.5, screw: 'lock', conf: 'H', src: TMOTOR };
ADAPTERS['LOCK-1045'] = {
  id: 'LOCK-1045', blades: 2, screw: 'lock', propRange: [10, 10], motors: ['2216-920'], mass_g: 2, price: 0, conf: 'L', src: HOLYBRO,
  notes: 'Quick-lock hub, supplied with the propellers.',
};
PDBS.pm02 = {
  id: 'pm02', short: 'PM02 board', name: 'PM02 power module and distribution board', iCont: 60, iSurge: 120, cells: [2, 12], mass_g: 35, size: [60, 10, 60],
  price: 50, conf: 'M', unverified: ['mass_g', 'size', 'price'], src: SET,
  kit: {
    cube: { name: 'Pixhawk 6C', mass_g: 59.3, size: [44, 12.4, 84.8], price: 340, conf: 'M', unverified: ['price'], src: PIX6C, flat: true, notes: 'Share of the $491 controller, power module and GPS set.' },
    here4: { name: 'M9N GPS and compass', mass_g: 32, size: [50, 14, 50], price: 101, conf: 'M', unverified: ['price'], src: SET, notes: 'Share of the $491 controller, power module and GPS set.' },
    gpsmast: { name: 'GPS mast (in the frame kit)', mass_g: 20, price: 0, conf: 'L', unverified: ['mass_g'], src: HOLYBRO, notes: '' },
  },
};

// throttle, thrust g, torque Nm, rpm, W at 16 V. The engine stores sweeps at its own reference air density, so
// convert from the density assumed for the maker's test site (near sea level).
const SWEEP = [[0.3, 210, 0.03, 4042, 23], [0.4, 309, 0.05, 4855, 37], [0.5, 447, 0.06, 5780, 58], [0.6, 628, 0.09, 6800, 90],
  [0.7, 814, 0.11, 7679, 126], [0.8, 993, 0.14, 8468, 169], [0.9, 1191, 0.16, 9257, 219], [1, 1332, 0.18, 9857, 260]];
const RHO_SITE = 1.2;

// Call once with the KDE sweeps (js/data/kde_tables.json).
export function loadTables(kde) {
  setTables(kde);
  const k = RHO_TEST / RHO_SITE;
  getTables()['2216-920'] = [{ motor: '2216-920', prop: 'T1045', source: 'T-Motor', cells: 4, volt: 16, diam_in: 10, pitch_in: 4.5,
    rows: SWEEP.map(([thr, g, Nm, rpm, W]) => ({ thr, g: g * k, Nm: Nm * k, rpm, W: W * k, A: W * k / 16 })) }];
}

PRESETS.starter = {
  name: 'Starter quadcopter (Holybro X500 V2)', frameId: 'x500', motorId: '2216-920', escId: 'BLS-20A',
  propId: 'T1045', adapterId: 'LOCK-1045', bladeScrew: 'lock', pdb: 'pm02', minutes: 10, // flight time to aim for, the same as in the lessons
  battery: { chem: 'lipo', cells: 4, capacity: 5000, packs: 1, cRating: 35 },
  avionics: { cube: 1, here4: 1, gpsmast: 1, cubeid: 0, rx: 1, sik: 1, ubec: 0, rail: 0, ruko: 1 },
};
