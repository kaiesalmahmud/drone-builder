# Changelog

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
