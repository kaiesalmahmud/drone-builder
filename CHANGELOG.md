# Changelog

## 5.1.2 (2026-12-29)
* **Kore battery sensor pins corrected.** The settings listed pins 2 and 3, which belong to the older Cube Black and Blue. The Cube Orange+ in this app uses 14 and 15. With the old pins it could not read the battery through the Kore.
* The Kore current settings stay at 69 and 0.38, which are right for v1.3.1, and now give the values for the older v1.3 board.
* The README covers all three power board choices and shows the drawn wiring lessons.

## 5.1.1 (2026-12-29)
Follow-up fixes to 5.1.0.
* **Wrong socket feedback** now points to the exact socket or pad you tapped. On boards with several alike, the red line went to the first one and all of them turned red.
* **Pixhawk 6C accessory power:** the wiring sheet no longer mentions a servo rail or a 7 V limit. The regulator plugs into a PWM board on FMU PWM OUT, which accepts up to 36 V.
* The signals lesson now says that wire colours differ between makers.

## 5.1.0 (2026-12-29)
The wiring lessons now show the real plugs and boards.
* **Drawn boards.** The two wiring lessons in chapter 5 show the flight controller, the power board and every socket where they really sit, to scale, for all three power board choices. The text boxes are gone.
* **Drawn plugs.** Each cable shows its own plug, with the right number of pins and wire colours. It plugs in when you pick the right place. Sockets, pin counts and labels follow the makers' documents. The outlines of the PM02 and the X500 distribution board are estimated from photos.
* **Pixhawk 6C wiring corrected.** Its motor outputs are ten-pin sockets, so the signal leads go into a small PWM board first, and one ten-wire cable goes on to I/O PWM OUT. The lessons, the build plan and the workbench now all say this. The GPS1 and radio receiver sockets are corrected too.
* **X500 power path corrected.** The battery feeds the PM02, and the PM02 feeds the distribution board. The lesson used to skip that cable.
* **Cube ADS-B board:** CAN1 and CAN2 had swapped places in the workbench drawing.

## 5.0.4 (2026-12-29)
Follow-up fixes to 5.0.3.
* **Fly and Build now agree with the verdict.** A design that "works" no longer loses Guided hover or its build steps because Remote ID is missing or a hexacopter cannot lose a motor. Under Advanced controls these still block, as before.
* **Show** is back beside the verdict in the simple view. It opens the first thing to fix.
* A design with nothing to report no longer has "Good to know" above an empty list.

## 5.0.3 (2026-12-29)
Five fixes from a design review.
* **One verdict for one drone.** Design and the last page of chapter 3 now give the same answer and the same list, in the same words. Advanced controls still show every check.
* **Flying lessons:** the current instruction no longer looks like a button.
* **Results button:** its dot turns red when a design fails a check. It used to stay green.
* **Phone simulator:** the sticks use the lessons' words, Climb and turn and Move, on a background you can read.
* **First lesson:** the message turns green only when the hover is done.

## 5.0.2 (2026-12-22)
Fixes from a round of feedback on 5.0.1.
* **Looking at a part that does not fit no longer changes your drone.** The motor, speed controller and power board lessons now work like the propeller lesson: a red option explains itself, and your drone keeps the part it had.
* **On phones and tablets** a menu button in the header opens your build plan, the glossary and your progress, in every lesson and in the workbench.
* **Opened designs:** when an example or a shared link has replaced your drone, the lessons now say so and let you go back to your own.
* **Design review:** an off-centre or badly placed payload, low efficiency and fast propeller tips now link to where you fix them. A missing flight controller links to the page that can add one.
* **Voltage check:** the frame's own cell limit now counts, in the lessons and the workbench. The battery lesson names each part that does not suit the voltage.
* **Balance game:** a button held down when the drone flipped no longer keeps steering in the next try.
* The lesson count in the workbench header updates when you finish a lesson in another tab.

## 5.0.1 (2026-12-22)
A review of the whole tool. No new features.
* **Lessons:** no choice leads to a dead end any more. The speed controller and board pages now say when a part makes the drone too heavy or its plug too small, and the motor page says so and links back when nothing fits a propeller. The Remote ID choice is kept when the board changes, and it no longer blocks a design where the law does not ask for it.
* **Same price and current everywhere.** Propellers are priced per pair, and maximum current is worked out at the voltage a loaded battery holds, in the lessons, checks, charts, exports and printouts.
* **Simulator:** wind now blows from the direction shown and the windsock follows it. The horizon tilts the right way. The low battery warning works again after a reset. The landing pad and the shadow no longer vanish.
* **On a phone** the flight readout and the current task no longer overlap.
* **Workbench:** undo, redo and loaded designs are saved. Example links set your own build aside instead of replacing it. Turning the 3D view no longer opens a part's guide. Number boxes refuse empty or impossible values. Applying a sweep result also brings the screws and battery it was worked out with.
* **ArduPilot file:** the current sensor setting is now spelled `BATT_AMP_PERVLT`, as ArduPilot expects. The old spelling was not a real setting, so load the file again if you used one.
* Damaged saved data, share links or files no longer stop the page.
* The cost is shown in whole dollars everywhere. Wording fixes, and new tests that guard the main fixes.

## 5.0.0 (2026-12-22)
The lessons and the workbench become one tool.
* **One menu everywhere:** Learn, Design, Analyze, Build and Fly, with your build plan, the glossary and your progress beside it.
* **One drone everywhere.** A change in a lesson shows up in the design tools and the simulator, and the other way round. The starter drone is now in the main catalogue, with its own wiring sheet and build guide.
* **The same numbers everywhere.** Both sides use the same checks. Motor and speed controller current is now worked out at the voltage a loaded battery really gives.
* **One look:** white and pale grey, one typeface, a few colours with fixed meanings (orange is power or a live value, blue is a signal or a selection, green, amber and red grade a result). Emoji and glow effects are gone.
* **New charts** with units and tick marks, measured points beside the computed curve, limits and your operating point. Two quantities no longer share one plot.
* **Live telemetry in the simulator:** altitude, speed, tilt, power or voltage over the last 30 seconds.
* **Lessons show the science:** live plots for lift, balance, motor and battery, and the equation behind a lesson with your own numbers in it.
* **Links both ways.** Each lesson leads to the tool that continues it. Each part, chart and check leads back to its lesson.
* **Removed:** the old start screen, Drone basics and Guided practice, which the course replaced. The 13 older lessons stay as in-depth topics in the More menu.

## 4.0.0 (2026-12-22)
One course, from zero to first flight.
* **A new front page: a course in 7 chapters and 29 short lessons.** How drones fly, the parts, choosing them, building, connecting, testing and flying. It replaces the choice between Drone basics, Guided practice, Lessons and the workshop as the place to start.
* **You design your own drone in chapter 3**, one decision at a time. The later chapters use that design: you wire its boards, test its motors and fly it with its real weight and battery.
* **An affordable starter drone:** the Holybro X500 V2 with a Pixhawk 6C, about $1,025 in parts. Motor data comes from T-Motor's published test table. The predicted hover time matches Holybro's figure.
* **A printable build plan** with parts and prices, tools, wiring, motor order and a checklist.
* **The previous app is now the workbench** at `workbench.html`, with everything it had. Old share links and example links still work and open there.
* The course is written with Preact and htm. There is still no build step, and nothing loads from other servers.


## 3.8.0 (2026-12-16)
From a design to a drone you can hold: a step-by-step build guide.
* The top bar now reads **Learn → Design → Build → Fly**. The old "Build" mode is renamed **Design** (choose the parts and check them), and "Guided build" becomes **Guided design**.
* **Build** is new: a guide that takes your design from parts on the table to its first flight, in 8 stages and about 35 steps.
  * The stages: before you start, frame, motors, power wiring, flight controller and radios, software setup, bench tests, first flight.
  * The parts in the current step light up in 3D. Tick a step and the next one opens. Progress stays on this device.
  * Each step says what to do, why, and which official page it is based on (ArduPilot, KDE Direct, Holybro, CubePilot, FrSky, national drone rules).
  * The steps follow your design: the motor count, the ArduPilot output for each motor (where it sits, which way it spins, and its letter in Mission Planner's motor test), the power board, the connectors and the radios.
  * It is safe by default: props stay off until the last stage, a multimeter check comes before any battery, the first power-up goes through a smoke stopper, and the motor test runs before the blades go on.
* **Parts and tools checklist** (first stage): everything the design needs, plus what parts lists usually forget (transmitter, balance charger, LiPo bag, connectors, wire, heat-shrink, threadlocker, soldering iron, multimeter, smoke stopper). Tick what you already have; the rest becomes a shopping list to copy or download as .csv.
* Design checks that need a physical change become build steps. On the small quadcopter, the PM07's XT60 caution (30 A rating, about 77 A at full throttle) is now a "Fit a stronger battery connector (XT90)" step, and the connectors join the shopping list. In Design, these checks carry a 🔧 tag and a "Show the build step" button.
* If the design has a blocking problem, the guide lists it first with a link that opens the check in Design.
* **Printable build book:** the whole guide, checklist and motor table as one page to download and print.
* **Settings file:** the .param export now sets the failsafe actions: low battery → return home (land if there is no GPS), critical battery → land, lost radio → return home (land without GPS).
* The wiring sheet's order of work is corrected: firmware and calibration over USB first, then the first battery power-up through a smoke stopper, then the props-off motor test. It links to the Build guide.
* New ways in: the landing page ("Build guide: parts to first flight"), the last lesson of the course, the end of Drone basics, the File menu, the command palette and the wiring sheet.
* Simple view: cautions read "notes to read before you build" rather than "notes for later".

## 3.7.0 (2026-12-16)
A gentler 13-lesson course.
* **Read in small steps** (Simple view): a lesson opens with its first paragraph, and **Continue** adds one short chunk at a time. Long lists arrive a few items at a time. The puzzle, experiments, takeaways and quiz appear once you have read the text. **Show all** skips ahead, finished lessons open in full, and the full view shows everything at once as before.
* **Definitions on the spot**: the first mention of a term in each lesson and component guide (ESC, flight controller, GNSS, Kv, T/W, C rating…) is underlined. Hover, tap or Tab to it for a plain-English definition. 17 everyday words joined the glossary, and the tooltip now flips above the word near the bottom of the screen.
* Experiment tables in lessons fold away in Simple view until you open them.

## 3.6.0 (2026-12-16)
A gentler start for people who know nothing about drones.
* **Drone basics**, a new first stop: 8 short steps on a full-screen 3D drone, one idea each. Spinning props make lift; throttle against weight (find the hover point); how speeding up some motors steers it; the nine parts in plain words; the energy and command paths; and the battery trade-off on a live chart (more flight time, then too heavy to fly). Progress is saved, and Exit restores your previous build.
* A **simpler landing page**: one "Start from zero" button. The course, guided build, builder, missions and examples sit under "Already know the basics?".
* **Simple view**, on by default for new visitors (switch with "Show all tools" in the top bar, or the File menu on phones):
  * The four key numbers get everyday names: Flight time, Spare lift (2.3×), Throttle to hover and Weight.
  * The verdict stays calm. Only real blockers appear, under "Things to fix", in plain words; cautions fold into "notes for later".
  * Each parts section opens with a sentence on what the part does, and specs fold away.
  * Hidden until you ask: the Analyze mode, the chart drawer, the printed-parts and air tabs, the prop-adapter and blade-screw pickers, the CG and thrust markers, and amber "caution" glows.
* New visitors start on the small quadcopter example, which passes every check.
* The course opens with a "New to drones?" link to the basics. The command palette has entries for the basics and for simple view.
* 3D part labels stay on screen on narrow phones.
* New test suite, `tests/basics.test.js`, keeps what the basics say true (hover throttle, spare lift, the battery curve's plateau and "too heavy" end, jargon-free part descriptions).

## 3.5.0 (2026-12-16)
* A standalone tool: renamed from "Lab Drone Builder" to **Drone Builder**, with no references to a particular lab.
* The preset drones are now **example drones** with descriptive names, for example "Coaxial X8 octocopter (D130)". Several still carry real-world mistakes for the checks to catch.
* The design assistant, missions and gallery describe their search space as the parts catalog.
* New share image (`assets/social.png`).

## 3.4.1 (2026-12-16)
* Source published on GitHub. Code under MIT, data and docs under CC BY 4.0.
* Gallery submissions and "wrong?" links on part cards now open prefilled GitHub issues.
* `node tools/test.mjs` runs every suite and the site check; CI runs it on each push and pull request.
* The research reports now live in `docs/research/`.

## 3.4.0 (2026-12-15)
* Flight drills: hover box, circuit, figure eight, precision landing, with time and battery used per run.
* Prop wash, motor sound (muted by default), heat glow on overloaded parts, animated metric changes.
* Shared links and gallery designs open as a copy; "Back to my build" banner. PNG share card.
* Gallery (example, computed reference and community designs) and a monthly challenge.
* About, privacy and credits; "Clear my data".
* Strict CSP (`_headers`), module preloading, idle rendering, WebGL context-loss recovery, safety notes on exports, GitHub issue forms.
* Fix: stray "null" in the verdict when a build had only cautions.

## 3.3.0
Missions with reference-design comparison, predict-then-fly, crash replay with "what went wrong", milestones, command palette (Ctrl+K), lesson puzzles, touch flight sticks.

## 3.2.0
Deep review: share link, undo after slider drags, reload replacing work, keyboard capture, build-file sanitising, storage quota; phone bottom sheets; accessibility; minified three.js.

## 3.1.0
Inspector with formulas, purpose-graded targets, compatible-only part pickers, guided 4-step build, flight assist presets and gamepad, responsive layout.

## 3.0.0
Simpler default screen: verdict and four metrics, problems-only checks, charts on demand, grouped menus, share links.

## 2.x
13-lesson course, component guides, wiring sheet and connection details.

## 1.0.0
Builder, physics from KDE dyno data, design checks, printed parts, flight simulator, exports.
