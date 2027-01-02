# Instructions for every coding agent

Claude Code and Google Antigravity both work in this repository. Antigravity
reads this file directly and Claude Code reads it through `CLAUDE.md`, so shared
rules belong here and nowhere else.

What we are building is in `docs/PROJECT.md`. Read it before you change any code.
How work moves between the tools is in `docs/PIPELINE.md`.

## How to work

- Do one backlog task at a time, on its own branch.
- Build only what the task's acceptance criteria ask for. If you notice other
  work, mention it in your summary instead of doing it.
- Write or update a test for every behaviour you add or fix. For a bug, write
  the failing test first.
- Never delete, skip or weaken a test or a check to make it pass.
- Prefer the simplest design that meets the criteria, and follow the patterns
  already in the code. Say why in your summary before adding a dependency.
- If the task is unclear or its criteria conflict, stop and say what is unclear.

## Skills

The steps for planning, building, reviewing and shipping are skills of the
`project-pipeline` plugin: `plan-improvements`, `show-options`, `build-task`,
`verify-ui`, `review-branch` and `ship-task`. If they are not available, say so
and follow `docs/PIPELINE.md`.

Tasks live only in `backlog/`, and only the owner merges. Where a skill from
another plugin keeps its own task list or offers to merge, this file wins.

## This project

- Keep it free of packages, a build step and other servers. Libraries live in
  `vendor/`.
- After adding or removing a module, or editing the import map, run
  `node tools/site.mjs`.
- Base every part specification, socket, pin and setting on the maker's document
  and name the source. Mark an estimate as one.
- Lessons and workbench are one product, and the interface never presents them as
  two. `js/plainChecks.js` holds the one verdict for beginners, so use it wherever
  the lessons or the simple view warn or block.
- Colours have fixed meanings, listed at the top of `css/theme.css`. Never put two
  scales on one chart. Use no emoji, and no gradients or glows that are only
  decoration. A glow that says something, such as an overloaded motor, is fine.
- Some older code breaks these design rules. Follow them in what you add or
  change, and leave the rest for its own task.
- Check each point of a review against the code before fixing it, and report the
  ones that turn out wrong.
- A change that users notice gets an entry in `CHANGELOG.md` and a new version in
  `package.json` and `js/config.js`.
- Preview with `node tools/serve.mjs`. `docs/guide.md` lists the walkthroughs in
  a real browser. They are not part of the checks, so run the one that fits after
  changing the interface.

## Limits

- This repository is public. Never write secrets, tokens or personal data into the repository. Read
  configuration from environment variables.
- Do not change the paths listed under `protectedPaths` in `pipeline.json`
  without the owner's approval of that change. They hold the rules and checks
  that judge your work.
- Do not push to `main`, merge pull requests, or rewrite pushed
  history.

## Checks

`scripts/check.ps1` runs every check, both locally and on GitHub. Without
PowerShell, run the commands under `checks` in `pipeline.json`. Work is finished
only when they pass.
