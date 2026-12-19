# Drone Builder

**[Open Drone Builder ↗](https://kaiesalmahmud.github.io/drone-builder/)** · [Your first build](#your-first-build) · [Try the workshop](#try-the-workshop) · [13 interactive lessons](#13-interactive-lessons) · [Full guide](docs/guide.md)

Build a drone in 3D, wire it up and try your first simulated flight. Drone Builder runs in a browser on your phone, tablet or computer. You can start without an account, installation or hardware.

[![A 3D quadcopter with labels for the motors, propellers, flight controller, battery and other parts. Open Drone Builder.](assets/social.png)](https://kaiesalmahmud.github.io/drone-builder/)

## Your first build

Open [Drone Builder](https://kaiesalmahmud.github.io/drone-builder/) and choose **Start with the basics**. You’ll follow the same practice quadcopter from its first parts to a simulated landing.

1. **Basics** — Rotate the drone, tap a part to learn its job and adjust the throttle until the drone hovers.
2. **Practice** — Choose **Start building**. Drag each part to the glowing target or tap to fit it, then match the wires to their sockets.
3. **Setup** — Move the virtual radio sticks and flip the switches. Watch the channel bars respond in the simulated Mission Planner, then practice sensor calibration and bench checks.
4. **Fly** — Follow the on-screen prompts to take off, hover and land.

Return to the start screen in the same browser to pick up where you left off. Choose **Explore independently** to jump straight to a tool.

## Try the workshop

Choose **✦ Practice** above the 3D drone. Here are four things to try in any order.

| Try this | What to do |
| --- | --- |
| **Discover → Find the part** | What spins the propellers? Tap your answer on the drone or choose from the list. **Show me** highlights the part if you get stuck. |
| **Motion → Power** or **Signals** | Follow the moving dot along one route. Pause and step through it, then switch to **Outline** to see the parts more clearly. |
| **Motion → More 3D demonstrations → Balance** | Rotate the sample drone, then slide the camera left or right. Watch the yellow balance point follow the load. **Center** moves the camera back to the middle. |
| **Wire → Explore board** | Compare the ADS-B and Kore carriers. Select **Try a cable** on your board, then tap a port or drag the lead. Choose **Show the port** for a hint. The map groups ports by function. Check your board manual for physical positions. |
| **Setup → Device checks** | Watch simulated readings change as you check the power monitor, sensor setup and motor assignments. |
| **Wire → Diagnose a fault** | Choose a socket and tap **Run test**. Try moving the virtual radio stick to see if the receiver responds. The battery question uses the cell count from your selected design. |

Find your **Part detective** and **Fault detective** badges under **Challenges → Your badges**. They’re saved separately for each design.

## 13 interactive lessons

Open **Lessons** and tap the choices under each illustration to see what changes. Choose **See it in 3D** to explore a sample without editing your drone. Try the **Quick check** for immediate feedback. **How it works** opens the longer explanation, and **Next** names the lesson ahead.

| Lessons | What you can try |
| --- | --- |
| 1–3 · Parts, missions and frames | Turn a quadcopter, add a camera and compare how four, six or eight motors fit on a frame. |
| 4–7 · Propellers, motors and batteries | Compare propeller sizes, change motor speed and see why twice the battery capacity may give less than twice the flight time. |
| 8–10 · Sensors, wiring and balance | Trace power and signals, then move a camera to see how the load shifts between motors. |
| 11–13 · Motor failure, printed mounts and first flight | See what changes when a motor stops, explore vibration and review what to check before a real build. |

Six **sample challenges** let you experiment without changing your saved drone. In the balance challenge, slide the camera until the dot reaches the green zone. The comparison tables marked **on my design** apply your choices to your own build.

## Design your own drone

Open **Explore independently → Examples** to preview a drone in 3D. Choose **Explore independently → Design assistant** to compare builds for your payload and flight-time goal. On a phone, open **Design → Frame** to find the assistant and example drones. The **Build Guide** and **Simulator** tabs are shortened to **Guide** and **Fly** on smaller screens.

| I want to… | Where to go |
| --- | --- |
| Compare batteries | In **Practice → Experiment**, choose **Battery size**, pick a pack and predict the hover time. The new pack uses estimated weight. **Keep this change** clears any measured battery weight. |
| Find a part to swap | In **Practice → Experiment**, choose **Fly longer**, **More lift** or **Less weight**. Compare the before-and-after bars, then keep or discard the preview. |
| Find out which parts I still need | Enter quantities in **Practice → My parts**, then choose **Find builds for my shelf** to compare designs against your inventory. |
| Balance a camera | In **Design → Avionics**, add payload mass and move the load. The yellow dot marks the center of gravity. **Center payload** resets the horizontal position. |
| Practice radio setup again | **Practice → Setup → Virtual radio** lets you try the sticks and assign flight modes. |
| Repair a practice drone | **Practice → Challenges** lets you fix a missing controller, an overloaded drone or blades that are too close together. |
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
