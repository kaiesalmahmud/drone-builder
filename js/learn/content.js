// Teaching content: what each component does, why it is needed, how to choose it and the trade-offs,
// plus a glossary, help for every design check and a guided course. Rules of thumb are flagged as such;
// numbers in the lessons are computed live from the user's build, never hard-coded.

export const term = (k, label) => `<span class="term" data-term="${k}">${label}</span>`;
const T = term;

// ------------------------------------------------------------------ component guide (by slot)
// need: essential | recommended | optional | situational
export const GUIDE = {
  frame: {
    name: 'Frame', icon: '✚', need: 'essential', tab: 'airframe',
    role: 'The skeleton. It holds the motors at a fixed distance from the centre and carries every other part.',
    why: `Every force passes through the frame. The ${T('wheelbase', 'wheelbase')} (motor-to-motor diagonal) sets the largest propeller you can fit, and big propellers are the most efficient. That makes the frame an <b>efficiency</b> decision as much as a structural one. Stiff arms also matter: arm flex and vibration end up in the flight controller's sensors.`,
    choose: [
      'Pick the propeller size first, then a frame that fits it: max prop ≈ sin(180°/arms) × wheelbase, minus 5–10% tip clearance.',
      `The frame's ${T('mtow', 'MTOW')} should be at least 1.2× your planned ${T('auw', 'all-up weight')}, battery and payload included.`,
      'Check there is space and a mounting method for the battery, avionics and payload (rails, plates).',
      'Folding arms make transport easy. Check the fold locks are tight, because play in them causes vibration.',
    ],
    tradeoffs: [
      ['Bigger wheelbase', 'Room for bigger, more efficient props. More space for payload.', 'Heavier, harder to transport, more rotational inertia so the drone responds more slowly.'],
      ['More arms (6, 8)', 'More lift and a chance to survive a motor failure.', 'More mass, cost, wiring and failure points. For the same frame size each prop must be smaller.'],
    ],
    mistakes: ['Choosing a frame before the propeller size.', 'Forgetting that MTOW includes the battery.', 'Using a frame whose arm tube diameter has no matching motor mounts or clamps.'],
  },
  layout: {
    name: 'Motor layout', icon: '✳', need: 'essential', tab: 'airframe',
    role: 'How many rotors you use and where they sit: quad, hexa, octo or coaxial X8.',
    why: `Thrust and steering both come from changing individual motor speeds. Roll and pitch come from speeding up one side. ${T('yaw', 'Yaw')} comes from the small reaction torque of the props, so it is the weakest axis. More rotors give more ways to make the same forces, which is what lets a hexa or octo keep flying after a failure.`,
    choose: [
      'Quad (4): simplest, lightest and most efficient for a given frame size. Losing any motor means a crash.',
      `Hexa (6): more lift. A standard hexa usually survives a motor failure by giving up yaw control (it spins), as the ${T('acai', 'controllability')} analysis shows.`,
      'Flat octo (8): best redundancy and smooth, but a large frame.',
      'Coaxial X8 (4 arms × 2): the redundancy of an octo in a quad-sized footprint. Lower props work in the upper props\' wake, which costs roughly 15–25% efficiency.',
    ],
    tradeoffs: [
      ['Quad', 'Efficient, cheap, simple.', 'No motor redundancy.'],
      ['Hexa / Octo', 'Lift and redundancy.', 'Cost, weight, smaller props for the same footprint.'],
      ['Coaxial X8', 'Redundancy plus a compact footprint.', 'Lower-rotor efficiency loss, taller stack, tricky motor mounts.'],
    ],
    mistakes: ['Assuming any hexa is fault-tolerant. The spin pattern matters (try PPNNPN in the Airframe tab).', 'Wiring motors in the wrong order or spin direction for the flight controller\'s layout.'],
  },
  prop: {
    name: 'Propellers', icon: '✢', need: 'essential', tab: 'propulsion',
    role: 'They make thrust by pushing air downwards. Diameter matters most for efficiency.',
    why: `Momentum theory says hovering costs P = T<sup>1.5</sup>/√(2ρA). For the same thrust, a bigger disc area A needs less power, because moving <i>more air slowly</i> beats moving <i>less air quickly</i>. This is why heavy-lift drones use huge, slow propellers. Lower ${T('discload', 'disc loading')} means longer flights.`,
    choose: [
      'Use the largest diameter your frame (tip clearance) and motor (rated prop range) allow.',
      'Low pitch suits hovering and slow flight. Higher pitch suits fast forward flight.',
      'Two blades are slightly more efficient. Three blades give more thrust from the same diameter and run smoother, so use them when diameter is limited.',
      `Prefer combinations the motor maker has tested (● in the prop list). Their ${T('ctcq', 'thrust and torque data')} are measured, not guessed.`,
      'Every prop needs the matching adapter: blade count, blade-screw size (M3 or M4) and motor.',
    ],
    tradeoffs: [
      ['Larger diameter', 'Much more efficient and quieter.', 'Needs a bigger frame and lower-Kv motor, responds more slowly, higher tip speed.'],
      ['3 blades vs 2', 'More thrust per diameter, smoother.', 'A few % less efficient, more expensive.'],
    ],
    mistakes: ['Mixing up CW and CCW props.', 'Using M3 adapters with M4 blades (several of the example drones make this mistake).', 'Skipping balancing, which shows up as vibration.'],
  },
  adapter: {
    name: 'Prop adapter', icon: '⊕', need: 'essential', tab: 'propulsion',
    role: 'The hub that clamps the separate KDE blades onto the motor.',
    why: 'KDE folding blades bolt into an adapter. If the adapter does not match the blade count, the blade-root screw size or the motor shaft pattern, the prop cannot be mounted safely.',
    choose: ['Match blade count (DPA = 2-blade, TPA = 3-blade).', 'Match the screw size. KDE moved 15.5–21.5" blades from M3 to M4.', 'Use heavy-lift (HL) adapters for the 7215 and 24.5"+ blades.'],
    tradeoffs: [], mistakes: ['Ordering the legacy M3 adapter for current M4 blades.'],
  },
  motor: {
    name: 'Motors', icon: '⚙', need: 'essential', tab: 'propulsion',
    role: 'They turn electrical power into torque that spins the props.',
    why: `A brushless motor's ${T('kv', 'Kv')} is how many RPM it spins per volt with no load. Big props need lots of torque at low RPM, which means a <b>low-Kv</b> motor on a higher voltage. Small props need a higher Kv. The motor must also survive its full-throttle current continuously without overheating.`,
    choose: [
      'Choose the prop first. The motor maker lists the prop range each motor is designed for.',
      'Kv × battery voltage × ~0.8 gives the loaded RPM. Check it reaches the RPM the prop needs for your thrust.',
      `Aim to hover at 40–60% throttle with a ${T('tw', 'thrust-to-weight')} ratio of about 2 at full throttle.`,
      'Full-throttle current at <b>full charge</b> must stay under the continuous rating.',
    ],
    tradeoffs: [
      ['Low Kv + big prop', 'Efficient, cool-running, long flights.', 'Needs higher voltage, more rotor inertia, slower response.'],
      ['High Kv + small prop', 'Snappy and cheaper.', 'Less efficient, higher current.'],
      ['Bigger (heavier) motor', 'Power headroom, runs cooler.', 'Added mass at the arm tips increases inertia.'],
    ],
    mistakes: ['Running a motor outside its cell-count range.', 'Checking current at nominal voltage, when a full pack draws much more.'],
  },
  esc: {
    name: 'ESCs (speed controllers)', icon: '⚡', need: 'essential', tab: 'propulsion',
    role: 'One per motor. Each takes power from the battery and drives its motor at exactly the speed the flight controller asks for.',
    why: 'Brushless motors need their coils switched in sequence. The ESC does this thousands of times per second and controls power by how it switches. It carries the motor\'s full current, so it heats up with it.',
    choose: [
      'Continuous rating ≥ 1.2× the motor\'s full-throttle current (eCalc warns above 85%).',
      'Voltage range must cover a fully charged pack.',
      'Mount ESCs in the prop wash. KDE ratings assume ≥5 mph airflow.',
      'Protocol: KDE UAS ESCs take PWM (no DShot/RPM telemetry), which affects how vibration filtering is set up.',
    ],
    tradeoffs: [['Bigger ESC', 'Headroom and reliability.', 'Mass and cost.'], ['ESC on the arm', 'Cooling and short motor wires.', 'Longer battery leads.']],
    mistakes: ['Sizing for nominal rather than full-charge current.', 'Enclosing ESCs with no airflow.'],
  },
  battery: {
    name: 'Battery', icon: '▮', need: 'essential', tab: 'power',
    role: 'The energy store. Its cell count (S) sets the voltage and its capacity sets flight time.',
    why: `The battery is usually the heaviest part (30–45% of ${T('auw', 'AUW')}). Adding capacity gives diminishing returns: every extra gram must be lifted, which raises hover power. The Battery lesson plots this curve for your drone. ${T('cell', 'Cell count')} fixes the voltage, and more voltage means less current for the same power.`,
    choose: [
      'Cell count (S): inside every component\'s range (motor, ESC, power module, BEC).',
      'Capacity: sweep it and stop where the endurance curve flattens or hover throttle climbs too high.',
      `${T('crate', 'C rating')}: max current ≤ ~60% of C × Ah. Manufacturer C ratings are optimistic.`,
      'Chemistry: LiPo for high power. Li-ion packs store ~40% more energy per kg but deliver less current, which suits efficient long-endurance builds.',
    ],
    tradeoffs: [
      ['Higher voltage (more S)', 'Lower current, less wiring loss and heat.', 'All parts must be rated for it. Bigger, pricier packs.'],
      ['More capacity', 'Longer flights, up to a point.', 'Heavier: less agile, higher hover throttle, past the peak flight time drops.'],
      ['Two packs in parallel', 'Capacity plus redundancy.', 'Must be matched and charged together.'],
    ],
    mistakes: [`Flying to empty: keep ${T('dod', 'depth of discharge')} ≤ 80%.`, 'Ignoring voltage sag under load.', 'Using connectors rated below the current (XT60 = 30 A).'],
  },
  pdb: {
    name: 'Power module / distribution', icon: '⎓', need: 'essential', tab: 'power',
    role: 'Splits battery power to the ESCs and measures voltage and current for the flight controller.',
    why: 'The flight controller needs to know how much energy is left to warn you and trigger return-home. Without current sensing, battery failsafes are guesswork. The distribution path must carry the full current of all motors.',
    choose: ['Current rating ≥ total full-throttle current, or let only sensing (not ESC current) pass through it.', 'Connectors and wire gauge rated for the current.', 'Calibrate the voltage and current scale (BATT_VOLT_MULT, BATT_AMP_PERVLT).'],
    tradeoffs: [['Integrated carrier (Kore)', 'Neat, fewer cables.', 'Limited current. Heavy builds need a separate PDB.']],
    mistakes: ['Routing 300 A through a module rated 90–140 A.'],
  },
  cube: {
    name: 'Flight controller', icon: '◎', need: 'essential', tab: 'avionics',
    role: 'The brain. Its sensors measure attitude and the autopilot (ArduPilot/PX4) adjusts every motor hundreds of times per second.',
    why: 'A multirotor is unstable by itself and would flip within a fraction of a second. The flight controller fuses gyro, accelerometer, barometer and GNSS data and runs control loops (attitude → rate → motor mix) to keep it level and follow your commands.',
    choose: ['Redundant IMUs (the Cube has three, isolated and heated).', 'Enough ports for GNSS, receiver, telemetry and payload.', 'Mount near the CG with the arrow forward, on vibration isolation.'],
    tradeoffs: [['Cube Orange+', 'Industrial-grade redundancy and a large ecosystem.', 'Cost and size.']],
    mistakes: ['Hard-mounting the controller, so vibration aliases into the sensors.'],
  },
  here4: {
    name: 'GNSS + compass', icon: '⌖', need: 'recommended', tab: 'avionics',
    role: 'Gives position and heading. It enables position hold (Loiter), return-to-launch and missions.',
    why: 'Without GNSS the drone can only hold its attitude and drifts with the wind. The compass gives heading. High motor currents create magnetic fields, so the unit sits on a mast away from power wires. Here4 adds RTK for centimetre-level positioning.',
    choose: ['Mount high and away from power cables (use the mast).', 'Arrow forward, rigidly mounted.'],
    tradeoffs: [['RTK GNSS', 'Centimetre accuracy.', 'Needs a base station or corrections feed.']],
    mistakes: ['Mounting the compass next to the battery or power leads.'],
  },
  gpsmast: { name: 'GNSS mast', icon: '┃', need: 'recommended', tab: 'avionics', role: 'Lifts the GNSS/compass away from magnetic interference.', why: 'Magnetic field strength falls quickly with distance, so 10–15 cm of height cuts compass interference a lot. A printed mast can replace the discontinued DJI part. Check its stiffness, because a wobbly mast degrades heading.', choose: ['Stiff and light, natural frequency well away from rotor speed.'], tradeoffs: [], mistakes: [] },
  rx: { name: 'RC receiver + transmitter', icon: '📡', need: 'essential', tab: 'avionics', role: 'A direct manual-control link from the pilot (Taranis X9D+ → Archer R10 Pro).', why: 'Even autonomous drones need a manual override and a failsafe that triggers when the link drops. For testing and first flights this is your main safety tool.', choose: ['Set failsafe to "no pulses" or RTL.', 'Antennas at 90° to each other and clear of carbon.'], tradeoffs: [], mistakes: ['Untested failsafe.'] },
  sik: { name: 'Telemetry radio', icon: '⇄', need: 'recommended', tab: 'avionics', role: 'Two-way link to a ground station (Mission Planner / QGroundControl).', why: 'Live battery, position and warnings, parameter tuning in the field, and uploading missions.', choose: ['Match the frequency to your region (433/915 MHz).'], tradeoffs: [], mistakes: [] },
  cubeid: { name: 'Remote ID', icon: '🆔', need: 'essential', tab: 'avionics', role: 'Broadcasts the drone\'s ID and location, as the law requires.', why: `${T('rid', 'Remote ID')} is mandatory in the US (FAA Part 89) for drones that must be registered (over 250 g). You need one compliant source. CubeID integrates with the Cube, so the separate Ruko module is redundant.`, choose: ['One compliant Standard Remote ID module.'], tradeoffs: [], mistakes: ['Fitting two modules.'] },
  ruko: { name: 'Remote ID (broadcast module)', icon: '🆔', need: 'situational', tab: 'avionics', role: 'Stand-alone Remote ID broadcaster.', why: 'Only needed if the flight controller has no Remote ID. Here CubeID already covers it.', choose: [], tradeoffs: [], mistakes: [] },
  ubec: { name: 'BEC (voltage regulator)', icon: '⎍', need: 'situational', tab: 'avionics', role: 'Steps pack voltage down to a clean 5–12 V rail for servos, gimbals and companion computers.', why: 'KDE ESCs have no built-in BEC. Payload electronics need a regulated supply that can handle the pack\'s full voltage.', choose: ['Input range covers the pack. Output current covers the payload.'], tradeoffs: [], mistakes: [] },
  rail: { name: 'Payload rail', icon: '═', need: 'optional', tab: 'avionics', role: 'Standard mounting rails for gimbals and payloads.', why: 'Lets you swap payloads and slide them to balance the CG.', choose: [], tradeoffs: [], mistakes: [] },
  gear: { name: 'Landing gear', icon: '⊥', need: 'essential', tab: 'airframe', role: 'Ground clearance for the payload and props. It absorbs landings and keeps the drone from tipping.', why: 'A wider stance resists tip-over on uneven ground. Height protects gimbals and keeps props out of grass.', choose: ['Stance width ≥ CG height when landed (rule of thumb).'], tradeoffs: [], mistakes: [] },
  payload: { name: 'Payload', icon: '▣', need: 'situational', tab: 'avionics', role: 'What the drone is for: camera, sensor, delivery.', why: `Payload mass drives every other choice. Payload position moves the ${T('cg', 'CG')}, which makes some motors work harder and reduces control margin.`, choose: ['Mount it centred under the hub.', 'Account for gimbal and cables.'], tradeoffs: [], mistakes: ['An off-centre payload, so one side runs at high throttle.'] },
  printed: { name: '3D-printed parts', icon: '⬡', need: 'optional', tab: 'printed', role: 'Custom mounts, guards, trays and adapters.', why: `Printing lets you adapt a frame to your payload quickly. Printed plastic is weaker than injection-moulded parts, weaker still between layers, and softens with heat (${T('hdt', 'HDT')}). It also adds mass at whatever lever arm you place it.`, choose: ['PETG at minimum for outdoor parts; ASA, PC or PA-CF near heat or in sun.', 'Orient the print so the loads run along the layers.', 'Use more perimeters (walls) for strength. Infill matters less.'], tradeoffs: [['More infill / walls', 'Stronger and stiffer.', 'Heavier.']], mistakes: ['PLA parts left in a hot car.', 'Masts whose natural frequency matches the rotor speed.'] },
};
GUIDE.here4.icon = '⌖';

// ------------------------------------------------------------------ glossary
export const GLOSSARY = {
  auw: ['All-up weight (AUW)', 'Total take-off mass: frame, propulsion, battery, avionics, payload, wiring.'],
  mtow: ['MTOW', 'Maximum take-off weight the frame maker allows. Keep AUW at or below ~90% of it.'],
  wheelbase: ['Wheelbase', 'Diagonal motor-to-motor distance. It sets the largest prop that fits.'],
  tw: ['Thrust-to-weight (T/W)', 'Max total thrust ÷ weight. ~2 gives room to climb, fight wind and keep control; below 1.5 is sluggish and risky.'],
  hover: ['Hover throttle', 'Throttle the busiest motor needs just to hover. ≤ 60–65% leaves headroom for control.'],
  gpw: ['Specific thrust (g/W)', 'Grams of thrust per watt of electrical power. Higher means more efficient and longer flights.'],
  discload: ['Disc loading', 'Thrust ÷ total prop disc area. Lower disc loading means less power to hover.'],
  kv: ['Kv', 'No-load RPM per volt of a brushless motor. Low Kv suits big props on high voltage.'],
  ctcq: ['Ct / Cq', 'Dimensionless thrust and torque coefficients of a propeller: T = Ct·ρ·n²·D⁴, Q = Cq·ρ·n²·D⁵.'],
  cell: ['Cell count (S)', 'Number of lithium cells in series. Each LiPo cell is 3.5–4.2 V (3.7 V nominal).'],
  mah: ['Capacity (mAh/Ah)', 'Charge the pack stores. Energy (Wh) = Ah × nominal voltage.'],
  crate: ['C rating', 'Max discharge current as a multiple of capacity: 25C × 16 Ah = 400 A (optimistic).'],
  dod: ['Depth of discharge', 'How much of the capacity you use. Landing at ~80% protects the pack and leaves a reserve.'],
  sag: ['Voltage sag', 'Pack voltage drops under load because of internal resistance. High current = more sag.'],
  cg: ['Centre of gravity (CG)', 'The balance point. It should sit at the thrust centre, otherwise some motors work harder.'],
  inertia: ['Moment of inertia', 'Resistance to rotation. Mass far from the centre (big arms, heavy motors) makes the drone slower to turn.'],
  acai: ['Controllability (ACAI)', 'Du et al.\'s measure of how much control authority remains while hovering. Zero or less means some direction cannot be controlled.'],
  yaw: ['Yaw', 'Rotation about the vertical axis. Multirotors control it only through prop reaction torque, so it is the weakest axis.'],
  motorout: ['Motor-out tolerance', 'Whether the drone keeps control after one motor fails. Quads cannot; octos and X8s usually can.'],
  coax: ['Coaxial', 'Two motors on one arm, one above and one below, spinning opposite ways. The lower prop works in the upper prop\'s wake.'],
  mach: ['Tip Mach', 'Prop tip speed ÷ speed of sound. Above ~0.5–0.6 noise and losses rise.'],
  esc: ['ESC (speed controller)', 'Electronic speed controller. One per motor: it takes battery power and spins its motor at exactly the speed the flight controller asks for.'],
  bec: ['BEC', 'Battery eliminator circuit: a regulator giving a low-voltage supply from the pack.'],
  pwm: ['PWM / DShot', 'Ways the flight controller sends throttle to ESCs. DShot is digital and can return RPM data; KDE UAS ESCs use PWM.'],
  rtk: ['RTK', 'Real-time kinematic GNSS: centimetre-accurate position using correction data.'],
  rid: ['Remote ID', 'Broadcast of drone identity and location required by aviation regulators.'],
  hdt: ['HDT', 'Heat deflection temperature: where a plastic starts to soften under load.'],
  infill: ['Infill', 'Interior fill density of a 3D print. Walls (perimeters) carry most bending loads.'],
  expo: ['MOT_THST_EXPO', 'ArduPilot parameter that linearises the thrust-vs-throttle curve so the control loops behave the same at every throttle.'],
  failsafe: ['Failsafe', 'Automatic action (land / return) when the RC link, battery or GNSS fails.'],
  // everyday words a newcomer meets in the course
  fc: ['Flight controller', 'The drone\'s brain: a small computer with motion sensors. Hundreds of times a second it adjusts every motor to keep the drone level and where you want it.'],
  gnss: ['GNSS / GPS', 'Satellite positioning (GPS and similar systems). With a compass, it lets the drone know where it is, hold its position and fly home.'],
  pm: ['Power module', 'Sits between the battery and the rest of the drone. It powers the flight controller and measures voltage and current, so the drone knows how much battery is left.'],
  pdb: ['Power distribution board', 'A board that splits the battery\'s power into one feed per speed controller.'],
  rc: ['Transmitter and receiver (RC)', 'The handheld controller you fly with is the transmitter. The small radio on the drone that listens to it is the receiver.'],
  telemetry: ['Telemetry radio', 'A two-way radio link that sends live flight data (battery, position, warnings) to a laptop or tablet on the ground.'],
  thrust: ['Thrust', 'The push a spinning propeller makes. Pointing up, it is the lift that holds the drone in the air, usually measured in grams or kilograms.'],
  throttle: ['Throttle', 'How hard the motors are driven, from 0% (off) to 100% (flat out).'],
  attitude: ['Attitude', 'Which way the drone is tilted (pitch and roll) and which way it faces (yaw).'],
  brushless: ['Brushless motor', 'The electric motor drones use: efficient and long-lasting, but it needs a speed controller to drive it.'],
  lipo: ['LiPo battery', 'Lithium-polymer: the usual drone battery, light for the energy it holds. It needs careful charging and storage.'],
  payload: ['Payload', 'Whatever the drone carries for its job, such as a camera, a sensor or a parcel.'],
  endurance: ['Endurance', 'How long the drone can fly on one battery.'],
  dyno: ['Dynamometer (thrust stand)', 'A test rig that measures a motor and propeller\'s thrust, current and power at each throttle. Measured pairs are the most trustworthy.'],
  ardupilot: ['ArduPilot', 'Free, open-source autopilot software that runs on the flight controller.'],
  stabilise: ['Stabilisation loop', 'The flight controller\'s cycle of measure, compare and correct that keeps the drone steady.'],
};

// Where each term appears in lesson and guide text (the first match per lesson gets a definition).
// Longer phrases first, so "hover throttle" wins over "throttle".
export const GLOSS_MATCH = [
  ['tw', /\bthrust[- ]to[- ]weight\b|\bT\/W\b/i], ['hover', /\bhover throttle\b/i], ['auw', /\ball-up weight\b|\bAUW\b/i], ['mtow', /\bMTOW\b/],
  ['discload', /\bdisc loading\b/i], ['gpw', /\bg\/W\b/], ['dod', /\bdepth of discharge\b/i], ['crate', /\bC[- ]rating\b/i], ['motorout', /\bmotor[- ]out\b|\bmotor fail(?:s|ure)?\b/i],
  ['fc', /\bflight[- ]controllers?\b/i], ['pm', /\bpower module\b/i], ['pdb', /\bpower distribution\b|\bPDB\b/], ['gnss', /\bGNSS\b|\bGPS\b/], ['rc', /\btransmitter\b|\bRC receiver\b|\breceiver\b/i],
  ['telemetry', /\btelemetry radios?\b/i], ['esc', /\bESCs?\b/], ['bec', /\bU?BEC\b/], ['pwm', /\bPWM\b|\bDShot\b/], ['kv', /\bKv\b/], ['brushless', /\bbrushless\b/i],
  ['cell', /\bcell count\b|\b\d{1,2}S\b/], ['mah', /\bmAh\b|\bcapacity\b/i], ['lipo', /\bLiPo\b|\bLi-?ion\b/i], ['sag', /\bsag\b/i],
  ['cg', /\bcent(?:re|er) of gravity\b|\bCG\b/i], ['inertia', /\binertia\b/i], ['acai', /\bACAI\b/], ['yaw', /\byaw\b/i], ['attitude', /\battitude\b/i], ['stabilise', /\bstabili[sz]ation loops?\b/i],
  ['coax', /\bcoaxial\b/i], ['wheelbase', /\bwheelbase\b/i], ['mach', /\btip Mach\b|\bMach\b/], ['rtk', /\bRTK\b/], ['rid', /\bRemote ID\b/i], ['failsafe', /\bfailsafe\b/i],
  ['dyno', /\bdynamometer\b|\bthrust stand\b|\bdyno\b/i], ['ardupilot', /\bArduPilot\b/], ['hdt', /\bHDT\b/], ['infill', /\binfill\b/i], ['expo', /MOT_THST_EXPO/],
  ['payload', /\bpayload\b/i], ['endurance', /\bendurance\b/i], ['thrust', /\bthrust\b/i], ['throttle', /\bthrottle\b/i],
];

// ------------------------------------------------------------------ check help: why it matters / how to fix / auto-fix key / related slot
export const CHECK_HELP = {
  controller: { slot:'cube', why:'The flight controller coordinates the motors.', fix:['Select Flight controller in Avionics.'] },
  tw: { slot: 'prop', why: 'Spare thrust lets the drone climb, brake, fight gusts and keep attitude control. Low T/W means motors saturate in manoeuvres.', fix: ['Use larger props (if the frame allows) or more powerful motors.', 'Raise the voltage within component limits.', 'Cut mass: smaller battery, fewer accessories.'] },
  hover: { slot: 'prop', why: 'Control works by speeding some motors up and slowing others. If hover already needs most of the throttle, there is no room left to correct, and the drone can flip in wind.', fix: ['Increase thrust (props, motors, voltage) or reduce weight.', 'Very low hover throttle (<30%) means the propulsion is oversized for this weight.'] },
  eff: { slot: 'prop', why: 'g/W converts battery energy into flight time. A small change here is a big change in minutes.', fix: ['Use bigger, slower props with lower-Kv motors.', 'Reduce weight.'] },
  mtow: { slot: 'frame', why: 'Above the rated take-off weight, arms flex, mounts crack and vibration rises.', fix: ['Use a lighter battery or payload, or a larger frame.'] },
  pair: { slot: 'prop', why: 'Measured data is trustworthy. Untested motor and prop pairs may overheat or underperform the model\'s estimate.', fix: ['Pick a prop marked ● (tested with this motor).', 'Or test this pairing on a thrust stand.'] },
  propsize: { slot: 'prop', why: 'An oversized prop overloads the motor and it overheats.', fix: ['Choose a prop inside the motor\'s rated range.'] },
  adapter: { slot: 'adapter', autofix: 'adapter', why: 'If blade count, screw size or motor pattern do not match, the blades cannot be mounted safely.', fix: ['Use the compatible adapter (one click).', 'Check the blade-root screw size on the real blades.'] },
  volt: { slot: 'battery', autofix: 'cells', why: 'Overvoltage destroys electronics instantly. Undervoltage means a part may not run.', fix: ['Choose a cell count every component supports.'] },
  motorI: { slot: 'motor', why: 'Continuous over-current overheats windings and can demagnetise the motor.', fix: ['Use a smaller prop or lower voltage, or cap full throttle with MOT_SPIN_MAX (in the exported params).'] },
  escI: { slot: 'esc', autofix: 'esc', why: 'The ESC carries the full motor current. Running it at its limit causes thermal shutdown mid-air.', fix: ['Use an ESC rated ≥ 1.2× the motor current (one click).'] },
  pdb: { slot: 'pdb', why: 'Overloaded power paths heat up and can fail completely, cutting every motor at once.', fix: ['Use a dedicated high-current PDB for the ESCs and keep the module for sensing only.'] },
  'w-outputs': { slot: 'esc', why: 'Each motor needs its own flight-controller output, in ArduPilot\'s motor order.', fix: ['Use MAIN 1–8 in motor-number order (File → Wiring sheet).'] },
  'w-dclead': { slot: 'esc', why: 'Long battery-side leads add inductance; voltage spikes stress the ESC capacitors and can kill the ESC.', fix: ['Mount ESCs closer to the hub.', 'Add a low-ESR capacitor at each ESC\'s power input.'] },
  'w-battconn': { slot: 'battery', why: 'Connectors and wire below the current rating heat up, lose voltage and can melt.', fix: ['Use the suggested connector and gauge, or a parallel pair.'] },
  'w-escgauge': { slot: 'esc', why: 'Thin wire wastes power as heat and sags the voltage under load.', fix: ['Keep the ESC\'s supplied leads; never extend with thinner wire.'] },
  'w-escbec': { slot: 'esc', why: 'Opto-isolated ESCs separate the high-power side from the flight controller; nothing on the signal lead powers the autopilot.', fix: ['Power the Cube from the Kore or POWER1, not from ESC leads.'] },
  'w-rcin': { slot: 'rx', why: 'If the receiver is on the wrong pad there is no RC control and no failsafe.', fix: ['Confirm the SBUS input pad with a meter or CubePilot support.', 'Alternative: F.Port on TELEM2 (SERIAL2_PROTOCOL 23).'] },
  'w-polarity': { slot: 'pdb', why: 'A reversed battery on a board without protection destroys it instantly.', fix: ['Check polarity with a meter; power up the first time through a smoke stopper.'] },
  'w-nav': { slot: 'esc', why: 'Row 3 of each Kore corner header carries 12 V: an ESC signal lead there can damage the ESC.', fix: ['Use only the top two rows for ESC leads.'] },
  'w-ubec': { slot: 'ubec', why: 'Below its input range the UBEC drops out and the payload loses power.', fix: ['Use 4S or more, or a different BEC.'] },
  'w-spin': { slot: 'motor', why: 'ArduPilot mixes yaw from each motor\'s expected spin. A reversed motor fights the yaw controller.', fix: ['Use the standard pattern for stock firmware, or set up and bench-test a custom (scripted) motor matrix.'] },
  'w-can': { slot: 'here4', why: 'DroneCAN devices need the CAN port enabled and set to DroneCAN.', fix: ['Load the exported parameters and reboot.'] },
  xt60: { slot: 'pdb', why: 'A connector below its current rating overheats and can melt.', fix: ['Fit XT90 or AS150 connectors.'] },
  crate: { slot: 'battery', why: 'Drawing near the C-rating sags the voltage and ages the pack quickly.', fix: ['Use a higher C rating or a second pack in parallel.'] },
  dod: { slot: 'battery', autofix: 'dod', why: 'Deep discharge damages LiPos and leaves no reserve for a go-around.', fix: ['Plan for 80% usable capacity.'] },
  sag: { slot: 'battery', why: 'If voltage hits the cut-off before capacity runs out, the flight ends early and suddenly.', fix: ['Use lower-resistance packs (higher C) or lower current.'] },
  escproto: { slot: 'esc', why: 'No RPM telemetry means vibration filtering must follow throttle rather than measured RPM.', fix: ['Use the exported harmonic-notch parameters.'] },
  clear: { slot: 'prop', why: 'Neighbouring props that are too close interfere aerodynamically and can strike each other when arms flex.', fix: ['Use smaller props or a larger frame.'] },
  hubclear: { slot: 'prop', why: 'The prop disc overlaps the centre plate or avionics.', fix: ['Use smaller props or a larger frame.'] },
  mach: { slot: 'prop', why: 'Near-sonic tips are loud and inefficient.', fix: ['Lower the RPM: lower Kv or voltage, or a bigger prop at lower RPM.'] },
  cg: { slot: 'payload', autofix: 'centre', why: 'An off-centre CG makes some motors work harder, wasting energy and control margin.', fix: ['Centre the payload or battery (one click).'] },
  acai: { slot: 'frame', why: 'If the drone cannot generate a needed force or torque at hover, it cannot be stabilised.', fix: ['Move the CG back to the centre and increase thrust margin.'] },
  motorout: { slot: 'layout', autofix: 'ppnnpn', why: 'A single motor failure is the most common propulsion fault. Redundancy decides whether you land or crash.', fix: ['Hexa: switch to the PPNNPN spin pattern (one click).', 'Or use an octo / X8 for full redundancy.'] },
  rid: { slot: 'cubeid', autofix: 'rid', why: 'This check looks for a single Remote ID device.', fix: ['Choose one device in Avionics. Verify the requirements for your flight.'] },
  coaxmount: { slot: 'frame', why: 'Coaxial motors need a stiff mount for both motors on one arm.', fix: ['Print the arm-tube clamp template or source a 30 mm coaxial mount.'] },
  data: { slot: null, why: 'Results are only as good as the inputs. Estimated values can hide real problems.', fix: ['Weigh and measure the flagged parts and enter real values.'] },
};
export const PRINTED_HELP = { slot: 'printed', why: 'Printed parts are anisotropic, soften with heat and can resonate with the rotors.', fix: ['Change material, walls or infill, or print orientation, in the Printed parts tab.'] };

// ------------------------------------------------------------------ course
// Each lesson: slots to highlight, the build tab to open, body HTML, takeaways, optional compare slot,
// chart id and quiz. Lessons are worked against the user's live build.
export const LESSONS = [
  {
    id: 'anatomy', title: 'Anatomy of a multirotor', icon: '◈', slots: ['frame', 'motor', 'prop', 'esc', 'battery', 'cube', 'here4', 'rx', 'pdb'], callouts: 'all', chart: 'anatomy',
    body: `<p>A multirotor has two networks running through it.</p>
<p><b class="pw">Power</b> flows from the <b>battery</b> through the <b>power module</b> to one <b>ESC</b> per motor, which drives the <b>motor</b> and <b>propeller</b>.</p>
<p><b class="sg">Signals</b> flow from your <b>transmitter</b> and the <b>GNSS/compass</b> into the <b>flight controller</b>. It decides hundreds of times a second how fast each motor should spin and tells the ESCs.</p>
<p>The drone has no hinges or control surfaces. It steers only by changing motor speeds: speed up one side to tilt, and speed up the clockwise motors to yaw. That is why the propulsion system is sized for <i>control headroom</i>, not only for lift.</p>
<p>Tap a label on the drone to learn what that part does. Follow the two paths in the diagram below.</p>`,
    takeaways: ['Power path: battery → power module → ESC → motor → prop.', 'Signal path: RC / GNSS → flight controller → ESCs.', 'All steering is done by varying motor speed.'],
    quiz: [{ q: 'How does a quadcopter turn (yaw) left?', o: ['It tilts a tail rotor', 'It speeds up the motors spinning one way and slows the others', 'It moves a rudder'], a: 1, why: 'Yaw comes from the net reaction torque of the props. Speeding up the CW pair turns the frame CCW.' }],
  },
  {
    id: 'mission', title: 'Start from the mission', icon: '◎', slots: ['payload'], chart: 'mass', mission: true,
    body: `<p>Every design starts with <b>what the drone has to do</b>: how much it carries, for how long, how far, and in what wind.</p>
<p>Open the <b>design assistant</b> below. It searches the parts catalog (every frame, every KDE motor/prop/voltage combination tested on a dynamometer, and a range of battery sizes). It keeps the builds that pass every check and ranks them against your target.</p>
<p>It is fine to start from a suggestion. The lessons that follow explain <i>why</i> each part was chosen and what changing it would do.</p>`,
    takeaways: ['Payload and endurance drive everything else.', 'The heaviest part, the battery, is chosen last, once efficiency is known.'],
    quiz: [{ q: 'You double the payload. What happens to the motors?', o: ['Nothing, they are already strong enough', 'They must make more thrust, so they run at higher throttle and draw more current', 'They spin slower'], a: 1, why: 'More weight means more hover thrust. Throttle, current and power all rise, flight time drops, and control headroom shrinks.' }],
  },
  {
    id: 'frame', title: 'Frame & layout', icon: '✚', slots: ['frame', 'gear'], tab: 'airframe', compare: 'frame', chart: 'motorout',
    body: `<p>The frame decides <b>how big your props can be</b> and <b>how many rotors</b> you have.</p>
<p>A prop must fit between its neighbours. Its maximum diameter is about <code>sin(180°/arms) × wheelbase</code>, so a 960 mm quad fits up to ~26" props but a 960 mm hexa only ~19".</p>
<p>More arms add redundancy. The chart below shows what happens to control when each motor fails in <i>your</i> current build.</p>
<p>Use the comparison table to see the same propulsion moved onto each frame in the catalog. Notice which ones fail the tip-clearance check.</p>`,
    takeaways: ['Bigger wheelbase → bigger props → more efficiency.', 'Quads are efficient but have no motor-out tolerance.', 'X8 coaxial = octo redundancy in a quad footprint, at ~15–25% efficiency cost.'],
    quiz: [{ q: 'Why might you pick a coaxial X8 over a flat octo?', o: ['It is more efficient', 'It is compact while keeping motor redundancy', 'It needs fewer ESCs'], a: 1, why: 'An X8 has 8 motors in a 4-arm footprint. It is less efficient because the lower props sit in the upper props\' wake.' }],
  },
  {
    id: 'props', title: 'Propellers & efficiency', icon: '✢', slots: ['prop', 'adapter'], tab: 'propulsion', compare: 'prop', chart: 'momentum',
    body: `<p>Propellers turn power into thrust. Physics favours <b>big, slow props</b>: the ideal hover power is <code>P = T<sup>1.5</sup> / √(2ρA)</code>, so doubling the disc area A cuts power by ~30% for the same thrust.</p>
<p>The chart shows this for your current weight and rotor count: estimated hover power vs prop diameter, with your prop marked. In practice the frame (clearance), the motor (rated prop range, torque) and responsiveness limit how big you can go.</p>
<p>The comparison table swaps every prop onto your current motor. ● marks pairings KDE has measured.</p>`,
    takeaways: ['Diameter is the strongest efficiency lever.', 'Use tested motor and prop pairs where possible.', 'The adapter must match blade count and screw size.'],
    quiz: [{ q: 'Same drone, prop diameter goes from 18.5" to 21.5". Hover power will…', o: ['rise', 'fall', 'stay the same'], a: 1, why: 'Disc area rises ~35%, so momentum theory predicts ~14% less ideal hover power, if the motor suits the bigger prop.' }],
  },
  {
    id: 'motors', title: 'Motors & Kv', icon: '⚙', slots: ['motor'], tab: 'propulsion', compare: 'motor', chart: 'thrust',
    body: `<p>The motor must spin the prop fast enough to lift the drone with margin, while staying within its current rating.</p>
<p><b>Kv</b> is RPM per volt: a 330 Kv motor on 6S (22.2 V) spins ~7300 RPM unloaded and ~5900 under load. Big props need <b>low Kv</b>, which gives more torque per amp.</p>
<p>The chart shows thrust and current vs throttle for your combination, with the motor and ESC current limits drawn in. Hover should sit at 40–60% throttle.</p>
<p>The comparison table swaps motors while keeping your prop. Watch how full-throttle current and hover throttle change.</p>`,
    takeaways: ['Match Kv to prop size and voltage.', 'Check current at full charge, not at nominal voltage.', 'Hover at 40–60% throttle.'],
    quiz: [{ q: 'A motor overheats at full throttle. Which change helps?', o: ['Higher voltage battery', 'Smaller prop or lower voltage', 'Higher Kv motor'], a: 1, why: 'Current rises steeply with prop load and RPM. A smaller prop or lower voltage reduces it. Higher voltage or Kv makes it worse.' }],
  },
  {
    id: 'battery', title: 'Battery: voltage, capacity, endurance', icon: '▮', slots: ['battery'], tab: 'power', compare: 'cells', chart: 'capacity',
    body: `<p>Capacity buys flight time, but <b>every gram of battery must be lifted</b>.</p>
<p>The chart sweeps capacity on your exact drone: flight time rises quickly at first, then flattens as hover power climbs. Hover throttle (right axis) keeps rising. Past ~65% you lose control headroom. The sweet spot is usually where the curve starts to bend.</p>
<p><b>Cell count</b> sets the voltage. For the same power, higher voltage means lower current, so less heat in wires, ESCs and connectors. The table compares cell counts for your build. Some will fail because a component cannot take the voltage.</p>
<p><b>C rating</b> limits current: keep the max draw ≤ 60% of C × Ah.</p>`,
    takeaways: ['Flight time has diminishing returns in capacity.', 'Higher voltage means lower current and less loss, within component limits.', 'Land at ~80% depth of discharge.'],
    quiz: [{ q: 'Why does doubling battery capacity not double flight time?', o: ['Batteries lose capacity when paralleled', 'The extra mass raises hover power', 'The ESCs limit it'], a: 1, why: 'Heavier drone → more thrust needed → more power, so each extra Wh buys fewer minutes.' }],
  },
  {
    id: 'power', title: 'ESCs & power distribution', icon: '⚡', slots: ['esc', 'pdb'], tab: 'propulsion', compare: 'esc', chart: 'thrust',
    body: `<p>Each <b>ESC</b> carries one motor's full current. Rule of thumb: continuous rating ≥ <b>1.2×</b> the motor's full-throttle current at full charge, with airflow over the ESC.</p>
<p>The <b>power module</b> measures voltage and current so the flight controller knows how much energy remains. Battery failsafes depend on it. On a heavy drone the full current can be 300–400 A. That is more than an integrated carrier can carry, so a separate high-current distribution board feeds the ESCs.</p>
<p>The table compares the catalog's ESCs on your build.</p>`,
    takeaways: ['ESC ≥ 1.2× motor current.', 'The power path must carry the sum of all motors.', 'Calibrate current sensing for reliable battery failsafes.'],
    quiz: [{ q: 'Max motor current is 50 A at full charge. Smallest suitable ESC?', o: ['35 A', '55 A', '75 A'], a: 2, why: '1.2 × 50 = 60 A, so the 75 A ESC. A 55 A ESC would run at 91% of rating.' }],
  },
  {
    id: 'avionics', title: 'Flight controller, sensors & links', icon: '◎', slots: ['cube', 'here4', 'gpsmast', 'rx', 'sik', 'cubeid', 'ubec'], tab: 'avionics', callouts: 'slots', chart: 'mass',
    body: `<p>The <b>flight controller</b> (Cube Orange+) runs the stabilisation loops. On its own it can only hold attitude.</p>
<ul><li><b>GNSS + compass</b> (Here4) adds position hold, return-to-launch and missions. Mount it on a <b>mast</b>, because motor currents disturb the compass.</li>
<li>The <b>RC receiver</b> gives the pilot a direct override and a link-loss failsafe.</li>
<li>The <b>telemetry radio</b> gives the ground station live data and lets you tune in the field.</li>
<li><b>Remote ID</b> is a legal requirement. One compliant module (CubeID) is enough.</li>
<li>A <b>BEC</b> powers payload electronics, since KDE ESCs have none.</li></ul>
<p>Toggle items in the Avionics tab and watch mass and flight time change. Avionics are light, but they all add up.</p>`,
    takeaways: ['Essential: flight controller, RC link, Remote ID, power sensing.', 'Recommended: GNSS on a mast, telemetry.', 'Avionics placement affects the CG and compass health.'],
    quiz: [{ q: 'Why is the GNSS/compass on a mast?', o: ['Better satellite view only', 'To keep the compass away from magnetic fields from high-current wires', 'To balance the CG'], a: 1, why: 'Hundreds of amps make strong magnetic fields. Distance is the cheapest fix.' }],
  },
  {
    id: 'wiring', title: 'Wiring it all together', icon: '⌁', slots: ['cube', 'pdb', 'esc', 'here4', 'rx', 'sik', 'cubeid', 'battery'], tab: 'power', chart: 'wiring',
    body: `<p>Every part now needs a connection, and there are three kinds of wire:</p>
<ul><li><b>Power</b> (thick, orange): battery → power distribution (Kore pads or PM07) → one lead per ESC → three phase wires per motor. It carries tens to hundreds of amps, so keep it <b>short and thick</b>. KDE limits the battery-side ESC lead to 305 mm.</li>
<li><b>Signal</b> (blue): one PWM lead from each ESC to a flight-controller output, and the receiver's <b>SBUS</b> lead to RC input. MAIN&nbsp;<i>n</i> always drives motor&nbsp;<i>n</i> in ArduPilot's numbering, so plug-in order matters more than which arm is nearest.</li>
<li><b>Data buses</b>: <b>CAN</b> (purple) is a shared, error-checked bus. The Here4 and CubeID each take one CAN port. <b>Serial</b> (green) is point-to-point: the telemetry radio gets TELEM1.</li></ul>
<p>Open <b>File → Wiring sheet</b> (or the diagram below) for port-by-port connections, connectors, wire gauges, motor order and the matching ArduPilot parameters. Hover a row to find the part on the drone. Rows marked <b>L</b> are not in the manufacturer's manual: verify them on the real board.</p>`,
    takeaways: ['Power: shortest, thickest path; size connectors and wire to the current.', 'MAIN n → motor n; set spin direction on the bench with props off.', 'CAN for GPS and Remote ID, serial for telemetry, SBUS for RC.', 'Load the parameters, reboot, then calibrate the battery monitor with a meter.'],
    quiz: [
      { q: 'Your X8 motor 3 is on the rear-left upper arm. Which output does its ESC plug into?', o: ['Whichever MAIN output is closest', 'MAIN 3', 'Any output: ArduPilot detects it'], a: 1, why: 'ArduPilot maps MAIN n to motor n of the frame definition. The wrong order makes the drone flip on take-off.' },
      { q: 'A motor spins the wrong way. The fix is to…', o: ['Swap any two of its three phase wires', 'Swap its signal lead with another ESC', 'Reverse the battery polarity'], a: 0, why: 'Swapping two phases reverses the rotating field. Swapping signal leads changes which motor gets which command, which is a different and dangerous mistake.' },
      { q: 'Why do the Here4 and CubeID go on CAN instead of serial ports?', o: ['CAN is faster for video', 'CAN is a shared, error-checked bus that carries power and several devices on four wires', 'Serial ports cannot carry GPS'], a: 1, why: 'DroneCAN devices share a robust bus and are configured by parameters, which frees serial ports for radios.' },
    ],
  },
  {
    id: 'balance', title: 'Mass, balance & CG', icon: '⚖', slots: ['payload', 'battery'], tab: 'avionics', chart: 'mass',
    body: `<p>The <b>centre of gravity</b> should sit at the centre of thrust. If it does not, the motors on the heavy side must work harder to hold level, and those motors hit their limit first.</p>
<p>Try it: in the Avionics tab, slide the payload's X or Z offset and watch the CG marker in the 3D view, the per-motor thrust arrows (red = high throttle) and the <i>hover throttle</i> metric (the busiest motor) all change.</p>
<p>Mass placed far from the centre also raises the <b>moment of inertia</b>, so the drone rotates more slowly.</p>`,
    takeaways: ['Keep the CG over the thrust centre.', 'The worst-loaded motor sets your real headroom.', 'Heavy parts belong near the centre.'],
    quiz: [{ q: 'The payload sits 10 cm forward. Which motors work hardest?', o: ['Front motors', 'Rear motors', 'All equally'], a: 0, why: 'The front motors must make more thrust to balance the nose-heavy moment.' }],
  },
  {
    id: 'redundancy', title: 'Redundancy & motor failure', icon: '⛨', slots: ['motor', 'prop'], tab: 'airframe', chart: 'motorout',
    body: `<p>What happens if one motor fails? The <b>ACAI</b> (Du et al.) checks whether the remaining motors can still make every force and torque needed to hover.</p>
<ul><li><b>Quad</b>: no. A motor loss is a crash (or at best a spinning descent with special firmware).</li>
<li><b>Standard hexa (PNPNPN)</b>: keeps roll, pitch and thrust but <i>loses yaw</i>, so it spins while landing.</li>
<li><b>Hexa with the PPNNPN pattern</b>: keeps full control for 4 of 6 failures. Stock ArduPilot Hexa X assumes the standard pattern, so PPNNPN needs a custom (scripted) motor matrix and bench testing.</li>
<li><b>Octo / X8</b>: full control for every single failure.</li></ul>
<p>Then try it in <b>Fly</b> mode: hover, press <kbd>F</kbd> to fail a random motor and watch the mixer reconfigure.</p>`,
    takeaways: ['Redundancy is a layout decision, not a component decision.', 'Spin pattern matters on hexacopters.', 'Validate in the simulator before trusting it.'],
    quiz: [{ q: 'A standard hexa loses a motor. Most likely outcome?', o: ['Crash', 'Lands while spinning in yaw', 'Flies normally'], a: 1, why: 'Du et al. show a PNPNPN hexa can hold attitude and altitude but not heading after any single failure.' }],
  },
  {
    id: 'printed', title: 'Custom 3D-printed parts', icon: '⬡', slots: ['printed', 'gpsmast'], tab: 'printed', chart: 'mass',
    body: `<p>Printing lets you adapt a frame to your mission: GNSS masts, payload plates, battery trays, arm clamps, landing feet, guards.</p>
<p>Three things decide whether a printed part survives:</p>
<ul><li><b>Material and heat</b>: PLA softens at ~60 °C, which a black part in the sun can reach. Use PETG or better outdoors.</li>
<li><b>Orientation</b>: layers bond more weakly than the filament itself. Bending loads should run along the layers.</li>
<li><b>Vibration</b>: a mast or arm resonating near the rotor speed shakes sensors. The checks compare each part's natural frequency to the rotor and blade-pass frequencies.</li></ul>
<p>Add a GNSS mast in the Printed parts tab, try PLA vs PETG vs PA-CF, and change its height and tube diameter. Watch the checks respond.</p>`,
    takeaways: ['Walls carry most of the load; infill matters less.', 'Material heat limits matter outdoors.', 'Keep natural frequencies away from rotor speed.'],
    quiz: [{ q: 'Your GNSS mast wobbles at 60 Hz and the rotors hover at 3600 RPM. Problem?', o: ['No', 'Yes, it matches the rotor frequency (60 Hz)', 'Only in wind'], a: 1, why: '3600 RPM = 60 Hz, so the mast is excited at resonance. Stiffen it (shorter, wider tube, stiffer material).' }],
  },
  {
    id: 'verify', title: 'Verify, export & first flight', icon: '✓', slots: [], chart: 'validate', final: true,
    body: `<p>Before the first flight:</p>
<ol><li><b>Clear every red check</b> on the right. Each one explains why it matters and how to fix it.</li>
<li><b>Fly it in the simulator</b> (Fly tab): hover in AltHold, try Loiter in wind, and inject a motor failure.</li>
<li><b>Export</b> the parts list and the <b>ArduPilot parameter file</b> (File menu). Thrust curve, hover throttle, current limits and vibration notch are computed from your build.</li>
<li>On the bench: weigh every part and replace the estimated values. Measure thrust if you used an untested motor/prop pairing.</li>
<li>First flight: props-off motor-direction test, then a low hover in Stabilize/AltHold in an open area with failsafes tested.</li></ol>
<p>The <b>Build</b> tab turns your design into a step-by-step guide: parts and tools, assembly, wiring, software setup, bench tests and the first flight, with links to the official instructions.</p>`,
    takeaways: ['Simulate, then verify on the bench, then fly.', 'Replace estimates with measurements.', 'Test failsafes before you need them.'],
    quiz: [],
  },
];
