# Project

- **Goal:** Teach people with no experience to design, build, test and fly a drone.
- **Users:** Beginners, on a phone, tablet or computer. People who already know
  drones use the design, analysis and simulator tools.
- **Must have:**
  - A course from the first idea to the first flight, where every lesson asks for
    an action and explains wrong answers
  - One design shared by the lessons, the tools and the simulator
  - The same physics, numbers and verdict wherever a value is shown
  - A build plan with parts, prices, wiring and a checklist
- **Not doing:** Accounts, a server, configuring real hardware.
- **Stack:** Plain JavaScript modules, with Preact, htm and three.js kept in
  `vendor/`. No packages to install and no build step. GitHub Pages serves the
  `main` branch as it is, so a merge is a release.
- **Quality bar:** Correct and safe advice first, because people wire real
  batteries with it. Then easy to understand for a beginner. Then how it looks.
  This order is a guess from the code and the README.

`README.md` describes the features, `docs/guide.md` the code, the tests and the
data sources, and `docs/REVIEW.md` what was reviewed and why things changed.

## Services

None. The site loads nothing from other servers. `_headers` holds a strict content
security policy, which the local preview applies and GitHub Pages ignores.
