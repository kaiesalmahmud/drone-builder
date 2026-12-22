// The physics behind a lesson: one equation with the learner's own numbers in it.
const G = 9.80665, n = (x, d = 0) => x.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d });
const use = (a) => a.build.usableFrac ?? 0.8;
const area = (inch) => Math.PI * (inch * 0.0127) ** 2;
export const EQUATIONS = {
  lift: { f: ['T', '=', 'm', '×', 'g'], of: (a) => `${n(a.mp.mass, 2)} kg × 9.81 m/s² = ${n(a.mp.mass * G, 1)} N`, say: (a) => `T is the lift it takes to hover, m the mass and g gravity. Shared by ${a.rotors.length} motors, each one carries ${n(a.mp.mass * 1000 / a.rotors.length)} g.` },
  balance: { f: ['correction', '=', 'P', '×', 'tilt', '+', 'D', '×', 'tilt rate'], say: () => 'P pushes harder the further it tilts. D slows the motion so it does not swing past level. Tuning a drone means choosing these two numbers well.' },
  'prop-choice': { f: ['P', '=', 'T', { sup: '1.5' }, '÷', '√(2 ρ A)'], of: (a) => { const T = a.mp.mass * G / a.rotors.length; return `${n(T ** 1.5 / Math.sqrt(2 * a.rho * area(a.r.prop.d)))} W per propeller at ${a.r.prop.d} inches`; }, say: () => 'The least power P that can hold a thrust T with a propeller of area A in air of density ρ. A larger area always needs less. Real propellers need about twice this.' },
  'motor-choice': { f: ['rpm', '≈', 'Kv', '×', 'V'], of: (a) => `${n(a.r.motor.kv)} × ${n(a.r.pack.vNom, 1)} V = ${n(a.r.motor.kv * a.r.pack.vNom)} rpm`, say: () => 'This is the speed with no propeller fitted. The propeller loads the motor and slows it down.' },
  'battery-choice': { f: ['t', '=', 'E', '×', 'u', '÷', 'P'], of: (a) => `${n(a.r.pack.Wh)} Wh × ${n(use(a), 2).replace(/0$/, '')} ÷ ${n(a.hover.power)} W = ${n(a.r.pack.Wh * use(a) / a.hover.power * 60, 1)} min`, say: () => 'E is the stored energy (volts × amp-hours) P the power it takes to hover and u the share you use, normally 0.8. The rest stays in the battery to protect it. The plot also counts voltage sag, so it can differ a little.' },
  'esc-choice': { f: ['P', '=', 'V', '×', 'I'], of: (a) => `${n(a.r.pack.vNom, 1)} V × ${n(a.hover.current, 1)} A = ${n(a.r.pack.vNom * a.hover.current)} W in a hover`, say: () => 'The same power at a higher voltage needs less current, which is why big drones use batteries with more cells.' },
};
