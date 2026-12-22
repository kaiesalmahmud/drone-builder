// The starter drone used in the course: Holybro X500 V2, a widely documented teaching kit that costs well
// under half of the KDE builds. It joins the shared part tables only on the course page, so the workbench
// catalogue and its reference designs stay as they are.
//
// Motor data: T-Motor AIR2216 II KV920 with the T1045 propeller at 16 V, published by the maker. Holybro
// lists its own 2216 KV920 motor without a thrust table; this is the closest published sweep for the same
// size, Kv and propeller. The predicted hover time is checked against Holybro's figure in tests/course.test.js.
import { FRAMES, MOTORS, ESCS, PROPS, ADAPTERS, PDBS, defaultBuild } from '../js/data/components.js';
import { setTables, getTables, RHO_TEST } from '../js/physics/propulsion.js';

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
  price: 28, conf: 'M', notes: 'Peak 17 A and 272 W for up to 180 s.', unverified: ['dia', 'height', 'rotorJ_kgcm2', 'price'], src: TMOTOR,
};
ESCS['BLS-20A'] = { id: 'BLS-20A', iCont: 20, iPeak: 30, cells: [3, 4], mass_g: 21, price: 15, conf: 'M', unverified: ['price'], src: HOLYBRO };
PROPS.T1045 = { id: 'T1045', d: 10, p: 4.5, blades: 2, bladeMass_g: 6.5, conf: 'H', src: TMOTOR };
ADAPTERS['LOCK-1045'] = {
  id: 'LOCK-1045', blades: 2, screw: 'lock', propRange: [10, 10], motors: ['2216-920'], mass_g: 2, price: 0, conf: 'L', src: HOLYBRO,
  notes: 'Quick-lock hub, supplied with the propellers.',
};
PDBS.pm02 = {
  id: 'pm02', name: 'PM02 power module and distribution board', iCont: 60, iSurge: 120, cells: [2, 12], mass_g: 35, size: [60, 10, 60],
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
  getTables()['2216-920'] = [{ motor: '2216-920', prop: 'T1045', cells: 4, volt: 16, diam_in: 10, pitch_in: 4.5,
    rows: SWEEP.map(([thr, g, Nm, rpm, W]) => ({ thr, g: g * k, Nm: Nm * k, rpm, W: W * k, A: W * k / 16 })) }];
}

// The three sets of brain and power board the course can wire up.
export const BOARDS = {
  pm02: { name: 'Pixhawk 6C set', brain: 'Pixhawk 6C', line: 'Controller, power module and GPS sold together. The easiest to wire.' },
  kore: { name: 'Cube Orange+ on a Kore board', brain: 'Cube Orange+', line: 'One board carries the controller and shares out the power. Built for bigger currents.' },
  pm07: { name: 'Cube Orange+ with a PM07', brain: 'Cube Orange+', line: 'A separate power board feeds the speed controllers.' },
};
export const LABEL = { T1045: 'T1045', '2216-920': '2216, 920 Kv', 'BLS-20A': 'BLHeli_S 20 A' };
export const partLabel = (id) => LABEL[id] || id;

const kitAvionics = { cube: 1, here4: 1, gpsmast: 1, cubeid: 0, rx: 1, sik: 1, ubec: 0, rail: 0, ruko: 1 };
const cubeAvionics = { ...kitAvionics, cubeid: 1, ruko: 0 };
const base = (over) => {
  const b = defaultBuild('small');
  return { ...b, name: 'My drone', ...over, battery: { ...b.battery, chem: 'lipo', packs: 1, cRating: 35, ...over.battery } };
};
// A sound set of parts for each frame. Choosing a frame starts from its set, and later lessons change one part at a time.
const kde = (over) => ({ pdb: 'kore', avionics: { ...cubeAvionics }, ...over });
export const SETS = {
  x500: () => base({ frameId: 'x500', motorId: '2216-920', propId: 'T1045', adapterId: 'LOCK-1045', bladeScrew: 'lock', escId: 'BLS-20A', pdb: 'pm02', avionics: { ...kitAvionics }, battery: { cells: 4, capacity: 5000 } }),
  zd550: () => base(kde({ frameId: 'zd550', motorId: 'KDE2814XF-515', propId: 'KDE-CF125-DP', adapterId: 'KDE-DPA-ML', bladeScrew: 'M3', escId: 'KDEXF-UAS35', battery: { cells: 4, capacity: 5000 } })),
  tarotx4: () => base(kde({ frameId: 'tarotx4', motorId: 'KDE4215XF-465', propId: 'KDE-CF155-DP', adapterId: 'KDE-DPA-ML-M4', bladeScrew: 'M4', escId: 'KDEXF-UAS55', battery: { cells: 6, capacity: 12000 } })),
  tarotx6: () => base(kde({ frameId: 'tarotx6', motorId: 'KDE4215XF-465', propId: 'KDE-CF155-DP', adapterId: 'KDE-DPA-ML-M4', bladeScrew: 'M4', escId: 'KDEXF-UAS35', battery: { cells: 4, capacity: 16000 } })),
};
export const COURSE_FRAMES = Object.keys(SETS);
