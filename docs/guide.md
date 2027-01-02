# Drone Builder reference

[Open the app](https://kaiesalmahmud.github.io/drone-builder/) · [Back to the overview](../README.md) · [Run locally](#run-locally) · [Tests](#tests)

New to drones? Take [the course](https://kaiesalmahmud.github.io/drone-builder/). This page covers the tools behind **Design**, **Analyze**, **Build** and **Fly**. They share one drone with the course.

## Try the workshop

Choose **Practice bench** in the toolbar. It uses your own design.

**Motion** opens animated samples. Follow the numbered paths for power and control signals. In Airflow, blue dots show moving air and green arrows show lift. Try a turn, pause, step or drag the timeline. Use **Outline** for an engineering drawing and **Top**, **Side** or **3/4** to change the camera. These are teaching illustrations. Use **Fly** to practice flying your design.

1. **Discover** spreads the drone apart. Tap a part or use the named buttons to discover its job and connections. Choose **Find the part** to practice identifying five components.
2. **Build** starts with an empty virtual workbench. Drag the highlighted part to the glowing target, or activate either button. After fitting the first motor you can fit the rest together. Undo and repeat freely.
3. **Wire** follows the current wiring plan. Each lead and socket has a plain-language explanation. Tap a socket or drag the lead onto it, then choose **Test connection**. Guided practice checks a match immediately. The lines represent functional connections. Consult your board documentation for actual routes and pinouts. **Diagnose a fault** uses simulated symptoms, including a sample voltage mismatch and swapped motor commands. Repeated motor connections appear once.
4. **Setup** walks through Mission Planner and your radio. Explore the proposed parameters for this design, step through six accelerometer poses and try transmitter Modes 1 and 2. Choose **Device checks** for simulated sensor and power readings. Open **Real hardware instructions** for the full procedure at each step. Choose **Virtual radio** to open a simulated Mission Planner screen. Drag both sticks to the limits, slide the CH5 switch and flip AUX. The red markers record the range for each channel. Lower the throttle, confirm the centers and assign the three example flight modes. Move the switch again to verify each one. Keyboard users can focus each stick and use the arrow keys and Home. Open the matching Build guide step for the real checklist and official references. The app cannot connect to hardware, write settings or calibrate a real aircraft.
5. **Experiment** asks for a prediction before showing the original and changed estimates. Try an added camera or a larger battery. Keep a change to update your design or discard it. The wind experiment opens the flight simulator.
6. **My parts** records owned quantities and calculates shortages for one or two identical drones. Expand **Other catalog items** to enter parts outside this build. Search considers the current build, examples and a limited set of catalog combinations. The search prioritizes fewer unpriced items and lower estimated purchases. It cannot guarantee a global minimum. Inventory is shared across designs and is never automatically consumed.
7. **Challenges** offers four fault scenarios, workshop badges and links to flight training. Practice uses an example quad without replacing your design.

Practice progress and real build checklists are stored separately on this device. Changing hardware opens a separate checklist. Returning to the previous configuration restores its progress. Old global hardware ticks are not carried over because they cannot be matched to a particular build. Previous inventory checkmarks count as one item each until you enter quantities.

Simulation results and practice completion do not certify a real aircraft. Review the design checks and the manufacturer's instructions for your exact hardware. The real Build guide stays in preview while a design has failed checks.

## What it does

**Simple view** uses everyday names for key numbers, shows blocking issues first and explains each part before listing specifications. Tap or hover over technical terms for definitions. **Advanced controls** opens the full designer. Simple view disables conflicting picker options. Switch to Advanced controls to inspect a conflicting combination. In either view, tap a part and choose **Edit in Design** to reach its settings.

**Navigation.** Every page has the same menu: Learn, Design, Analyze, Build and Fly. The addresses are `workbench.html#design/<tab>`, `#analyze/<chart>`, `#guide/<step>`, `#fly`, `#topics/<topic>`, `#practice/<activity>` and `#wiring`. `js/links.js` holds the links between lessons and tools.

**Build guide.** **Build** turns your design into a step-by-step guide, from parts on the table to the first flight: a parts and tools checklist that becomes a shopping list, then the frame, motors, power wiring, flight controller and radios, ArduPilot setup, props-off bench tests and the first hover. The parts in each step light up in 3D. Steps follow the design (motor outputs, spin directions and the Mission Planner motor-test order come from ArduPilot's layouts), design cautions that need a hardware change become build steps, and each step links the official page it is based on. It also downloads as a printable build book. See `js/assemble.js` (the guide data) and `js/ui/assemble.js` (the panel).

**Learning tools**
* **In-depth topics** (More menu) are 13 longer explanations on your own design. Tap the choices below each illustration, try the quick check, then select **Next**. Use the menu to revisit a topic. Open **How it works** for the detailed explanation and charts.
* The **design assistant** suggests complete builds from the parts catalog for a payload and flight-time target.
* Every builder section has a **Why?** guide.
* Every check explains why it matters and how to fix it, often with one click.

**Wiring sheet** (More → Wiring sheet, the Wiring chart tab, or the buttons in the Power and Avionics tabs):
* A port-by-port diagram and connection table for the selected parts: battery → PM02, PM07 or Kore → ESCs → motors, MAIN 1–n motor order, Here4 and CubeID on CAN, SiK on TELEM1, SBUS receiver, UBEC.
* Connectors and wire gauges sized to the build's currents, plus wiring checks (ESC lead length, polarity, nav-light row, non-standard spin pattern).
* The matching ArduPilot parameters, which are also added to the `.param` export.
* Every row carries a confidence label and a source: Kore manual, ArduPilot docs and source (`hwdef` serial order, `AP_MotorsMatrix` motor order), KDE, Holybro and PX4 pages. The [Kore manual](https://docs.cubepilot.org/carrier-boards/kore-carrier-board) identifies PPM as RC input and SBUS as output. Kore's battery sensor settings come from the [SpektreWorks v1.3.1 manual](https://docs.spektreworks.com/carrier_board_v1_3_1/). The [Here4 manual](https://docs.cubepilot.org/here-4/here-4-manual) confirms there is no built-in safety switch.

### Working with the designer

* The right panel shows the verdict and 4 key numbers (5 for multi-rotor redundancy builds). "More numbers" reveals the rest.
* Click any number to open the chart behind it.
* Checks show only problems, with passing checks collapsed into a count.
* The chart drawer is closed in Design and Build (open in Analyze and the in-depth topics) and remembers your choice per mode.
* The 3D toolbar has Labels, Centre of gravity and Reset view; the other options are under More views.
* The More menu holds sharing, saving, the wiring sheet, the report and exports.
* **Share links:** More → Copy share link puts the design (excluding imported meshes) in the URL after `#b=`, which is never sent to a server. Opening a link is undoable, and links are validated before use: only known fields and part IDs are accepted, and numbers are clamped.
* The app runs from a subpath (e.g. `yoursite.com/drone-builder/`). All URLs are relative and storage keys are prefixed `ldb.`.

### Choosing parts and comparing results

* **Design assistant** is in the toolbar, and in the Frame tab on small screens. Set your purpose, size, payload and goals, then pick a suggested build. Choose a result to practice assembly, open the simulator, read the build guide or edit parts.
* **What it's for** (general, camera, mapping, heavy lift, sport) sets the pass/caution targets for hover throttle and thrust-to-weight. See `js/data/purposes.js`.
* **"How?" panel:** click any number for a plain explanation, the calculation with your live values, what changes it, and buttons for the chart, the control ("Change it") and the lesson.
* **Compatible-parts filter:** part pickers hide props, ESCs and adapters that would break the build, and flag frames and motors with the reason. "Show" reveals everything. See `js/compat.js`.
* **Fly:** live telemetry plots altitude, speed, tilt, power or voltage over the last 30 seconds. Assist levels Beginner (Loiter), Intermediate (AltHold) and Manual (Stabilize), with Beginner as the default. Gamepad buttons: A arm, B reset, X fail a motor, Y camera, Start pause. Advanced options are folded under "More".
* **Responsive layout:** below 1280 px the results become a slide-in panel (the "Results" button shows a status dot). At 919 px or less, parts, results and charts open in a separate panel.

### Learning through flight

* **Missions** (More menu): six briefs, from "First trainer" to "Fail-safe delivery". A live bar tracks the brief. On submit, each axis (cost, weight, flight time, power margin) is shown as one dot per reference design from the parts catalog, with your marker and previous best. You can load the cheapest, lightest, longest-flying or most powerful reference design to study it. References come from `node tools/mission_refs.mjs` (about 2 min) → `js/data/mission_refs.json`.
* **Sample challenges** let you try propellers, motors, battery capacity, motor controllers, balance and motor failures. Change one control and watch the result. Each sample runs separately from your saved design. Comparison tables marked **on my design** do change your drone.
* **Predict, then fly:** before flying a changed design, guess whether it hovers and how long it flies, then see the simulation beside your guess. Guesses are kept locally to show whether your intuition is improving. It can be turned off from the card.
* **Crash report and replay:** after a crash, a card explains the likely cause from the flight record, the sim events and the design checks (for example, a motor failure on a layout that can't survive one, battery cut-off, thrust limit, hard landing or tip-over). It offers a slow-motion replay of the last 5 s, flying again, or going back to the build.
* **Milestones:** one-time notes for a first hover, a survived motor failure, fixing a build until it passes every check, a completed mission, an accurate guess and finishing the course. Each links to its lesson and is listed in the course panel.
* **Command palette** (Ctrl+K / ⌘K): actions, settings tabs, example drones, lessons, missions, "explain this number" and every part.
* **Touch sticks** in Fly mode on phones and tablets, with Arm, Reset and Camera buttons. The left stick springs to "hold height" in assisted modes and stays put as the throttle in Manual.
* New autofix "Choose a high-enough C rating". Tests: `tests/checks.test.js` now asserts preset verdicts, controllability, purpose grading and each failure mode; `tests/fun.test.js` keeps missions and puzzles solvable.

### Practice and sharing

* **Flight drills** (Fly mode, left panel, or Ctrl+K): hover box, four-gate circuit, figure eight and precision landing, in the order instructors teach them. Gates scale with the drone. The result shows your time and the battery charge the run cost (and how many runs a pack gives), so lighter or more efficient designs show up directly. Records stay in the browser.
* **Visual and audio feedback**
  * Results panel: metric changes count up, the needle slides, and a faint tick marks the value before your last edit.
  * Fly mode: prop wash particles leave each rotor at its induced velocity √(T/2ρA) and turn to dust at the ground, so ground effect is visible.
  * Motor sound (muted by default; M or the 🔇 button): one voice per motor at the blade-pass frequency. A failed motor goes quiet.
  * Overloaded motors and ESCs glow, from the full-throttle checks in Build and from a slow thermal estimate in Fly. Hovering a glowing part says why.
  * All of it is off under reduced motion.
* **Sharing:** opening a share link or a gallery design no longer replaces your work. Your own build is stashed, and a banner offers "Back to my build" (it survives reloads). More → Share image makes a 1200×630 PNG card (render, verdict, four numbers); on phones it opens the share sheet.
* **Gallery** (More menu, Ctrl+K): the example drones, the longest-flying reference design for each brief, and moderated community designs from `community/gallery.json`. The community section is empty until real submissions arrive.
* **Monthly challenge** at the top of Missions, from `community/challenges.json`. It uses the mission format plus optional altitude and temperature. The file is validated on load. `node tools/mission_refs.mjs <id>` recomputes one brief's reference designs and warns if a brief cannot be met with the catalog's parts.
* **About, privacy and credits** (More menu): where numbers come from, the safety notes, a privacy statement (no cookies, analytics or third-party requests; everything stays in local storage), a "Clear my data" button, trademark and three.js credits.
* **Rendering and exports**
  * The 3D view stops drawing when nothing moves and after 30 s without input, which saves battery.
  * When the browser drops the WebGL context, a message shows and the view recovers.
  * Exported `.param`, report, STL and 3MF files carry props-off and untested-print notes.
  * `<link rel=modulepreload>` for the start-up modules, and WebApplication JSON-LD.

## Design and simulation tools

| Mode | Features |
|---|---|
| **Design** | Pick frame, layout (quad/hex/octo/X8 coax, custom geometry), motor, prop, adapter, ESC, battery, PDB/power module, avionics, payload and its offset. Live 3D model with exploded view, CG marker, per-rotor hover thrust arrows, and hover tooltips with mass, confidence and source. |
| **Printed parts** | Parametric generators: GPS mast, arm-tube clamp, payload plate, battery tray, landing feet, prop guards and sensor box. You can also import your own STL. Material (PLA/PETG/ASA/PA-CF/PA12/TPU…), infill, perimeters and print orientation set the mass (shell + infill model) and the strength checks (HDT, cantilever bending and natural frequency vs rotor and blade-pass frequency, clamp preload and slip, plate bending, foot compression). Exports 3MF and STL. |
| **Checks** | About 30 rules: KDE ratings at full charge, ESC voltage and current, Kore/PM07 limits, adapter screw size and blade fit, unsupported motor+prop pairings, prop tip clearance, tip Mach, MTOW, T/W and hover throttle, CG offset, motor-out controllability (Du et al. ACAI), Remote ID and other avionics. Each rule links its source. |
| **Charts** | Thrust and current vs throttle, with KDE dyno points overlaid. Efficiency. Thevenin 1-RC battery discharge. Mass breakdown and inertia. Motor-out authority. Physics model vs KDE validation. |
| **Fly** | 1 kHz rigid-body sim using the same propulsion and battery models. ArduPilot-style Stabilize, AltHold and Loiter cascade. Motor lag from rotor inertia. Ground effect, wind and gusts. Motor-failure injection with mixer reconfiguration. HUD and attitude indicator. Keyboard, gamepad or Taranis X9D+ over USB (axis mapping UI). Telemetry CSV. |
| **Analyze** | Sweeps every KDE-tested motor/prop/voltage against a range of battery sizes on the current airframe and ranks by endurance, T/W, g/W or payload. Pin builds to compare them side by side. |
| **Export** | BOM CSV, ArduPilot `.param` suggestions (FRAME_CLASS/TYPE, MOT_THST_EXPO fitted to the KDE curve, MOT_THST_HOVER, SPIN_MAX current cap, battery limits, harmonic notch at hover RPM), HTML design report, build JSON (with STL meshes embedded), PNG. |

## Models and where the numbers come from

See [`docs/research/custom-drone-builder-simulator.md`](research/custom-drone-builder-simulator.md) for the research behind every number.

* **Propulsion:**
  * With a KDE dyno sweep for the motor+prop, results come from the table. Interpolation is in RPM space, so other voltages and air densities scale physically, and the table is reproduced exactly at its test voltage.
  * Otherwise the tool uses the calibrated physics model: C_T/C_Q (published, fitted or empirical) plus a motor model fitted from that motor's other sweeps. These pairings are flagged **L** confidence.
  * Validation against the dyno data: model thrust within 8.6%, power within 3.3%.
* **Battery:** LiPo/Li-ion OCV curve, internal resistance estimate, one RC branch, constant-power discharge.
* **Mass properties:** parallel-axis assembly of every component, with exact mesh integrals for printed parts.
* Edit `js/data/components.js` to add components or correct a value. Fields marked `unverified` show up underlined in red in the UI.

## Run locally

Install Node.js and run these commands in a terminal. The app includes three.js r170 and needs no package installation or build step.

```bash
git clone https://github.com/kaiesalmahmud/drone-builder.git
cd drone-builder
node tools/serve.mjs
```

Open [Drone Builder](http://127.0.0.1:8766/) or [the workbench with a small quadcopter](http://127.0.0.1:8766/workbench.html#small). Keep the terminal open while using the app. You can also use any static server, such as `python3 -m http.server 8765`, and visit the port it serves.

The [responsive preview](http://127.0.0.1:8766/tools/preview.html#phone) switches between two phone sizes, landscape, tablet and laptop without restarting your lesson. It shares progress with the main preview in the same browser. These presets resize the page only. Test touch gestures on a physical device.

## Tests

The Chrome walkthroughs in `tools/check-design.js`, `tools/check-lab.js` and `tools/check-lessons.js` exercise the design tools, the practice bench and the in-depth topics. With the local server running, use `node tools/shot.mjs http://127.0.0.1:8766/workbench.html preview.png --lab 4000 390,844` or replace `--lab` with `--lessons`. Set `CHROME` to your browser executable if needed.

Needs Node.js (current LTS); there are no packages to install. `node tools/test.mjs` (or `npm test`) runs every suite and the site check. CI runs it on each push and pull request, through `scripts/check.ps1`, which also checks the task files in `backlog/`. To run one suite on its own:

```bash
node tests/physics.test.js   # table reproduction, Ct/Cq fit, model vs dyno, ACAI paper cases
node tests/checks.test.js    # check-engine output for every preset
node tests/flight.test.js    # climb/hold/loiter/brake/yaw/motor-out for each airframe
node tests/share.test.js     # share links: round trips, hostile input, meshes
node tests/fun.test.js       # missions, monthly challenges and lesson puzzles stay solvable
node tests/drills.test.js    # drill rules (synthetic flights) + a real Loiter hover-box run
node tests/site.test.js      # preload list, CSP hash, community JSON, issue-form fields
node tests/links.test.js     # links between lessons and tools exist, lesson count, glossary
node tests/assemble.test.js  # build guide: safe order, every check placed, ArduPilot motor order, kit, escaping
node tests/workshop.test.js # practice, wiring hints, inventory, checklists and design suggestions
node tools/shot.mjs URL out.png [js] [waitMs]   # headless-Chrome screenshot + console errors (CHROME=path to override)
node tools/shot.mjs http://127.0.0.1:8766/workbench.html phone.png --layout 3500 390,844
```

The optional `--layout` check uses a running local preview and a fresh Chrome profile. It checks panel and label placement, part guide access, workshop activities and flight controls. Change the last argument to try a different width and height, such as `844,390` or `1366,768`.

`tools/test.mjs` links `node_modules/three` to `vendor/three` on first run, so Node can import the geometry modules.

To regenerate the KDE data from KDE Direct's published sweeps: `python3 tools/kde_to_json.py <parsed-sweeps.txt> js/data/kde_tables.json`.

## Layout

```
index.html      the course: course/app.js (pages), course/lessons/ (one file per chapter), course/model.js (choices and checks),
                course/data.js (what the lessons can teach), js/data/starter.js (starter drone), course/wires.js (which plug goes where), course/boards.js (board and socket positions in mm), course/connectors.js (draws them), course/flight.js (practice flights)
workbench.html  the workbench: js/main.js, and the engine below, which both pages share
js/data/        components.js (spec database), kde_tables.json (48 KDE sweeps)
js/physics/     propulsion, battery, massprops, vehicle, analysis, acai, checks, math
js/geometry/    droneModel (procedural 3D), printed (templates, mass, checks, 3MF), materials
js/sim/         flight.js (6-DOF sim + controller + mixer)
js/ui/          panels (forms), right (verdict/metrics/checks), drawer (charts), charts (the plot engine, also used by the lessons)
js/links.js     which lesson belongs to which part, check and chart, and the way back
css/theme.css   the shared colours, type and header; css/style.css and css/workshop.css build on it
js/learn/       content (guide, glossary, check help, lessons), engine (compare, auto-fix, assistant), ui (course), diagram
js/pipeline.js  shared analysis + cost
js/share.js     share-link encode/decode + sanitiser
js/wiring.js    port/connector data, wiring planner, wiring checks + params; js/ui/wiring.js draws it
js/workshop.js  workshop progress, practice rounds and inventory, with views in js/ui/workshop.js, js/ui/setup.js, js/ui/radioLab.js and js/ui/activities.js
js/assemble.js  build guide: stages and steps from the design, parts/tools kit, motor table; js/ui/assemble.js draws it
js/             main.js (app), scene.js (three.js stage), input.js, export.js
```

## Known limits

* Coaxial lower-rotor loss (0.72) and pack internal resistance are estimates. Calibrate both on the thrust stand.
* Prop guards are counted as mass only; their aerodynamic effect is not modelled.

## Maintaining a deployment

1. Serve the folder as static files; any subpath works (e.g. GitHub Pages project site → `yourdomain/drone-builder/`).
2. In `workbench.html`, uncomment `og:image` and `og:url` and set them to absolute URLs on your site.
3. `repo` in `js/config.js` is set to this repository's URL (change it if you fork). It turns on gallery submissions and "wrong?" links on part cards. Both go to prefilled issues using the forms in `.github/ISSUE_TEMPLATE/`.
4. After adding or removing modules or editing the importmap, run `node tools/site.mjs`. It regenerates the modulepreload list and `_headers` (a strict CSP for Cloudflare Pages or Netlify; GitHub Pages ignores it). `node tools/serve.mjs` previews the site with those production headers on port 8766.
5. Each month, add a challenge to `community/challenges.json` and run `node tools/mission_refs.mjs <its id>`. To add a gallery design, copy the share code from a submission issue into `community/gallery.json`.

See the [design review](REVIEW.md) for background.
