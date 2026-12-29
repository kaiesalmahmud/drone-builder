// How the lessons and the workbench point at each other. Both pages import this one table.
export const LESSON_NAMES = {
  lift: 'Push air down, go up', steer: 'Steer with motor speed', balance: 'Why it needs a brain', tour: 'Take a drone apart', paths: 'Power and signals',
  job: 'Pick a job and a frame', 'prop-choice': 'Choose the propeller', 'motor-choice': 'Match a motor to it', 'battery-choice': 'Size the battery', 'esc-choice': 'Carry the current', electronics: 'Add senses and radio', review: 'Check the whole design',
  tools: 'Tools that keep you safe', assemble: 'Build from the inside out', 'power-wires': 'Connect the power', 'signal-wires': 'Connect the signals', 'motor-order': 'Number the motors',
  'first-power': 'The first power-up', sensors: 'Teach it which way is down', 'motor-test': 'Find the two motor faults', 'first-hover': 'Your first hover',
};
export const lessonURL = (id) => `./#/${id}`;

// lesson → the workbench view that continues it: [address, button text, what is there]
export const TOOL_FOR = {
  lift: ['analyze/thrust', 'Plot thrust and current', 'The measured curves behind this lesson, for your own motors.'],
  steer: ['practice/Motion', 'See each motor’s part in a turn', 'Power, airflow and motor speeds drawn on the 3D model.'],
  balance: ['fly', 'Fly without position hold', 'Switch the simulator to Manual and feel what the controller still does.'],
  tour: ['design', 'Open the drone in Design', 'Click any part for its full data.'],
  paths: ['analyze/anatomy', 'Open the system diagram', 'Every block of your drone and how it connects.'],
  find: ['practice/Discover', 'Explore the parts in 3D', 'Pull the model apart and pick out any part.'],
  job: ['design/airframe', 'Compare every frame', 'The full catalogue, with weight limits and spacing.'],
  'prop-choice': ['analyze/momentum', 'Plot power against diameter', 'Why a bigger propeller needs less power, for your weight.'],
  'motor-choice': ['analyze/props', 'Compare efficiency curves', 'Test data for this motor with each propeller.'],
  'battery-choice': ['analyze/discharge', 'Simulate the battery draining', 'Voltage and current through one full hover.'],
  'esc-choice': ['design/power', 'Check the power system', 'Ratings, connectors and wire sizes in detail.'],
  electronics: ['design/avionics', 'See all the electronics', 'Every sensor and radio in the catalogue.'],
  review: ['analyze/mass', 'Analyze the whole design', 'Mass, efficiency, battery size and motor failure.'],
  tools: ['guide', 'Open the build guide', 'All steps for your own parts, with tool lists.'],
  assemble: ['practice/Build', 'Practise the assembly in 3D', 'Fit each part of your own drone in order.'],
  inspect: ['guide', 'Open the build guide', 'What to check at every step.'],
  'power-wires': ['wiring', 'Open your wiring sheet', 'Every wire, gauge and connector for your parts.'],
  'signal-wires': ['practice/Wire', 'Practise on the real ports', 'The ports of your own flight controller.'],
  'motor-order': ['wiring', 'Open your wiring sheet', 'Outputs, positions and directions in one table.'],
  'first-power': ['guide', 'Open the bench test steps', 'The full power-up procedure.'],
  sensors: ['practice/Setup', 'Practise the full setup', 'Calibration steps in the order the real software uses.'],
  radio: ['practice/Setup', 'Practise the full setup', 'Calibrate a virtual transmitter.'],
  'motor-test': ['practice/Challenges', 'Find faults on another drone', 'Diagnose a drone with a hidden mistake.'],
  preflight: ['guide', 'See the first flight steps', 'The last stage of the build guide.'],
  'props-on': ['wiring', 'Open your wiring sheet', 'Motor numbers and directions for your drone.'],
  'first-hover': ['fly', 'Open the full simulator', 'Your drone with live telemetry, wind and all flight modes.'],
  square: ['fly', 'Fly the training drills', 'Circuit, figure eight and precision landing.'],
  'no-gps': ['fly', 'Add stronger wind', 'Set wind, gusts and motor failures yourself.'],
  trouble: ['practice/Challenges', 'Diagnose more faults', 'Practise on a drone with a hidden mistake.'],
};

// part → the lesson that teaches how to choose or fit it
export const LESSON_FOR_PART = {
  frame: 'job', layout: 'job', gear: 'job', prop: 'prop-choice', adapter: 'prop-choice', motor: 'motor-choice', esc: 'esc-choice', battery: 'battery-choice', pdb: 'esc-choice',
  cube: 'balance', here4: 'electronics', gpsmast: 'electronics', rx: 'electronics', sik: 'electronics', cubeid: 'electronics', ruko: 'electronics', payload: 'job',
};
// design check → the lesson that explains it
export const LESSON_FOR_CHECK = {
  tw: 'lift', hover: 'lift', mtow: 'job', clear: 'prop-choice', hubclear: 'prop-choice', mach: 'prop-choice', eff: 'prop-choice', propsize: 'motor-choice', pair: 'motor-choice', motorI: 'motor-choice', adapter: 'motor-choice',
  payloadfit: 'job', volt: 'battery-choice', crate: 'battery-choice', sag: 'battery-choice', dod: 'battery-choice', escI: 'esc-choice', escproto: 'signal-wires', pdb: 'esc-choice', xt60: 'esc-choice', pm07label: 'power-wires',
  rid: 'electronics', controller: 'balance', cg: 'balance', motorout: 'steer', acai: 'steer',
};
// design check → where the last page of chapter 3 sends the learner to put it right
export const FIX_FOR_CHECK = {
  ...Object.fromEntries(Object.entries({
    motorI: 'motor-choice', pair: 'motor-choice', propsize: 'motor-choice', adapter: 'motor-choice', escI: 'esc-choice', pdb: 'esc-choice', xt60: 'esc-choice', crate: 'battery-choice', volt: 'battery-choice',
    mtow: 'battery-choice', tw: 'battery-choice', hover: 'battery-choice', clear: 'prop-choice', hubclear: 'prop-choice', eff: 'prop-choice', mach: 'prop-choice', rid: 'electronics',
  }).map(([check, lesson]) => [check, '#/' + lesson])),
  // no lesson moves the payload or removes the flight controller, only the Design page does
  payloadfit: 'workbench.html#design/avionics', acai: '#/battery-choice', motorout: '#/job', cg: 'workbench.html#design/avionics', controller: 'workbench.html#design/avionics',
};
// chart → lesson
export const LESSON_FOR_CHART = { anatomy: 'paths', wiring: 'signal-wires', thrust: 'lift', props: 'motor-choice', momentum: 'prop-choice', capacity: 'battery-choice', discharge: 'battery-choice', mass: 'balance', motorout: 'steer' };
