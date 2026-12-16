# Research behind the tool

Two research reports, written before and during development. They cite their sources inline.

* [custom-drone-builder-simulator.md](custom-drone-builder-simulator.md): the physics, data sources, accuracy targets and checks behind every number in the app, plus a review of the parts list the example drones are built from.
* [ux-and-public-launch.md](ux-and-public-launch.md): how to keep the interface simple for beginners while keeping the details one click away, and what a public launch needs.

The reports suggest an architecture (React, a Rust/WebAssembly flight core) that the app did not end up using. It is plain JavaScript modules with no build step. Their findings on physics, data and user experience are what the app implements; `docs/REVIEW.md` records how.
