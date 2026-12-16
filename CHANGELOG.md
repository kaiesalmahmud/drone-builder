# Changelog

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
