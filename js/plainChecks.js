// The design checks in plain words. The lessons and the simple view of the workbench both read this file,
// so one drone always gets one verdict and one list.
import { CHECK_HELP } from './learn/content.js';
import { loadedMax } from './physics/checks.js';

// The full check list also flags a motor that runs close to its rating. For a beginner, inside the rating is a pass.
const SOFT = (c, a) => c.id === 'motorI' && c.level === 'warn' && loadedMax(a).current <= a.r.motor.iCont;
// Whether Remote ID is needed depends on the country, so it is advice and does not block the design.
const LEGAL = (c) => c.id === 'rid' && c.level === 'fail';
// A drone that cannot lose a motor still flies. It is a choice to know about, not a fault.
const CHOICE = (c) => c.id === 'motorout' && c.level === 'fail';
export const soften = (checks, a) => checks.map((c) => (SOFT(c, a) ? { ...c, level: 'pass' } : LEGAL(c) || CHOICE(c) ? { ...c, level: 'warn' } : c));

// Problems worth showing a beginner, in plain words.
export const PLAIN = {
  tw: 'Not enough spare lift', hover: 'The motors work too hard just to hover', mtow: 'Heavier than the frame allows', clear: 'The propellers are too close together',
  hubclear: 'The propellers reach the centre plate', volt: 'The battery voltage does not suit every part', motorI: 'The motors can draw more than their rating',
  escI: 'The speed controllers have little headroom', pdb: 'Full throttle is more than the power board’s steady rating', crate: 'The battery cannot supply enough current',
  xt60: 'The battery plug is too small', payloadfit: 'The payload does not fit under the frame', pair: 'This motor and propeller pair is untested', propsize: 'The propeller is too big for the motor',
  adapter: 'The propeller adapter does not match', cg: 'The weight is off-centre', rid: 'Remote ID is missing', eff: 'The motors are not very efficient', mach: 'The propeller tips move very fast', controller: 'The flight controller is missing',
  acai: 'The motors cannot keep it steady', motorout: 'It may not survive a failed motor',
};
const SIMPLE = {
  tw: 'Spare lift is what lets the drone climb, brake and fight a gust.', hover: 'If hovering takes most of the power, little is left to correct a wobble.',
  mtow: 'Above the maker’s limit the arms bend, and hard landings break things.',
};
const MILD = { pdb: 'Fine for short bursts. Avoid long climbs at full power.' };
const ORDER = { fail: 0, warn: 1 };
export const issues = (checks) => checks.filter((c) => c.level in ORDER).sort((x, y) => ORDER[x.level] - ORDER[y.level])
  .map((c) => ({ id: c.id, level: c.level, title: PLAIN[c.id] || c.title, why: (c.level === 'warn' && MILD[c.id]) || SIMPLE[c.id] || CHECK_HELP[c.id]?.why || c.detail, value: c.value, check: c }));

// The checks as this visitor sees them: softened in the simple view, untouched under Advanced controls.
// Anything that blocks, warns or counts problems on screen reads these, so no page contradicts the verdict.
let memo = {};
export function shownChecks(ctx) {
  const { checks, analysis } = ctx, simple = !!ctx.state.simple;
  if (memo.checks !== checks || memo.simple !== simple) memo = { checks, simple, out: simple ? soften(checks, analysis) : checks };
  return memo.out;
}
export const blockers = (ctx) => { const fails = shownChecks(ctx).filter((c) => c.level === 'fail'); return ctx.state.simple ? issues(fails) : fails; };

// The one-line answer above the list. Only a failed check stops a design.
export function verdict(list) {
  const n = list.filter((x) => x.level === 'fail').length, notes = list.length - n;
  return n ? { lvl: 'fail', title: 'This drone is not ready', sub: `${n === 1 ? 'One thing needs' : n + ' things need'} to change.`, head: 'Fix these' }
    : { lvl: 'pass', title: 'This design works', sub: notes ? `${notes === 1 ? 'One thing' : notes + ' things'} to know before you build.` : 'Every check passed.', head: notes ? 'Good to know' : 'Design checks' };
}
