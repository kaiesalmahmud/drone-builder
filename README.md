# Drone Builder

**[Open Drone Builder ↗](https://kaiesalmahmud.github.io/drone-builder/)** · [Your first build](#your-first-build) · [13 interactive lessons](#13-interactive-lessons) · [Full guide](docs/guide.md)

Build a drone in 3D, wire it up and try your first simulated flight. Drone Builder runs in a browser on your phone, tablet or computer. You can start without an account, installation or hardware.

[![A 3D quadcopter with labels for the motors, propellers, flight controller, battery and other parts. Open Drone Builder.](assets/social.png)](https://kaiesalmahmud.github.io/drone-builder/)

## Your first build

Open [Drone Builder](https://kaiesalmahmud.github.io/drone-builder/) and choose **Start with the basics**. You’ll follow the same practice quadcopter from its first parts to a simulated landing.

1. **Basics** — Rotate the drone, tap a part to learn its job and adjust the throttle until the drone hovers.
2. **Practice** — Choose **Start building**. Drag each part to the glowing target or tap to fit it, then match the wires to their sockets.
3. **Setup** — Move the virtual radio sticks and flip the switches. Watch the channel bars respond in the simulated Mission Planner, then practice sensor calibration and bench checks.
4. **Fly** — Follow the on-screen prompts to take off, hover and land.

Return to the start screen in the same browser to pick up where you left off. Choose **Explore independently** to jump straight to a tool.

## See how the drone works

- **Practice → Motion** shows where power and signals travel. Try **Roll**, **Pitch** or **Yaw**, then pause and step through the motion. Use **Outline** for a clearer view of the parts.
- **Practice → Wire** lets you tap or drag a lead to a socket. Choose **Test connection** for feedback or **Diagnose a fault** to troubleshoot a simulated problem.
- **Practice → Discover → Find the part** challenges you to identify components on the 3D drone.

## 13 interactive lessons

Open **Lessons** and tap the choices under each illustration to see what changes. Choose **See it in 3D** to explore a sample without editing your drone. Try the **Quick check** for immediate feedback. **How it works** opens the longer explanation, and **Next** names the lesson ahead.

| Lessons | What you can try |
| --- | --- |
| 1–3 · Parts, missions and frames | Turn a quadcopter, add a camera and compare how four, six or eight motors fit on a frame. |
| 4–7 · Propellers, motors and batteries | Compare propeller sizes, change motor speed and see why twice the battery capacity may give less than twice the flight time. |
| 8–10 · Sensors, wiring and balance | Trace power and signals, then move a camera to see how the load shifts between motors. |
| 11–13 · Motor failure, printed mounts and first flight | See what changes when a motor stops, explore vibration and review what to check before a real build. |

Six **sample challenges** let you change one part or setting at a time without changing your saved drone. The comparison tables marked **on my design** apply your choices to your own build.

## Design your own drone

Open **Explore independently → Examples** to preview a drone in 3D. Choose **Explore independently → Design assistant** to compare builds for your payload and flight-time goal. On a phone, tap **Design** to find the assistant and example drones. The **Build Guide** and **Simulator** tabs are shortened to **Guide** and **Fly** on smaller screens.

| I want to… | Where to go |
| --- | --- |
| See how a bigger battery affects flight time | **Practice → Experiment → Fly longer** compares one change at a time and previews an option that passes the design checks, when available. |
| Find out which parts I still need | **Practice → My parts** compares your inventory with your design. |
| Balance a camera | In **Design → Avionics**, add payload mass and move the load. The yellow dot marks the center of gravity. **Center payload** resets the horizontal position. |
| Practice radio setup again | **Practice → Setup → Practice with a virtual radio** lets you try the sticks and assign flight modes. |
| Troubleshoot a fault | **Practice → Challenges** gives you a practice drone to repair. |
| Fly my design | In **Simulator**, use **Simple view** and **Beginner** mode, then choose **Try a guided hover**. If a check blocks it, select **Fix in Design**. |
| Prepare for a real build | **Build Guide** creates a parts list, wiring sheet and step-by-step checklist for your design. |

## Save or share your design

Your design and progress are saved in the current browser. Share links transfer a copy of the design only. To move a design from your phone to a computer, choose **File → Copy share link** and open the link on the other device. Anyone with the link can open it.

For a backup that includes imported 3D models, use **File → Save build (.json)**. Restore it with **File → Open build**. Share links omit imported models.

> [!IMPORTANT]
> The workshop and flight simulator are for practice. The virtual radio cannot configure or calibrate real hardware. Flight times and suggested settings are estimates. Check the documentation for your exact parts and firmware, and remove the propellers before bench testing.

## Feedback and contributions

[Report a problem or suggest an improvement](https://github.com/kaiesalmahmud/drone-builder/issues/new/choose). For a display or controls issue, include your device, browser and the step where it happened. To correct a part specification, include the manufacturer’s datasheet.

To share a design with the community, choose **File → Gallery → Submit your design**.

Developers can [run the app locally](docs/guide.md#run-locally), [run the tests](docs/guide.md#tests) or [explore the models and data sources](docs/guide.md#models-and-where-the-numbers-come-from). Please run `node tools/test.mjs` before opening a pull request.

## License

[MIT](LICENSE) covers the code. [CC BY 4.0](LICENSE-DATA.md) covers the component data, missions, lessons, community files and documentation. Manufacturer specifications and KDE Direct test measurements are excluded from both licenses. The bundled three.js library is © its authors and distributed under MIT.
