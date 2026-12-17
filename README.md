# Drone Builder

Learn how a drone flies, assemble one in 3D and try your design in a flight simulator. The parts catalog includes KDE Direct motors and propellers with measured performance data, common frames and CubePilot electronics.

## Your first flight

1. Choose **Start from zero** for eight short activities. Adjust the throttle until the drone hovers, then try steering. Returning learners can choose **Replay the basics**.
2. Open **Workshop → Discover**. Select a motor on the drone or use the part picker. Find the speed controller and see what connects the two.
3. Try **Build** and **Wire** in the workshop. If a socket turns red, try another or choose **Show me**.
4. Open **Experiment** and predict what a bigger battery will do. Compare the extra flight time with the weight added, then keep or discard the change.
5. Choose **Flight simulator** on the start screen. In Simple view, use a design with no blocking issues and select Beginner mode. Answer or skip the prediction, then select **Try a guided hover** to watch the drone rise to two meters and hold position.

Want to choose your own parts? **Guided design** asks four questions and suggests builds. **Course** covers the reasoning behind those choices in 13 interactive lessons.

## Run locally

Install Node.js and run these commands in a terminal. The app includes three.js r170 and needs no package installation or build step.

```bash
git clone https://github.com/kaiesalmahmud/drone-builder.git
cd drone-builder
node tools/serve.mjs
```

Open [Drone Builder](http://127.0.0.1:8766/) or [start with a small quadcopter](http://127.0.0.1:8766/#small). Keep the terminal open while using the app. You can also use any static server, such as `python3 -m http.server 8765`, and visit the port it serves.

The [responsive preview](http://127.0.0.1:8766/tools/preview.html#phone) switches between two phone sizes, landscape, tablet and laptop without restarting your lesson. It shares progress with the main preview in the same browser. These presets resize the page only. Test touch gestures on a physical device.

## Try the workshop

Choose **Workshop** on the welcome screen or above the 3D view. **Start from zero** teaches the basics first and offers **Practice in 3D** at the end. No account or extra downloads are required.

1. **Discover** spreads the drone apart. Tap a part or use the named buttons to discover its job and connections.
2. **Build** starts with an empty virtual workbench. Drag the highlighted part to the glowing target, or activate either button. After fitting the first motor you can fit the rest together. Undo and repeat freely.
3. **Wire** follows the current wiring plan. Each lead and socket has a plain-language explanation. Match the virtual lead to a socket. The animated lines illustrate functional connections, not actual wire routes or pinouts. Repeated motor connections appear once.
4. **Setup** walks through Mission Planner and your radio. Explore the proposed parameters for this design, step through six accelerometer poses and try transmitter Modes 1 and 2. Choose **Practice with a virtual radio** to open a simulated Mission Planner screen. Drag both sticks to the limits, slide the CH5 switch and flip AUX. The red markers record the range for each channel. Lower the throttle, confirm the centers and assign the three example flight modes. Move the switch again to verify each one. Keyboard users can focus each stick and use the arrow keys and Home. Open the matching Build guide step for the real checklist and official references. The app cannot connect to hardware, write settings or calibrate a real aircraft.
5. **Experiment** asks for a prediction before showing the original and changed estimates. Try an added camera or a larger battery. Keep a change to update your design or discard it. The wind experiment opens the flight simulator.
6. **My parts** records owned quantities and calculates shortages for one or two identical drones. Expand **Other catalog items** to enter parts outside this build. Search considers the current build, examples and a limited set of catalog combinations. The search prioritizes fewer unpriced items and lower estimated purchases. It cannot guarantee a global minimum. Inventory is shared across designs and is never automatically consumed.
7. **Challenges** offers four fault scenarios, workshop badges and links to flight training. Practice uses an example quad without replacing your design.

Practice progress and real build checklists are stored separately on this device. Changing hardware opens a separate checklist. Returning to the previous configuration restores its progress. Old global hardware ticks are not carried over because they cannot be matched to a particular build. Previous inventory checkmarks count as one item each until you enter quantities.

Simulation results and practice completion do not certify a real aircraft. Review the design checks and the manufacturer's instructions for your exact hardware. The real Build guide stays in preview while a design has failed checks.

## What it does

**Simple view** uses everyday names for key numbers, shows blocking issues first and explains each part before listing specifications. Tap or hover over technical terms for definitions. **Show all tools** opens the full designer.

**Build guide.** The top bar reads **Learn → Design → Build → Fly**. **Build** turns your design into a step-by-step guide, from parts on the table to the first flight: a parts and tools checklist that becomes a shopping list, then the frame, motors, power wiring, flight controller and radios, ArduPilot setup, props-off bench tests and the first hover. The parts in each step light up in 3D. Steps follow the design (motor outputs, spin directions and the Mission Planner motor-test order come from ArduPilot's layouts), design cautions that need a hardware change become build steps, and each step links the official page it is based on. It also downloads as a printable build book. See `js/assemble.js` (the guide data) and `js/ui/assemble.js` (the panel).

**Learning tools**
* The **🎓 Learn** mode is a 13-lesson course, from mission requirements to first flight, worked on your live build. It explains what each part does, why you need it, and the trade-offs, with 3D highlighting, experiments and quizzes.
* The **design assistant** suggests complete builds from the parts catalog for a payload and flight-time target.
* Every builder section has a **Why?** guide.
* Every check explains why it matters and how to fix it, often with one click.

**Wiring sheet** (File → Wiring sheet, the Wiring chart tab, or the buttons in the Power and Avionics tabs):
* A port-by-port diagram and connection table for the selected parts: battery → Kore or PM07 → ESCs → motors, MAIN 1–n motor order, Here4 and CubeID on CAN, SiK on TELEM1, SBUS receiver, UBEC.
* Connectors and wire gauges sized to the build's currents, plus wiring checks (ESC lead length, polarity, nav-light row, non-standard spin pattern).
* The matching ArduPilot parameters, which are also added to the `.param` export.
* Every row carries a confidence label and a source: Kore manual, ArduPilot docs and source (`hwdef` serial order, `AP_MotorsMatrix` motor order), KDE, Holybro and PX4 pages. The Kore RC-input location is not in the manual and is flagged L.

**Simpler by default (v3)**, following the research report [`docs/research/ux-and-public-launch.md`](docs/research/ux-and-public-launch.md):
* The right panel shows the verdict and 4 key numbers (5 for multi-rotor redundancy builds). "More numbers" reveals the rest.
* Click any number to open the chart behind it.
* Checks show only problems, with passing checks collapsed into a count.
* The chart drawer is closed in Design and Build (open in Learn and Analyze) and remembers your choice per mode.
* The 3D toolbar keeps Labels, CG and Reset; the other view options are under View ▾.
* The File menu is grouped: Share, Save, Open, Wiring sheet, Report, then Export ▸ for the rest.
* **Share links:** File → Copy share link puts the whole build in the URL after `#b=`, which is never sent to a server. Opening a link is undoable, and links are validated before use: only known fields and part IDs are accepted, and numbers are clamped.
* The app runs from a subpath (e.g. `yoursite.com/drone-builder/`). All URLs are relative and storage keys are prefixed `ldb.`.

**v3.1 additions:**
* **✦ Guided design** (top bar and start screen): four steps beside the live 3D view: purpose, size and payload, goals, then pick a suggested build. It ends in the full editor.
* **What it's for** (general, camera, mapping, heavy lift, sport) sets the pass/caution targets for hover throttle and thrust-to-weight. See `js/data/purposes.js`.
* **"How?" panel:** click any number for a plain explanation, the calculation with your live values, what changes it, and buttons for the chart, the control ("Change it") and the lesson.
* **Compatible-parts filter:** part pickers hide props, ESCs and adapters that would break the build, and flag frames and motors with the reason. "Show" reveals everything. See `js/compat.js`.
* **Fly mode:** assist levels Beginner (Loiter), Intermediate (AltHold) and Manual (Stabilize), with Beginner as the default. Gamepad buttons: A arm, B reset, X fail a motor, Y camera, Start pause. Advanced options are folded under "More".
* **Responsive layout:** below 1280 px the results become a slide-in panel (the "Results" button shows a status dot). Below 840 px the parts panel slides in too and the chart drawer is hidden.

**v3.3: build → predict → fly → fail cheaply** (no points, streaks or leaderboards: feedback only)
* **Missions** (start screen, File menu, end of the course): six briefs, from "First trainer" to "Fail-safe delivery". A live bar tracks the brief. On submit, each axis (cost, weight, flight time, power margin) is shown as one dot per reference design from the parts catalog, with your marker and previous best. You can load the cheapest, lightest, longest-flying or most powerful reference design to study it. References come from `node tools/mission_refs.mjs` (about 2 min) → `js/data/mission_refs.json`.
* **Lesson puzzles** in six lessons (props, motors, battery, ESCs, balance, redundancy): each starts from a broken build and unlocks one control, and solving it explains the physics. Your own build comes back afterwards.
* **Predict, then fly:** before flying a changed design, guess whether it hovers and how long it flies, then see the simulation beside your guess. Guesses are kept locally to show whether your intuition is improving. It can be turned off from the card.
* **Crash report and replay:** after a crash, a card explains the likely cause from the flight record, the sim events and the design checks (for example, a motor failure on a layout that can't survive one, battery cut-off, thrust limit, hard landing or tip-over). It offers a slow-motion replay of the last 5 s, flying again, or going back to the build.
* **Milestones:** one-time notes for a first hover, a survived motor failure, fixing a build until it passes every check, a completed mission, an accurate guess and finishing the course. Each links to its lesson and is listed in the course panel.
* **Command palette** (Ctrl+K / ⌘K): actions, settings tabs, example drones, lessons, missions, "explain this number" and every part.
* **Touch sticks** in Fly mode on phones and tablets, with Arm, Reset and Camera buttons. The left stick springs to "hold height" in assisted modes and stays put as the throttle in Manual.
* New autofix "Choose a high-enough C rating". Tests: `tests/checks.test.js` now asserts preset verdicts, controllability, purpose grading and each failure mode; `tests/fun.test.js` keeps missions and puzzles solvable.

**v3.4: fly your design, share it, publish it**
* **Flight drills** (Fly mode, left panel, or Ctrl+K): hover box, four-gate circuit, figure eight and precision landing, in the order instructors teach them. Gates scale with the drone. The result shows your time and the battery charge the run cost (and how many runs a pack gives), so lighter or more efficient designs show up directly. Records stay in the browser.
* **Juice tied to physics:**
  * Results panel: metric changes count up, the needle slides, and a faint tick marks the value before your last edit.
  * Fly mode: prop wash particles leave each rotor at its induced velocity √(T/2ρA) and turn to dust at the ground, so ground effect is visible.
  * Motor sound (muted by default; M or the 🔇 button): one voice per motor at the blade-pass frequency. A failed motor goes quiet.
  * Overloaded motors and ESCs glow, from the full-throttle checks in Build and from a slow thermal estimate in Fly. Hovering a glowing part says why.
  * All of it is off under reduced motion.
* **Sharing:** opening a share link or a gallery design no longer replaces your work. Your own build is stashed, and a banner offers "Back to my build" (it survives reloads). File → Share image makes a 1200×630 PNG card (render, verdict, four numbers); on phones it opens the share sheet.
* **Gallery** (File menu, start screen, Ctrl+K): the example drones, the longest-flying reference design for each brief, and moderated community designs from `community/gallery.json`. The community section is empty until real submissions arrive.
* **Monthly challenge** at the top of Missions, from `community/challenges.json`. It uses the mission format plus optional altitude and temperature. The file is validated on load. `node tools/mission_refs.mjs <id>` recomputes one brief's reference designs and warns if a brief cannot be met with the catalog's parts.
* **About, privacy and credits** (File menu, start screen): where numbers come from, the safety notes, a privacy statement (no cookies, analytics or third-party requests; everything stays in local storage), a "Clear my data" button, trademark and three.js credits.
* **Launch plumbing:**
  * The 3D view stops drawing when nothing moves and after 30 s without input, which saves battery.
  * When the browser drops the WebGL context, a message shows and the view recovers.
  * Exported `.param`, report, STL and 3MF files carry props-off and untested-print notes.
  * `<link rel=modulepreload>` for the start-up modules, and WebApplication JSON-LD.

**Publishing checklist**
1. Serve the folder as static files; any subpath works (e.g. GitHub Pages project site → `yourdomain/drone-builder/`).
2. In `index.html`, uncomment `og:image` and `og:url` and set them to absolute URLs on your site.
3. `repo` in `js/config.js` is set to this repository's URL (change it if you fork). It turns on gallery submissions and "wrong?" links on part cards. Both go to prefilled issues using the forms in `.github/ISSUE_TEMPLATE/`.
4. After adding or removing modules or editing the importmap, run `node tools/site.mjs`. It regenerates the modulepreload list and `_headers` (a strict CSP for Cloudflare Pages or Netlify; GitHub Pages ignores it). `node tools/serve.mjs` previews the site with those production headers on port 8766.
5. Each month, add a challenge to `community/challenges.json` and run `node tools/mission_refs.mjs <its id>`. To add a gallery design, copy the share code from a submission issue into `community/gallery.json`.
6. Before launch: a short user test (about five beginners and five experienced builders).

See `docs/REVIEW.md` for the design review behind these changes.


| Mode | Features |
|---|---|
| **Build** | Pick frame, layout (quad/hex/octo/X8 coax, custom geometry), motor, prop, adapter, ESC, battery, PDB/power module, avionics, payload and its offset. Live 3D model with exploded view, CG marker, per-rotor hover thrust arrows, and hover tooltips with mass, confidence and source. |
| **Printed parts** | Parametric generators: GPS mast, arm-tube clamp, payload plate, battery tray, landing feet, prop guards and sensor box. You can also import your own STL. Material (PLA/PETG/ASA/PA-CF/PA12/TPU…), infill, perimeters and print orientation set the mass (shell + infill model) and the strength checks (HDT, cantilever bending and natural frequency vs rotor and blade-pass frequency, clamp preload and slip, plate bending, foot compression). Exports 3MF and STL. |
| **Checks** | About 30 rules: KDE ratings at full charge, ESC voltage and current, Kore/PM07 limits, adapter screw size and blade fit, unsupported motor+prop pairings, prop tip clearance, tip Mach, MTOW, T/W and hover throttle, CG offset, motor-out controllability (Du et al. ACAI), Remote ID and other avionics. Each rule links its source. |
| **Charts** | Thrust and current vs throttle, with KDE dyno points overlaid. Efficiency. Thevenin 1-RC battery discharge. Mass breakdown and inertia. Motor-out authority. Physics model vs KDE validation. |
| **Fly** | 1 kHz rigid-body sim using the same propulsion and battery models. ArduPilot-style Stabilize, AltHold and Loiter cascade. Motor lag from rotor inertia. Ground effect, wind and gusts. Motor-failure injection with mixer reconfiguration. HUD and attitude indicator. Keyboard, gamepad or Taranis X9D+ over USB (axis mapping UI). Telemetry CSV. |
| **Analyze** | Sweeps every KDE-tested motor/prop/voltage against a range of battery sizes on the current airframe and ranks by endurance, T/W, g/W or payload. Pin builds to compare them side by side. |
| **Export** | BOM CSV, ArduPilot `.param` suggestions (FRAME_CLASS/TYPE, MOT_THST_EXPO fitted to the KDE curve, MOT_THST_HOVER, SPIN_MAX current cap, battery limits, harmonic notch at hover RPM), HTML design report, build JSON (with STL meshes embedded), PNG. |

## Models and where the numbers come from

See [`docs/research/custom-drone-builder-simulator.md`](docs/research/custom-drone-builder-simulator.md) for the research behind every number.

* **Propulsion:**
  * With a KDE dyno sweep for the motor+prop, results come from the table. Interpolation is in RPM space, so other voltages and air densities scale physically, and the table is reproduced exactly at its test voltage.
  * Otherwise the tool uses the calibrated physics model: C_T/C_Q (published, fitted or empirical) plus a motor model fitted from that motor's other sweeps. These pairings are flagged **L** confidence.
  * Validation against the dyno data: model thrust within 8.6%, power within 3.3%.
* **Battery:** LiPo/Li-ion OCV curve, internal resistance estimate, one RC branch, constant-power discharge.
* **Mass properties:** parallel-axis assembly of every component, with exact mesh integrals for printed parts.
* Edit `js/data/components.js` to add components or correct a value. Fields marked `unverified` show up underlined in red in the UI.

## Tests

Needs Node.js (current LTS); there are no packages to install. `node tools/test.mjs` (or `npm test`) runs every suite and the site check. It's what CI runs on each push and pull request. To run one suite on its own:

```bash
node tests/physics.test.js   # table reproduction, Ct/Cq fit, model vs dyno, ACAI paper cases
node tests/checks.test.js    # check-engine output for every preset
node tests/flight.test.js    # climb/hold/loiter/brake/yaw/motor-out for each airframe
node tests/share.test.js     # share links: round trips, hostile input, meshes
node tests/fun.test.js       # missions, monthly challenges and lesson puzzles stay solvable
node tests/drills.test.js    # drill rules (synthetic flights) + a real Loiter hover-box run
node tests/site.test.js      # preload list, CSP hash, community JSON, issue-form fields
node tests/basics.test.js    # what the Drone basics walkthrough teaches stays true for its demo drone
node tests/assemble.test.js  # build guide: safe order, every check placed, ArduPilot motor order, kit, escaping
node tests/workshop.test.js # practice, wiring hints, inventory, checklists and design suggestions
node tools/shot.mjs URL out.png [js] [waitMs]   # headless-Chrome screenshot + console errors (CHROME=path to override)
```

`tools/test.mjs` links `node_modules/three` to `vendor/three` on first run, so Node can import the geometry modules.

To regenerate the KDE data from KDE Direct's published sweeps: `python3 tools/kde_to_json.py <parsed-sweeps.txt> js/data/kde_tables.json`.

## Layout

```
js/data/        components.js (spec database), kde_tables.json (48 KDE sweeps)
js/physics/     propulsion, battery, massprops, vehicle, analysis, acai, checks, math
js/geometry/    droneModel (procedural 3D), printed (templates, mass, checks, 3MF), materials
js/sim/         flight.js (6-DOF sim + controller + mixer)
js/ui/          panels (forms), right (verdict/metrics/checks), drawer (charts), charts
js/learn/       content (guide, glossary, check help, lessons), engine (compare, auto-fix, assistant), ui (course), diagram
js/pipeline.js  shared analysis + cost
js/share.js     share-link encode/decode + sanitiser
js/wiring.js    port/connector data, wiring planner, wiring checks + params; js/ui/wiring.js draws it
js/workshop.js  workshop progress, practice rounds and inventory, with views in js/ui/workshop.js, js/ui/setup.js and js/ui/activities.js
js/assemble.js  build guide: stages and steps from the design, parts/tools kit, motor table; js/ui/assemble.js draws it
js/             main.js (app), scene.js (three.js stage), input.js, export.js
```

## Known limits / next steps

* Coaxial lower-rotor loss (0.72) and pack internal resistance are estimates. Calibrate both on the thrust stand.
* Prop guards are counted as mass only; their aerodynamic effect is not modelled.
* Next phase: ArduPilot SITL JSON-backend bridge (fly the real firmware against this physics), and fitting the model to logged flights.

## Contributing

* **Share a design for the gallery:** in the app, File → Gallery → Submit your design. It opens a prefilled issue.
* **Report a wrong spec:** click "wrong?" next to a part's source, or open a *Wrong spec* issue. Please include a link to the datasheet.
* **Code changes:** open a pull request. `node tools/test.mjs` must pass; CI runs it too.

## Licence

* Code: [MIT](LICENSE).
* Component data, missions, lessons, community files and docs: [CC BY 4.0](LICENSE-DATA.md).
* Manufacturer specs and KDE Direct dyno sweeps are facts published by their makers and are not covered by either licence.
* three.js (`vendor/three/`): MIT, © three.js authors.

This is an estimating and teaching tool. Check every design against the manufacturers' data and test with the props off before flying.
