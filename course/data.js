// The course's own choices, on top of the shared parts catalogue.
import { PRESETS, PROPS, MOTORS, ESCS, defaultBuild } from '../js/data/components.js';
export { loadTables } from '../js/data/starter.js';

// The three sets of brain and power board the course can wire up.
export const BOARDS = {
  pm02: { name: 'Pixhawk 6C set', brain: 'Pixhawk 6C', line: 'Controller, power module and GPS sold together. The easiest to wire.' },
  kore: { name: 'Cube Orange+ on a Kore board', brain: 'Cube Orange+', line: 'One board carries the controller and shares out the power. Built for bigger currents.' },
  pm07: { name: 'Cube Orange+ with a PM07', brain: 'Cube Orange+', line: 'A separate power board feeds the speed controllers.' },
};
export const LABEL = { T1045: 'T1045', '2216-920': '2216, 920 Kv', 'BLS-20A': 'BLHeli_S 20 A' };
export const partLabel = (id) => LABEL[id] || id;

const cubeAvionics = { ...PRESETS.starter.avionics, cubeid: 1, ruko: 0 };
const base = (over) => {
  const b = defaultBuild('small');
  return { ...b, ...structuredClone(over), name: 'My drone', battery: { ...b.battery, chem: 'lipo', packs: 1, cRating: 35, ...over.battery } };
};
// A sound set of parts for each frame. Choosing a frame starts from its set, and later lessons change one part at a time.
const kde = (over) => ({ pdb: 'kore', avionics: { ...cubeAvionics }, ...over });
export const SETS = {
  x500: () => base(PRESETS.starter),
  zd550: () => base(kde({ frameId: 'zd550', motorId: 'KDE2814XF-515', propId: 'KDE-CF125-DP', adapterId: 'KDE-DPA-ML', bladeScrew: 'M3', escId: 'KDEXF-UAS35', battery: { cells: 4, capacity: 5000 } })),
  tarotx4: () => base(kde({ frameId: 'tarotx4', motorId: 'KDE4215XF-465', propId: 'KDE-CF155-DP', adapterId: 'KDE-DPA-ML-M4', bladeScrew: 'M4', escId: 'KDEXF-UAS55', battery: { cells: 6, capacity: 12000 } })),
  tarotx6: () => base(kde({ frameId: 'tarotx6', motorId: 'KDE4215XF-465', propId: 'KDE-CF155-DP', adapterId: 'KDE-DPA-ML-M4', bladeScrew: 'M4', escId: 'KDEXF-UAS35', battery: { cells: 4, capacity: 16000 } })),
};
export const COURSE_FRAMES = Object.keys(SETS);

// The lessons can teach a design when all its main parts are among the ones they explain.
export const teachable = (b) => COURSE_FRAMES.includes(b?.frameId) && b.pdb in BOARDS && b.motorId in MOTORS && b.escId in ESCS
  && PROPS[b.propId]?.blades === 2 && PROPS[b.propId].d < 24 && (MOTORS[b.motorId].minPropIn || 0) < 24 && !b.printed?.length
  && !(b.frameId === 'tarotx6' && b.hexPattern === 'PPNNPN'); // the motor-order lesson teaches the standard pattern
