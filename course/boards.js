// The real boards of chapter 5, in millimetres, seen from above with the nose of the drone at the top.
// Data only: connectors.js draws them. Port names are the ones printed on the board.
//
// Where the layouts come from:
//   Pixhawk 6C   PX4 user guide product picture and Holybro pinout page (44 x 84.8 mm)
//   PWM board    PX4 X500 V2 + Pixhawk 6C build guide (outputs 8 to 1, signal row on top)
//   PM02, PDB    PX4 PM02 page and the same build guide. Outline sizes are estimated from the photographs
//   PM07         PX4 Pixhawk 4 quick start, "Power Management Board" (68 x 50 mm)
//   Cube         PX4 Cube Orange+ page (94.5 x 44.3 mm), with the CAN sockets in CubePilot's ADS-B carrier order
//   Kore         SpektreWorks Kore v1.3.1 dimension drawing (108.71 x 116.74 mm)
// Connector sizes: JST GH 1.25 mm pitch, Molex CLIK-Mate, Amass XT60 (15.5 x 8.1 mm) and XT30 (10.2 x 5.2 mm).

// plug: what the socket is. Two ends mate when MATES says so.
const p = (id, name, plug, x, y, o = {}) => ({ id, name, plug, x, y, ...o });
export const pinsOf = (plug) => +(/^(?:gh|clik|zh)(\d+)$/.exec(plug)?.[1] || 0);
export const widthOf = (plug) => { const n = pinsOf(plug); return plug.startsWith('clik') ? 2 * (n - 1) + 5.2 : plug.startsWith('zh') ? 1.5 * (n - 1) + 3.6 : 1.25 * (n - 1) + 4.5; };
const KIND = { xt60m: 'XT60 plug', xt60f: 'XT60 plug', xt30f: 'XT30 plug', xt30m: 'XT30 plug', pads: 'solder pads', servo: '3-pin header', usb: 'USB socket' };
export const kindOf = (plug) => KIND[plug] || `${pinsOf(plug)}-pin socket`;
export const fits = (end, plug) => end === plug || (end === 'xt60f' && plug === 'xt60m') || (end === 'xt30m' && plug === 'xt30f') || (end === 'bare' && plug === 'pads');

const corner = (x, y, r, outs, lx, ly) => p('main', `MAIN ${outs.join(' and ')}`, 'servo', x, y, { r, outs, lx, ly });
const escPads = (x, y, x2, y2, lx, ly) => p('esc', 'ESC pads', 'pads', (x + x2) / 2, (y + y2) / 2, { plus: [x, y], minus: [x2, y2], turn: 45, lx, ly });
const xt30 = (x, y, r) => p('esc', 'OUT', 'xt30f', x, y, { r });
const pads07 = (x, y, plus, minus) => p('esc', 'ESC pads', 'pads', x, y, { plus: [plus, y], minus: [minus, y], size: [3.3, 5.2] });

export const BOARD = {
  pix: { name: 'Pixhawk 6C', w: 44, h: 84.8, ports: [
    p('power', 'POWER1', 'gh6', 8.4, 43.8), p('dsm', 'DSM', 'zh3', 23.8, 43.8), p('usb', 'USB', 'gh4', 37, 43.8),
    p('power2', 'POWER2', 'gh6', 8.4, 51.2), p('gps2', 'GPS2', 'gh6', 23.6, 51.2), p('can1', 'CAN1', 'gh4', 37, 51.2),
    p('gps', 'GPS1', 'gh10', 11, 58.6), p('sbus', 'SBUS OUT', 'gh3', 26.3, 58.6), p('can2', 'CAN2', 'gh4', 37, 58.6),
    p('telem', 'TELEM1', 'gh6', 8.4, 66), p('telem2', 'TELEM2', 'gh6', 22.3, 66), p('telem3', 'TELEM3', 'gh6', 35.6, 66),
    p('rc', 'PPM/SBUS RC', 'gh5', 15.8, 73.2), p('i2c', 'I2C', 'gh4', 29.5, 73.2),
    p('fmu', 'FMU PWM OUT', 'gh10', 11, 80.4), p('main', 'I/O PWM OUT', 'gh10', 33, 80.4)] },
  pwm: { name: 'PWM board', w: 33, h: 36, ports: [p('pwm', 'PWM OUT 1 to 8', 'servo', 16.5, 30.5, { row: Array.from({ length: 8 }, (_, i) => [8 - i, 7.6 + i * 2.54]), signalTop: 1 })] },
  pm02: { name: 'PM02 power module', w: 62, h: 20, ports: [p('batt', 'PM02 battery plug', 'xt60m', 8, 10, { r: 90 }), p('source', 'PM02 cable socket', 'gh6', 43, 16.4)] },
  pdb: { name: 'Power distribution board', w: 64, h: 60, ports: [
    p('pdbin', 'BAT IN', 'xt60m', 32, 50, { r: 0 }), xt30(7.5, 21, 90), xt30(56.5, 21, -90), xt30(7.5, 38, 90), xt30(56.5, 38, -90), xt30(24, 7.5, 180), xt30(40, 7.5, 180)] },
  pm07: { name: 'PM07 power board', w: 92, h: 50, ports: [
    p('batt', 'PM07 battery plug', 'xt60m', 9, 25, { r: 90, flip: 1 }), p('source', 'PWR1', 'gh6', 89, 17, { r: 90 }), p('source2', 'PWR2', 'gh6', 89, 32, { r: 90 }),
    // one pair at each corner first, then the inner ones
    ...[[28, 0], [82.4, 1], [36.2, 1], [74.1, 0]].flatMap(([x, odd]) => [2.7, 47.3].map((y) => pads07(x, y, x + (odd ? -2 : 2), x + (odd ? 2 : -2))))] },
  cube: { name: 'Cube Orange+ on its ADS-B carrier', w: 44.3, h: 104, ports: [
    p('can2', 'CAN2', 'gh4', 14, 7.6), p('can1', 'CAN1', 'gh4', 23.8, 7.6), p('telem2', 'TELEM2', 'gh6', 35, 7.6),
    p('dsm', 'SPKT', 'zh3', 5.4, 16, { r: 90 }), p('adc', 'ADC', 'gh3', 12.6, 16), p('telem', 'TELEM1', 'gh6', 22.8, 16), p('gps2', 'GPS2', 'gh6', 35, 16),
    p('usb', 'USB', 'gh6', 10, 24.2), p('i2c', 'I2C2', 'gh4', 20.6, 24.2), p('gps', 'GPS1', 'gh8', 33.4, 24.2),
    p('sbus', 'SBUSo', 'servo', 4.8, 74.5, { col: 1 }), p('power', 'POWER1', 'clik6', 16.6, 74.5), p('power2', 'POWER2', 'clik6', 33.4, 74.5),
    p('rc', 'RCIN', 'servo', 3.5, 99.3, { col: 1 }), p('main', 'MAIN OUT 1 to 8', 'servo', 15.1, 99.3, { row: Array.from({ length: 8 }, (_, i) => [8 - i, 6.2 + i * 2.54]) }),
    p('aux', 'AUX OUT 1 to 6', 'servo', 33.5, 99.3, { row: Array.from({ length: 6 }, (_, i) => [6 - i, 27.1 + i * 2.54]) })] },
  kore: { name: 'Kore carrier with the Cube on top', w: 108.7, h: 116.7, ports: [
    p('j1', 'J1', 'clik6', 33.8, 4), p('gps', 'GPS1', 'gh8', 48.9, 4), p('i2c', 'I2C1', 'gh4', 63, 4), p('telem', 'TLM1', 'gh6', 75.6, 4),
    p('can2', 'CAN2', 'gh4', 31.9, 12.8), p('spi', 'SPI', 'gh7', 46.6, 12.8), p('i2c2', 'I2C2', 'gh4', 61.9, 12.8), p('telem2', 'TLM2', 'gh6', 75.6, 12.8),
    p('j14', 'J14', 'clik4', 31.9, 21.6), p('adc', 'ADC', 'gh4', 43.3, 21.6), p('batt2', 'BATT2', 'gh4', 54.1, 21.6), p('i2c2', 'I2C2', 'gh4', 65, 21.6), p('dsm', 'DSM', 'zh3', 76.7, 21.6),
    p('can1', 'CAN1', 'gh4', 33.1, 30.4), p('usb', 'USB', 'usb', 46.6, 30.4), p('gps2', 'GPS2', 'gh6', 61.3, 30.4), p('j19', 'J19', 'clik5', 75, 30.4),
    p('aux', 'AUX 1 to 6', 'servo', 95.2, 77.9, { grid: 6 }), p('sbus', 'SBUS', 'servo', 95.2, 85.8, { grid: 1 }), p('rc', 'PPM', 'servo', 95.2, 88.4, { grid: 1 }),
    p('batt', 'MAIN PWR', 'pads', 54.3, 111.2, { plus: [47.8, 111.2], minus: [60.8, 111.2], size: [8.9, 10.6] }),
corner(7.7, 21.6, 135, [3, 5], 15.5, 24), corner(89, 10.9, -135, [1, 6], 84.6, 18.4), corner(19.4, 105.8, 45, [2, 8], 26.6, 102.4), corner(100.6, 94.8, -45, [4, 7], 91, 95.6),
    escPads(18.3, 7.2, 12.2, 13.4, 20.6, 15.4), escPads(104.4, 20.6, 98.2, 14.4, 94.6, 23.4), escPads(4.6, 93.4, 10.9, 99.7, 14.4, 92.6), escPads(90.7, 106.3, 97, 100, 86, 101.6)] },
};

for (const q of BOARD.kore.ports) q.below = true; // its labels are printed under the sockets

// Where each board stands. wide: beside the cables. tall: under them, on a phone.
// cut hides the top of the Pixhawk, which has no sockets, where room is short.
export const SCENES = {
  pm02: {
    power: { wide: { w: 118, h: 90, at: [['pm02', 0, 2], ['pdb', 0, 26], ['pix', 74, 3]] }, tall: { w: 70, h: 122, at: [['pdb', 3, 4], ['pm02', 0, 70, { turn: 1 }], ['pix', 26, 70, { cut: 35 }]] } },
    signal: { wide: { w: 88, h: 90, at: [['pix', 0, 5], ['pwm', 55, 49]] }, tall: { w: 60, h: 94, at: [['pix', 8, 4, { cut: 35 }], ['pwm', 13.5, 58]] } },
  },
  pm07: {
    power: { wide: { w: 142, h: 109, at: [['pm07', 0, 30], ['cube', 97.7, 5]] }, tall: { w: 92, h: 164, at: [['pm07', 0, 4], ['cube', 23.8, 60]] } },
    signal: { wide: { w: 44.3, h: 113, at: [['cube', 0, 5]] }, tall: { w: 60, h: 113, at: [['cube', 7.8, 5]] } },
  },
  kore: Object.fromEntries(['power', 'signal'].map((k) => [k, { wide: { w: 108.7, h: 117, at: [['kore', 0, 0]] }, tall: { w: 108.7, h: 117, at: [['kore', 0, 0]] } }])),
};
export const portsOn = (pdb, side) => { const seen = new Map(); for (const [b] of SCENES[pdb][side].wide.at) for (const q of BOARD[b].ports) if (!seen.has(q.id)) seen.set(q.id, q); return [...seen.values()]; };
