# Design review: learning, UX and visuals (v2)

The v1 tool was reviewed against a new goal: **teach people to build custom drones from scratch**. It should explain what components are needed and why, and what the trade-offs between components and designs are, while staying a capable engineering tool.

The review method:
* Walked every mode at 1600×950 and 1366×768 in headless Chrome.
* Read every panel as a newcomer would.
* Audited the code paths for each interaction.

## Findings

### Learning (the biggest gap)
| # | Finding | Severity |
|---|---|---|
| L1 | The tool assumed expertise. Nowhere did it say what a part does, why it is needed or how to choose it. | High |
| L2 | There was no path from a requirement to a design. Users had to start from a lab preset. | High |
| L3 | Trade-offs were invisible. Changing a part updated the numbers, but users could not see the alternatives side by side or what changed. | High |
| L4 | Checks said *what* was wrong, not *why it matters* or *how to fix it*. | High |
| L5 | Jargon (Kv, C rating, ACAI, g/W, DoD, MTOW, disc loading) was unexplained. | Medium |
| L6 | The physics behind the key lessons (big props are efficient, battery returns diminish) was not shown. | Medium |
| L7 | There was no overall answer to "will this fly?". | Medium |

### UX
| # | Finding | Fix |
|---|---|---|
| U1 | The left tabs wrapped onto two rows. | One-row icon tabs. |
| U2 | There was no starting point, and "— load a lab build —" was confusing. | Welcome screen (course / mission / builder / lab drones with live stats). |
| U3 | The 3D model filled only about a third of the viewport. | Aspect-aware framing. |
| U4 | Metric subtitles wrapped, and the right column overflowed when the chart tabs were wide. | `minmax(0,1fr)` grid, ellipsis. |
| U5 | Chart legends collided with marker labels and wrapped over each other. | Measured multi-row legend below the plot; markers right-aligned. |
| U6 | The checks list was long and flat. | Issues-first filter, expandable cards, one-click fixes, "Show me" jumps to the setting and highlights the part. |
| U7 | Clicking parts in 3D only opened a web link. | Clicking now opens the component guide; hover shows the part's role. |
| U8 | The chart drawer was fixed-height. | Collapsible. |
| U9 | Unverified values were underlined in red, which looked like errors. | Amber dotted underline. |

### Visuals
* The viewport and page used flat black backgrounds. They now use soft radial gradients.
* Metrics carried no sense of a good range. Gauges now show target bands (T/W, hover throttle, AUW vs MTOW, flight time vs mission).
* Changes left no trace. Delta chips now show what the last edit changed.

## What was built
* **Learn mode**: a 13-lesson course (wiring lesson added in v2.1) worked on the user's live build.
  * Lessons: anatomy, mission, frame & layout, props, motors, battery, ESC & power, avionics, balance, redundancy, printed parts, verify & fly.
  * Each lesson highlights its parts in 3D (others ghosted), with callout labels and an exploded view for the anatomy lesson.
  * Each lesson opens a matching teaching chart and an "experiment" table that swaps one part.
  * Each lesson ends with takeaways and a quiz with explanations. Progress is saved.
* **Component guide** (`js/learn/content.js`), reached from "Why?" buttons, 3D clicks, callouts and checks.
  * For every slot: role, need level, why it matters, how to choose, a trade-off table, common mistakes.
  * Plus a live comparison of the alternatives on the current build.
* **Design assistant** (`js/learn/engine.js`):
  * Takes payload, flight time, max size and redundancy requirements.
  * Searches every lab frame × KDE-tested motor/prop/voltage × battery size, sizes the ESCs, and keeps only builds that pass every check.
  * Returns labelled picks (longest flight, cheapest meeting target, motor-out tolerant, most margin), each with a generated explanation.
  * Runs in about 2–4 s, with early termination on pack-size sweeps.
* **Teaching charts**: system diagram (power vs signal flow), prop comparison (g/W curves at your hover thrust), prop-size physics (momentum theory vs your build), battery-size sweep (diminishing returns, 65% hover and MTOW limits), mass share, motor failure, and the sweep trade-off frontier.
* **Checks that teach**: why it matters, how to fix, and one-click fixes (adapter, ESC sizing, valid cell count, DoD, centre payload, PPNNPN, Remote ID).
* **Verdict banner, gauges, deltas, cost estimate** (list prices + ~$0.80/Wh battery estimate).
* **Glossary tooltips** on any dotted-underlined term.

## Known limits / next ideas
* The assistant uses lab parts only, and treats an overloaded Kore as fixable with a separate PDB, with a flag on the pick.
* Cost is approximate: battery prices are estimated, and some parts have no list price.
* Possible next steps: an "explain this number" drill-down per metric, a printable course certificate or summary, and a multi-user classroom mode.

## v2.1: wiring and connections
The tool had no port-level connection data. It now has:
* A wiring planner (`js/wiring.js`) and a wiring sheet: diagram, connection table, motor-output table, order of work, wiring checks, port reference and ArduPilot parameters.
* Sources: the Kore carrier manual (ports, payload connectors, JP1/JP2, sense parameters), ArduPilot docs (Cube Orange pin tables), ArduPilot source (CubeOrange `hwdef` serial order and `AP_MotorsMatrix` motor order), KDE product pages (lead gauges, bullets, 12 in DC lead limit, no BEC) and Holybro/PX4 pages.

Fixes found while checking:
* Kore `BATT_AMP_PERVOLT` was 50; the manual gives 69. Added `BATT_VOLT_PIN 2`, `BATT_CURR_PIN 3` and `BATT_AMP_OFFSET 0.38`.
* The motor order was marked "as recalled". It has now been checked against ArduPilot source for Quad X, Hexa X, Octa X and OctaQuad X, and all four match.
* The PPNNPN hex pattern does not match stock ArduPilot Hexa X. This is now flagged, and the course mentions it.
* The UAS95HVC mass is now confirmed (114 g with leads).

Open items to verify on the hardware:
* Kore RC/SBUS input location.
* PM07 sense scaling (18.182 / 36.364 from PX4 docs).
* Whether KDE opto-isolated ESCs need 5 V on the signal lead (Kore JP1).
* CubeID Remote ID parameters (DID_*).
* UAS35 lead gauges.

## v3: simplification pass (from the UX research report)
Done (quick-win tier):
* Fewer default metrics; metric → chart drill-down.
* Problems-only checks with a passed count; checks clamped to 2 lines until opened.
* Chart drawer closed by default in Build, with a per-mode preference.
* View overflow menu; grouped File menu with an Export submenu.
* Hash share links with a sanitiser; first-visit 3D navigation hint.
* "Estimate only" disclaimer on the verdict.
* Subpath deployment verified.

Next (medium tier in the report):
* Inspector side sheet with formula and live values.
* Mission-graded thresholds.
* Parts filtered to compatible options.
* Guided 4-step build.
* Sim assist presets and gamepad support.
* Responsive single-pane layout below 1280 px.
* Lessons as constrained puzzles; predict-then-fly.

Publishing checklist: see the report's launch table (licence files, data licence and sources, privacy/terms pages, OG tags, lazy-loading sim and exporters, WebGL fallback, accessibility pass).

## v3.1: medium tier done
* Inspector side sheet
* Purpose-graded thresholds
* Compatible-only pickers
* Guided 4-step build
* Sim assist presets and gamepad buttons
* Responsive single-pane and overlay layout

Remaining from the report:
* Lessons as constrained puzzles; predict-then-fly; mission cards with multi-axis scoring; crash replay.
* Command palette (Ctrl+K); click-a-part navigation everywhere.
* Gallery and challenge JSON.
* The launch checklist.

## v3.2: deep review fixes (2026-12-15)
Bugs fixed (all reproduced in headless Chrome first, then re-verified):
* **Copy share link never worked.** The app's undo object `history` shadowed `window.history`, so `history.replaceState` threw. The link is now copied without touching the address bar, with a copy box when the clipboard is unavailable (plain-http LAN).
* **Undo after a slider drag did nothing.** The undo point was captured after the live drag had already changed the build. It is now captured when the drag starts.
* **Reloading after opening a link replaced your work.** `#b=` and `#preset` stayed in the URL, so every reload re-applied them over the saved build. They now open once and the URL is cleared.
* **Space/arrow keys were swallowed in every mode.** Keyboard users could not press buttons with Space. These keys are now only captured in Fly mode.
* The metric inspector stayed open over Fly mode, and re-opening it on every edit stole the chart tab. Both fixed; scroll position is kept.
* **Build files bypassed the sanitiser** (XSS and crash risk once public). Every build that enters the app (file, saved, link, preset, suggestion) now goes through `sanitizeBuild`. Printed parts with unknown templates are dropped; missing or out-of-range parameters fall back to the template limits; imported mesh data is validated. Hover tooltips are escaped.
* The sanitiser dropped the measured battery mass and the wind direction from share links.
* A large imported STL silently stopped all saving (localStorage quota). Saves are now compact; on quota, the build is saved without mesh data and the user is told once.
* A corrupt saved build now falls back to the default instead of leaving the app unusable. A WebGL or data-load failure shows a message instead of an endless loading screen.

Small screens:
* Below 840 px, parts/lessons, results and charts open as bottom sheets, one at a time. The 3D view shifts up (`camera.setViewOffset`) so the drone stays visible above the sheet. Learn mode, the guided build, "Change it" and clicking a part open the right sheet automatically.
* The top bar no longer wraps or overflows at any width from 400 to 1600 px.
* The welcome screen stacks on phones; touch devices get touch navigation hints.

Accessibility and launch:
* Visible keyboard focus ring; `prefers-reduced-motion` respected (props don't spin, transitions off); accessible names on icon buttons; focus moves to the inspector's close button.
* Minified three.js (same r170 build, verified byte-identical source): 266 → 171 KB gzipped.
* Meta description, Open Graph/Twitter tags and `assets/social.png` (1200×630). `og:image`/`og:url` need absolute URLs, so they are left commented in `index.html` until the site address is known.
* New `tests/share.test.js` (23 assertions: round trips, hostile input, optional fields, meshes).

Not changed on purpose: the lab presets still fail the prop-adapter check. That is the research finding (legacy M3 adapters with current M4 blades), and someone needs to check the physical blades.

## v3.3: the "make it fun" tier (2026-12-15)
Implemented from the UX report's larger tier: mission cards with multi-axis comparison, predict-then-fly, crash replay with "what went wrong", first-time milestones, lessons as constrained puzzles, command palette, and touch flight controls. The checks test now asserts real outcomes (it used to only print).

Design notes:
* Mission comparison uses a dot strip, not a histogram. The lab inventory only allows 2 to 19 designs per brief (motor full-throttle current and C-rating limits rule most out), and a dot per design stays honest at small counts. A C-rating autofix was added because 25C packs were the most common blocker.
* Milestones fire after the fact and are never announced in advance (Deci, Koestner & Ryan: informational feedback raises interest; expected rewards lower it).
* "Clean design" fires only when the user's own edit turns a failing build into a passing one, so loading the passing small quad doesn't award it.

Still open from the report at the time: a gallery and monthly challenge from static JSON; juice (animated deltas, prop-wash particles, motor sound); and the 5+5 novice/engineer task test before launch. The first two are done in v3.4.

## v3.4: drills, juice, sharing, gallery, launch plumbing (2026-12-15)
Built from what remained of the UX report's roadmap and launch checklist. Every item below was checked in headless Chrome with no console errors. Seven Node suites pass, two of them new: `drills.test.js` and `site.test.js`.

* **Flight drills:** hover box, circuit, figure eight, precision landing. Pure rule logic (`js/sim/drills.js`) is tested with synthetic flights, plus a real FlightSim Loiter run (small quad: hover box done in 8.9 s, 43 mAh). The result card reports battery used and runs per pack, tying the pilot's run back to the design.
* **Juice**, each piece driven by a sim quantity:
  * prop wash at induced velocity;
  * motor sound at blade-pass frequency, muted by default;
  * heat glow from current versus rating, with a 6 s thermal lag in flight;
  * animated metric deltas with a ghost tick at the previous value. These are skipped during slider drags.
  * Reduced motion turns all of it off.
* **Sharing:** links and gallery opens stash the visitor's own build, with a persistent "Back to my build" banner. Previously the visitor's build was only one undo away and was lost on reload. New 1200×630 PNG share card.
* **Gallery:** lab drones, computed reference designs (labelled "Computed", and "meets its brief" when only a power-board note remains), and moderated community designs (empty by design; the report warned against seeded activity).
* **Monthly challenges:**
  * `community/challenges.json` is validated on load; bad metrics and operators are dropped and values clamped.
  * Altitude and temperature reach the physics: ρ = 0.948 at 2,500 m and −5 °C. The brief text was corrected from "25% thinner air" to the computed 21%.
  * The generator now warns when a brief is impossible. It caught the first draft of "Budget mapper" ($2,600, 20 min), which no combination of lab parts meets; the brief was loosened to 15 min for $2,450.
* **Launch:**
  * About, privacy and credits dialog with "Clear my data".
  * Strict CSP in `_headers` (importmap hash), verified with `tools/serve.mjs` across all modes with no violations.
  * modulepreload for 54 modules; JSON-LD.
  * Idle rendering: 0 frames after 30 s without input; drawing resumes on the next input.
  * WebGL context loss: pauses with a message; restore rebuilds the environment map and the model.
  * Props-off and untested-print notes on exports; GitHub issue forms for gallery submissions and wrong specs, prefilled from the app when `js/config.js` has a repo.

Bug found on the way: the verdict card printed a stray "null" whenever a build had cautions but no blocking issue, because DOM `append()` turns null into text. A paren-matching scan found no other call with the same pattern.

Not done (needs the owner): code and data licences, absolute `og:` URLs, the repo URL in `js/config.js`, and the 5+5 user test.
