// Component database: real parts with specs, list prices and sources.
// Every record carries `conf` (H = manufacturer, M = reseller/3rd party, L = inferred/estimated,
// GAP = unknown, placeholder value) and `src`. Fields listed in `unverified` are shown greyed in the UI.
// Units: mass in grams, lengths in mm unless the key says otherwise.

const KDE = (slug) => `https://www.kdedirect.com/products/${slug}`;

export const FRAMES = {
  d130x8: {
    id: 'd130x8', name: 'Foxtech D130 X8 V2 (coaxial X8)', layout: 'x8coax',
    wheelbase: 1300, armTube: 30, armWall: 2, hubDia: 420, plateThk: 4,
    mass_g: 4000, mtow_g: 24000, maxCells: 12, gearHeight: 400, gearSpread: 560,
    coaxSpacing: 110, price: 999, conf: 'M',
    unverified: ['mass_g', 'hubDia', 'gearSpread', 'coaxSpacing'],
    notes: 'Foxtech lists 7.2 kg "no battery" which likely includes power system; bare frame ~4 kg (L). Measure. MTOW 24 kg @12S.',
    src: 'https://store.foxtech.com/d130-x8-v2-frame',
  },
  tarotx6: {
    id: 'tarotx6', name: 'Tarot X6 960 mm hexacopter', layout: 'hexx',
    wheelbase: 960, armTube: 25, armWall: 1, hubDia: 300, plateThk: 2,
    mass_g: 2000, mtow_g: 9000, maxCells: 12, gearHeight: 395, gearSpread: 420, price: 419, conf: 'M',
    unverified: ['armTube', 'hubDia', 'gearHeight'],
    notes: 'Resellers disagree: arm 392 vs 370 mm, gear 320 vs 395 mm. Discontinued at HobbyKing.',
    src: 'https://www.flyingtech.co.uk/product/tarot-x6-960mm-carbon-fibre-foldable-hexacopter-frame',
  },
  tarotx4: {
    id: 'tarotx4', name: 'Tarot X4 960 mm quadcopter', layout: 'quadx',
    wheelbase: 960, armTube: 30, armWall: 1, hubDia: 328, plateThk: 2,
    mass_g: 1600, mtow_g: 8000, maxCells: 12, gearHeight: 395, gearSpread: 420, price: 269, conf: 'M',
    unverified: ['armTube'],
    notes: 'Arm tube diameter likely 30 mm (L). 392 mm / 113 g arms, 328 mm center plate.',
    src: 'https://www.unmannedtechshop.co.uk/products/tarot-x4-heavy-lift-professional-uav-quadcopter-frame',
  },
  zd550: {
    id: 'zd550', name: 'ZD550 550 mm folding quad', layout: 'quadx',
    wheelbase: 550, armTube: 16, armWall: 1, hubDia: 190, plateThk: 2,
    mass_g: 630, mtow_g: 3500, maxCells: 6, gearHeight: 260, gearSpread: 240, price: 99, conf: 'M',
    unverified: ['mass_g', 'armTube', 'mtow_g', 'hubDia'],
    notes: 'No "ZD550 Pro" listing found at rc-wing; values are the generic ZD550. Measure your unit.',
    src: 'https://robocraze.com/products/lji-zd550-3k-full-carbon-fiber-fpv-foldable-quadcopter-frame-kit',
  },
  custom: {
    id: 'custom', name: 'Custom frame (parametric)', layout: 'quadx',
    wheelbase: 800, armTube: 25, armWall: 1.5, hubDia: 260, plateThk: 2.5,
    mass_g: 1200, mtow_g: 10000, maxCells: 12, gearHeight: 300, gearSpread: 360, coaxSpacing: 90,
    price: 0, conf: 'L', unverified: [], editable: true,
    notes: 'User-defined geometry. Mass is a user estimate.', src: '',
  },
};

// ArduPilot AP_MotorsMatrix motor order. angle: degrees clockwise from nose (top view).
// spin: 'CW' | 'CCW' viewed from above. level: 0 = upper/only, 1 = lower (coax).
export const LAYOUTS = {
  quadx: {
    name: 'Quad X', frameClass: 1, frameType: 1, arms: 4,
    motors: [
      { n: 1, angle: 45, spin: 'CCW' }, { n: 2, angle: -135, spin: 'CCW' },
      { n: 3, angle: -45, spin: 'CW' }, { n: 4, angle: 135, spin: 'CW' },
    ],
  },
  hexx: {
    name: 'Hexa X', frameClass: 2, frameType: 1, arms: 6,
    motors: [
      { n: 1, angle: 90, spin: 'CW' }, { n: 2, angle: -90, spin: 'CCW' },
      { n: 3, angle: -30, spin: 'CW' }, { n: 4, angle: 150, spin: 'CCW' },
      { n: 5, angle: 30, spin: 'CCW' }, { n: 6, angle: -150, spin: 'CW' },
    ],
  },
  octox: {
    name: 'Octa X (flat)', frameClass: 3, frameType: 1, arms: 8,
    motors: [
      { n: 1, angle: 22.5, spin: 'CW' }, { n: 2, angle: -157.5, spin: 'CW' },
      { n: 3, angle: 67.5, spin: 'CCW' }, { n: 4, angle: 157.5, spin: 'CCW' },
      { n: 5, angle: -22.5, spin: 'CCW' }, { n: 6, angle: -112.5, spin: 'CCW' },
      { n: 7, angle: -67.5, spin: 'CW' }, { n: 8, angle: 112.5, spin: 'CW' },
    ],
  },
  x8coax: {
    name: 'OctaQuad X (X8 coaxial)', frameClass: 4, frameType: 1, arms: 4,
    motors: [
      { n: 1, angle: 45, spin: 'CCW', level: 0 }, { n: 2, angle: -45, spin: 'CW', level: 0 },
      { n: 3, angle: -135, spin: 'CCW', level: 0 }, { n: 4, angle: 135, spin: 'CW', level: 0 },
      { n: 5, angle: -45, spin: 'CCW', level: 1 }, { n: 6, angle: 45, spin: 'CW', level: 1 },
      { n: 7, angle: 135, spin: 'CCW', level: 1 }, { n: 8, angle: -135, spin: 'CW', level: 1 },
    ],
  },
};
export const LAYOUT_NOTE = 'Motor numbering and spin directions checked against ArduPilot AP_MotorsMatrix.cpp (Quad/Hexa/Octa/OctaQuad X). See Wiring for which output each ESC plugs into.';

// Alternative hexacopter spin pattern (PPNNPN) that Du et al. show survives 4/6 single failures.
export const HEX_PPNNPN = ['CW', 'CW', 'CCW', 'CCW', 'CW', 'CCW']; // applied by angle order 0,60,...,300

export const MOTORS = {
  'KDE2814XF-515': {
    id: 'KDE2814XF-515', kv: 515, kt: 0.0185, rm: 0.130, i0: 0.3, iCont: 24, pCont: 535,
    cells: [4, 6], mass_g: 125, massBare_g: 95, dia: 35, height: 33, poles: 14, rotorJ_kgcm2: 0.093,
    maxPropIn: 15.5, price: 95, conf: 'H', unverified: ['dia', 'height'], src: KDE('kde2814xf-515'),
  },
  'KDE4215XF-465': {
    id: 'KDE4215XF-465', kv: 465, kt: 0.0205, rm: 0.052, i0: 0.7, iCont: 62, pCont: 1375,
    cells: [4, 6], mass_g: 250, massBare_g: 195, dia: 52, height: 40, poles: 22, rotorJ_kgcm2: 0.302,
    maxPropIn: 18.5, price: 180, conf: 'H', unverified: ['dia', 'height'], src: KDE('kde4215xf-465'),
  },
  'KDE5215XF-330': {
    id: 'KDE5215XF-330', kv: 330, kt: 0.0289, rm: 0.044, i0: 0.7, iCont: 62, pCont: 1835,
    cells: [4, 8], mass_g: 360, massBare_g: 305, dia: 62, height: 42, poles: 22, rotorJ_kgcm2: 0.631,
    maxPropIn: 21.5, price: 245, conf: 'H', unverified: ['dia', 'height'], src: KDE('kde5215xf-330'),
  },
  'KDE7215XF-135': {
    id: 'KDE7215XF-135', kv: 135, kt: 0.0707, rm: 0.074, i0: 0.5, iCont: 45, pCont: 2915,
    cells: [6, 14], mass_g: 640, massBare_g: 555, dia: 80, height: 47, poles: 22, rotorJ_kgcm2: 2.024,
    maxPropIn: 30.5, minPropIn: 24.5, price: 425, conf: 'H', unverified: ['dia', 'height'], src: KDE('kde7215xf-135'),
  },
};

export const ESCS = {
  'KDEXF-UAS35': { id: 'KDEXF-UAS35', iCont: 35, iPeak: 60, cells: [2, 8], mass_g: 50, price: 75, conf: 'H', src: KDE('kdexf-uas35') },
  'KDEXF-UAS55': { id: 'KDEXF-UAS55', iCont: 55, iPeak: 95, cells: [2, 8], mass_g: 60, price: 95, conf: 'H', src: KDE('kdexf-uas55') },
  'KDE-UAS75HVC': { id: 'KDE-UAS75HVC', iCont: 75, iPeak: 130, cells: [3, 12], mass_g: 114, price: 185, conf: 'H', src: KDE('kde-uas75hvc') },
  'KDE-UAS95HVC': {
    id: 'KDE-UAS95HVC', iCont: 95, iPeak: 165, cells: [3, 12], mass_g: 114, price: 235, conf: 'H',
    notes: 'KDE lists 78 g bare, 114 g with wires and bullets (same as UAS75HVC).', src: KDE('kde-uas95hvc'),
  },
};
export const ESC_NOTE = 'KDE ratings assume ≥5 mph airflow; PWM only (no DShot/telemetry documented); no internal BEC.';

// Props. ct/cq published by KDE performance-curve PDFs at rho = 1.11 (3500 ft) where known; others are fit from
// the KDE sweeps at runtime (see propulsion.js). bladeMass_g per blade.
const PDF = (n) => `https://cdn.shopify.com/s/files/1/0496/8205/files/${n}_Performance_Curve.pdf`;
function prop(id, d, p, blades, bladeMass_g, extra = {}) {
  return { id, d, p, blades, bladeMass_g, conf: 'H', src: KDE(id.toLowerCase()), ...extra };
}
export const PROPS = {
  'KDE-CF125-DP': prop('KDE-CF125-DP', 12.5, 4.3, 2, 10.1),
  'KDE-CF125-TP': prop('KDE-CF125-TP', 12.5, 4.3, 3, 10.1, { ct: 0.073, cq: 0.0038, coefConf: 'L', screw: 'M3' }),
  'KDE-CF155-DP': prop('KDE-CF155-DP', 15.5, 5.3, 2, 14.0, { unverified: ['bladeMass_g'] }),
  'KDE-CF155-TP': prop('KDE-CF155-TP', 15.5, 5.3, 3, 14.0, { unverified: ['bladeMass_g'] }),
  'KDE-CF185-DP': prop('KDE-CF185-DP', 18.5, 6.3, 2, 18.8, { ct: 0.0705, cq: 0.00323, coefSrc: PDF('KDE-CF185-DP') }),
  'KDE-CF185-TP': prop('KDE-CF185-TP', 18.5, 6.3, 3, 18.8),
  'KDE-CF215-DP': prop('KDE-CF215-DP', 21.5, 7.3, 2, 25.8, { ct: 0.0763, cq: 0.00359, coefSrc: PDF('KDE-CF215-DP') }),
  'KDE-CF215-TP': prop('KDE-CF215-TP', 21.5, 7.3, 3, 25.8, { ct: 0.0971, cq: 0.00514, coefSrc: PDF('KDE-CF215-TP') }),
  'KDE-CF245-DP': prop('KDE-CF245-DP', 24.5, 8.1, 2, 33.0, { unverified: ['bladeMass_g'] }),
  'KDE-CF245-TP': prop('KDE-CF245-TP', 24.5, 8.1, 3, 33.0, { unverified: ['bladeMass_g'] }),
  'KDE-CF275-DP': prop('KDE-CF275-DP', 27.5, 8.9, 2, 43.2, { ct: 0.0705, cq: 0.00326, coefSrc: PDF('KDE-CF275-DP') }),
  'KDE-CF275-TP': prop('KDE-CF275-TP', 27.5, 8.9, 3, 43.2),
  'KDE-CF305-DP': prop('KDE-CF305-DP', 30.5, 9.7, 2, 52.0, { unverified: ['bladeMass_g'] }),
  'KDE-CF305-TP': prop('KDE-CF305-TP', 30.5, 9.7, 3, 52.0, { unverified: ['bladeMass_g'] }),
};

// KDE list price of one clockwise and counterclockwise set, where known (USD).
export const PROP_SET_PRICE = { 'KDE-CF215-TP': 275, 'KDE-CF185-DP': 155, 'KDE-CF125-TP': 145, 'KDE-CF215-DP': 185, 'KDE-CF275-DP': 315 };

// Prop adapters. screw: blade-root screw the adapter is made for. blades: 2|3.
// propRange inches, motors: list of compatible motor ids (null = any non-heavy-lift).
export const ADAPTERS = {
  'KDE-TPA-ML': { id: 'KDE-TPA-ML', blades: 3, screw: 'M3', propRange: [12.5, 18.5], motors: ['KDE2814XF-515', 'KDE4215XF-465', 'KDE5215XF-330'], mass_g: 17, price: 28, conf: 'H', src: KDE('kde-tpa-ml'), notes: 'Legacy M3 version.' },
  'KDE-TPA-ML-M4': { id: 'KDE-TPA-ML-M4', blades: 3, screw: 'M4', propRange: [15.5, 21.5], motors: ['KDE4215XF-465', 'KDE5215XF-330'], mass_g: 17, price: 30, conf: 'M', unverified: ['mass_g'], src: KDE('kde-tpa-ml-m4') },
  'KDE-DPA-ML': { id: 'KDE-DPA-ML', blades: 2, screw: 'M3', propRange: [12.5, 18.5], motors: ['KDE2814XF-515', 'KDE4215XF-465', 'KDE5215XF-330'], mass_g: 14, price: 23, conf: 'H', src: KDE('kde-dpa-ml'), notes: 'Legacy M3 version.' },
  'KDE-DPA-ML-M4': { id: 'KDE-DPA-ML-M4', blades: 2, screw: 'M4', propRange: [15.5, 21.5], motors: ['KDE4215XF-465', 'KDE5215XF-330'], mass_g: 14, price: 25, conf: 'M', unverified: ['mass_g'], src: KDE('kde-dpa-ml-m4'), notes: 'Covers motors up to KDE6815XF.' },
  'KDE-DPAHL-ML': { id: 'KDE-DPAHL-ML', blades: 2, screw: 'M4', propRange: [24.5, 30.5], motors: ['KDE7215XF-135'], mass_g: 33, price: 30, conf: 'H', src: KDE('kde-dpahl-ml') },
  'KDE-TPAHL-ML': { id: 'KDE-TPAHL-ML', blades: 3, screw: 'M4', propRange: [24.5, 30.5], motors: ['KDE7215XF-135'], mass_g: 45, price: 40, conf: 'L', unverified: ['mass_g', 'price'], src: '', notes: 'Assumed heavy-lift triple adapter; verify part exists.' },
};

// Power distribution / sensing options.
export const PDBS = {
  kore: { id: 'kore', name: 'CubePilot Kore carrier', iCont: 140, iSurge: 280, cells: [2, 12], mass_g: 79, size: [88,12,100], connector: null, price: 369.90, conf: 'H', unverified: ['size'], src: 'https://docs.spektreworks.com/carrier_board_v1_3_1/', notes: 'Board only. Approximate geometry. USD list prices from SpektreWorks.' },
  pm07: { id: 'pm07', name: 'Holybro PM07', iCont: 90, iSurge: 140, cells: [2, 12], mass_g: 40.3, size: [70,12,50], unverified: ['size'], connectorA: 30, price: 44, conf: 'H', src: 'https://docs.holybro.com/power-module-and-pdb/power-module/pm07-quick-start-guide', notes: 'Holybro docs say 2–12S. Pre-soldered XT60 is 30 A continuous.' },
};

// Avionics & accessories. pos: [x right, y up, z back] in mm relative to frame hub top-center.
// size: box dims [w,h,d] mm for inertia & rendering.
export const AVIONICS = {
  cube: { id: 'cube', name: 'Cube Orange+ on ADS-B carrier', mass_g: 75, size: [94.5, 40, 44.3], pos: [0, 22, 0], current_A: 0.35, price: 400, notes: 'SpektreWorks ADS-B set price. Combined mass estimated.', conf: 'L', unverified: ['mass_g'], src: 'https://docs.px4.io/main/en/flight_controller/cubepilot_cube_orangeplus.html', color: 0xff7a1a },
  here4: { id: 'here4', name: 'Here4 RTK GNSS', mass_g: 60, size: [68, 16, 68], cyl: true, pos: [0, 180, 60], current_A: 0.15, price: 250, conf: 'H', src: 'https://docs.cubepilot.org/here-4/here-4-manual', color: 0x1d1d1f },
  gpsmast: { id: 'gpsmast', name: 'M600 Pro collapsible GPS mount', mass_g: 80, size: [20, 160, 20], pos: [0, 90, 60], current_A: 0, price: 49.35, conf: 'L', unverified: ['mass_g'], src: 'https://www.bhphotovideo.com/c/product/1324826-REG/dji_cp_sb_000333_matrice_600_pro_part23_collapsible_gps.html', notes: 'Discontinued; geometry unknown. A printed GPS mast can replace it.', color: 0x333338 },
  cubeid: { id: 'cubeid', name: 'CubeID (Std. Remote ID)', mass_g: 10, size: [25, 3.5, 13.75], pos: [40, 6, 60], current_A: 0.05, price: 69, conf: 'H', src: 'https://docs.cubepilot.org/cube-id/cube-id.md', color: 0x2266cc },
  rx: { id: 'rx', name: 'FrSky Archer R10 Pro', mass_g: 21, size: [48.5, 17, 33], pos: [-60, 10, -60], current_A: 0.08, price: 51.99, conf: 'M', src: 'https://www.flyingtech.co.uk/product/frsky-archer-r10-pro-2-4ghz-10ch-pwm-receiver-with-sbus-fport/', color: 0x222222 },
  sik: { id: 'sik', name: 'Holybro SiK Telemetry V3', mass_g: 23.5, size: [28, 10.7, 53], pos: [60, 8, -60], current_A: 0.1, price: 75.95, conf: 'H', src: 'https://holybro.com/products/sik-telemetry-radio-v3', color: 0x1a1a1a },
  ubec: { id: 'ubec', name: 'KDE-UBECUVC', mass_g: 110, size: [60, 18, 40], pos: [0, -14, 70], current_A: 0.05, price: 95, conf: 'H', src: KDE('kde-ubecuvc'), color: 0x3a3a3f, cells: [4, 14] },
  ruko: { id: 'ruko', name: 'Ruko R111 Remote ID', mass_g: 13.5, size: [40, 12, 25], pos: [-40, 6, 60], current_A: 0, price: 39.99, conf: 'M', unverified: ['size'], src: 'https://www.ruko.net/blogs/ruko/introducing-ruko-r111-remote-id-module-enhancing-drone-safety-and-compliance', color: 0xdddddd },
  rail: { id: 'rail', name: 'Foxtech payload rail kit', mass_g: 180, size: [200, 20, 160], pos: [0, -70, 0], current_A: 0, price: 40, conf: 'L', unverified: ['mass_g', 'size'], src: 'https://www.foxtechfpv.com/k130d130-gimbal-loading-kits-p-1316.html', color: 0x444448 },
};

// Battery chemistry (pack-level). R0 per cell is estimated from capacity & C rating (L).
export const CHEMISTRY = {
  lipo: { name: 'LiPo', vFull: 4.2, vNom: 3.7, vCut: 3.5, whkg: 150, conf: 'L' },
  lihv: { name: 'LiHV', vFull: 4.35, vNom: 3.8, vCut: 3.5, whkg: 155, conf: 'L' },
  liion: { name: 'Li-ion 21700', vFull: 4.2, vNom: 3.6, vCut: 3.0, whkg: 210, conf: 'L' },
};

// Printing materials (report table). uts/e are XY; zFactor = Z/XY strength ratio. hdt @0.45 MPa.
export const MATERIALS = {
  pla: { name: 'PLA', rho: 1.17, uts: 52.3, zFactor: 0.90, E: 2.7, hdt: 60, color: 0xe8e8e8, note: 'Prototypes only; creeps in sun' },
  petg: { name: 'PETG', rho: 1.25, uts: 50.8, zFactor: 0.68, E: 1.65, hdt: 78, color: 0x4aa3df, note: 'Minimum for outdoor parts' },
  petgcf: { name: 'PETG-CF', rho: 1.25, uts: 59, zFactor: 0.64, E: 2.46, hdt: 68, color: 0x2b2b2e, note: 'Stiff brackets' },
  asa: { name: 'ASA', rho: 1.13, uts: 43.8, zFactor: 0.5, E: 1.9, hdt: 103, color: 0xf0f0ea, note: 'Best UV; sun-exposed parts', unverified: ['E', 'zFactor'] },
  pc: { name: 'PC', rho: 1.19, uts: 69.1, zFactor: 0.5, E: 2.1, hdt: 111, color: 0xcfd8dc, note: 'Hot zones', unverified: ['E', 'zFactor'] },
  pa6cf: { name: 'PA6-CF (annealed)', rho: 1.17, uts: 109.3, zFactor: 0.5, E: 6.0, hdt: 215, color: 0x1f1f22, note: 'Arm clamps, motor-adjacent; dry before printing', unverified: ['E', 'zFactor'] },
  pa12mjf: { name: 'PA12 MJF', rho: 1.01, uts: 48, zFactor: 1.0, E: 1.7, hdt: 175, color: 0x6b6b70, note: 'Service bureau; isotropic' },
  tough2000: { name: 'Tough 2000 resin', rho: 1.03, uts: 40.4, zFactor: 1.0, E: 1.8, hdt: 70, color: 0x9aa0a6, note: 'Small fixtures' },
  tpu: { name: 'TPU 95A', rho: 1.22, uts: 30, zFactor: 0.8, E: 0.026, hdt: 60, color: 0xff5a36, note: 'Dampers, bumpers', unverified: ['uts', 'hdt'] },
};

// Example drones. Several carry real-world mistakes for the checks to catch: legacy M3 prop adapters,
// an unsupported motor/prop pairing and high full-throttle current through Kore.
export const PRESETS = {
  octo: {
    name: 'Coaxial X8 octocopter (D130)', frameId: 'd130x8', motorId: 'KDE5215XF-330', escId: 'KDE-UAS75HVC',
    propId: 'KDE-CF215-TP', adapterId: 'KDE-TPA-ML', bladeScrew: 'M4', pdb: 'kore',
    battery: { chem: 'lipo', cells: 4, capacity: 22000, packs: 2, cRating: 25 },
    avionics: { cube: 1, here4: 1, gpsmast: 1, cubeid: 1, rx: 1, sik: 1, ubec: 1, rail: 1, ruko: 0 },
  },
  hex: {
    name: 'Mid-size hexacopter (Tarot X6)', frameId: 'tarotx6', motorId: 'KDE4215XF-465', escId: 'KDEXF-UAS55',
    propId: 'KDE-CF185-DP', adapterId: 'KDE-DPA-ML', bladeScrew: 'M4', pdb: 'kore',
    battery: { chem: 'lipo', cells: 6, capacity: 22000, packs: 1, cRating: 25 },
    avionics: { cube: 1, here4: 1, gpsmast: 1, cubeid: 1, rx: 1, sik: 1, ubec: 1, rail: 0, ruko: 0 },
  },
  quad: {
    name: 'Mid-size quadcopter (Tarot X4)', frameId: 'tarotx4', motorId: 'KDE4215XF-465', escId: 'KDEXF-UAS55',
    propId: 'KDE-CF185-DP', adapterId: 'KDE-DPA-ML', bladeScrew: 'M4', pdb: 'kore',
    battery: { chem: 'lipo', cells: 6, capacity: 16000, packs: 1, cRating: 25 },
    avionics: { cube: 1, here4: 1, gpsmast: 1, cubeid: 1, rx: 1, sik: 1, ubec: 1, rail: 0, ruko: 0 },
  },
  small: {
    name: 'Small quadcopter (ZD550)', frameId: 'zd550', motorId: 'KDE2814XF-515', escId: 'KDEXF-UAS35',
    propId: 'KDE-CF125-TP', adapterId: 'KDE-TPA-ML', bladeScrew: 'M3', pdb: 'kore',
    battery: { chem: 'lipo', cells: 4, capacity: 5000, packs: 1, cRating: 30 },
    avionics: { cube: 1, here4: 1, gpsmast: 1, cubeid: 1, rx: 1, sik: 1, ubec: 1, rail: 0, ruko: 0 },
  },
  heavy: {
    name: 'Heavy-lift X8 (7215 + CF275-DP, 8S)', frameId: 'd130x8', motorId: 'KDE7215XF-135', escId: 'KDE-UAS95HVC',
    propId: 'KDE-CF275-DP', adapterId: 'KDE-DPAHL-ML', bladeScrew: 'M4', pdb: 'kore',
    battery: { chem: 'lipo', cells: 8, capacity: 22000, packs: 2, cRating: 25 },
    avionics: { cube: 1, here4: 1, gpsmast: 1, cubeid: 1, rx: 1, sik: 1, ubec: 1, rail: 1, ruko: 0 },
  },
  heavyBad: {
    name: 'Heavy-lift X8, mismatched props (7215 + CF215-DP)', frameId: 'd130x8', motorId: 'KDE7215XF-135', escId: 'KDE-UAS95HVC',
    propId: 'KDE-CF215-DP', adapterId: 'KDE-DPA-ML-M4', bladeScrew: 'M4', pdb: 'kore',
    battery: { chem: 'lipo', cells: 12, capacity: 16000, packs: 2, cRating: 25 },
    avionics: { cube: 1, here4: 1, gpsmast: 1, cubeid: 1, rx: 1, sik: 1, ubec: 1, rail: 1, ruko: 0 },
  },
};

export function defaultBuild(presetKey = 'quad') {
  const { minutes = 20, ...p } = structuredClone(PRESETS[presetKey]);
  return {
    schema_version: 1,
    ...p,
    customFrame: structuredClone(FRAMES.custom),
    hexPattern: 'PNPNPN',
    coaxLowerFactor: 0.72,
    payload: { mass_g: 0, offset: [0, -130, 0], size: [150, 100, 150] },
    env: { alt_m: 0, temp_C: 20, wind_ms: 0, gust_ms: 0 },
    usableFrac: 0.8,
    wiringFrac: 0.06,
    printed: [],
    mission: { purpose: 'general', payload_g: 0, endurance_min: minutes, redundancy: 'any', maxSize_mm: 0 },
  };
}

// The Cube module is shared. A Kore build already lists its carrier separately.
export function avionicsFor(build,id) {
  const part=AVIONICS[id];
  // A power board sold as a set can bring its own controller and GPS (see starter.js).
  const kit=PDBS[build.pdb]?.kit?.[id];
  if(kit) return {...part,...kit};
  return id==='cube' && build.pdb==='kore'
    ? {...part,name:'Cube Orange+ module',mass_g:33,size:[38.25,22.3,38.25],
       price:277.83,conf:'M',unverified:[],src:'https://www.airbot-systems.com/produit/cube-orange-imu-v8/?lang=en',
       notes:'SpektreWorks module price. Kore carrier listed separately.'}
    : part;
}
