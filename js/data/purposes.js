// What the drone is for sets what "good" means. Hover-throttle guidance follows eCalc's purpose-specific
// advice (≈45% for agile craft up to ≈70% for slow camera/endurance platforms); T/W and flight-time
// targets are engineering judgement (L) and are shown to the user as targets, not limits.
export const PURPOSES = {
  general: { label: 'General purpose', icon: '◇', blurb: 'A balanced, all-round drone.', hover: [65, 80], tw: [1.8, 1.2], endurance: 20 },
  camera: { label: 'Camera / inspection', icon: '◉', blurb: 'Smooth, stable flight with reserve for wind.', hover: [60, 72], tw: [2.0, 1.5], endurance: 20 },
  mapping: { label: 'Mapping / long flights', icon: '⌖', blurb: 'Maximum flight time, gentle flying.', hover: [70, 80], tw: [1.6, 1.3], endurance: 30 },
  heavy: { label: 'Heavy lift / delivery', icon: '⬇', blurb: 'Carry a big payload with margin to spare.', hover: [65, 75], tw: [2.0, 1.6], endurance: 15 },
  agile: { label: 'Sport / agile', icon: '⚡', blurb: 'Fast, punchy and responsive.', hover: [45, 55], tw: [3.0, 2.0], endurance: 8 },
};

/** Targets for a build: hover = [pass ≤, warn ≤] %, tw = [pass ≥, warn ≥]. */
export function targetsFor(build) {
  const p = PURPOSES[build?.mission?.purpose] || PURPOSES.general;
  return { ...p, key: PURPOSES[build?.mission?.purpose] ? build.mission.purpose : 'general' };
}
