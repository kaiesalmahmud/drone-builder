# Drone Builder

**[Open Drone Builder ↗](https://kaiesalmahmud.github.io/drone-builder/)** · [The course](#the-course) · [Your build plan](#your-build-plan) · [The tools](#the-tools) · [How it is built](#how-it-is-built) · [Full guide](docs/guide.md)

Learn to build and fly a drone, starting from zero. You choose the parts, wire them, test them and take off in a simulator. Then you print a plan for the real build. It runs in a browser on your phone, tablet or computer. There is no account and nothing to install.

[![The course home page: a 3D drone next to a button that starts the first lesson.](assets/course-home.jpg)](https://kaiesalmahmud.github.io/drone-builder/)

## The course

Seven chapters follow the order you would work in. Every lesson asks you to do something, and wrong answers explain themselves. You can skip any lesson and come back.

| Chapter | What you do |
| --- | --- |
| 1. How drones fly | Find the hover point, steer by motor speed, and try to balance a drone by hand |
| 2. Meet the parts | Take a drone apart and follow the power and the signals through it |
| 3. Choose your parts | Design your own drone: job, frame, propeller, motor, battery, speed controllers, electronics |
| 4. Put it together | Learn the safety tools, assemble in the right order, and spot bad work |
| 5. Connect it | Plug every power and signal cable into the drawn boards, and number the motors |
| 6. Test it | First power-up, sensor calibration, radio and failsafe, and a motor test with two hidden faults |
| 7. Fly it | Go or no go, propellers on, then hover and fly your own design in the simulator |

![The signal wiring lesson: cables with their plugs on the left, a Pixhawk 6C and its PWM board drawn to scale, two cables connected and one wrong choice explained.](assets/course-wiring.jpg)

Chapter 5 draws the boards and plugs to scale for the power board in your design: Pixhawk 6C with PM02, Cube on the ADS-B carrier with PM07, or Cube on Kore. Socket positions, pin counts and labels follow the makers' documents. The outlines of the PM02 and the X500 distribution board are estimated from photos.

The starter drone is the [Holybro X500 V2](https://holybro.com/products/x500-v2-kits), a 50 cm teaching kit, for about $1,025 in parts. The tool predicts about 15 minutes of hover with 20% left in the battery. Flown until empty that is about 18 minutes, which matches Holybro's own figure. Three larger frames use KDE Direct parts.

Lessons plot real curves as you change things and show the equation behind them with your own numbers. Each one ends with a link to the tool that continues it.

## Your build plan

**My build plan** turns your design into a parts list with prices, a tool list, a wiring table, the motor order and a checklist from first screw to first flight. Your ticks are saved in the browser, and the page prints cleanly. Prices marked ~ are estimates.

## The tools

**Learn, Design, Analyze, Build and Fly** share one menu, one look and one drone. Change the battery in a lesson and it changes in the simulator. The lessons and the tools run the same physics, so they show the same numbers.

| | |
| --- | --- |
| **Design** | The whole parts catalogue, with every check updated as you choose |
| **Analyze** | Thrust, current, efficiency, battery life, mass and motor failure, plotted for your design against measured data |
| **Build** | Assembly, wiring and bench tests, step by step for your own parts |
| **Fly** | A flight simulator with live telemetry, wind, motor failures and training drills |

Every part, chart and check links to the lesson that explains it.

![The Analyze view: thrust and current curves for one motor, with the hover point and the limits marked.](assets/analyze.jpg)

[![Tarot X6 hexacopter in Drone Builder with the battery strapped on top, electronics between two frame plates and a payload suspended between the skids.](assets/frame-x6.png)](https://kaiesalmahmud.github.io/drone-builder/workbench.html)

## Inside the frame

Every build uses **two main plates with one electronics bay between them**, inspired by a custom Tarot X6 hexacopter. Drag the drone around to a side view and look for three landmarks.

| Where to look | What you’ll see |
| --- | --- |
| On top | The upper plate doubles as the battery deck. Two straps hold the pack in place. |
| Between the plates | The flight controller sits near the center. The speed controllers surround it, one for each motor. |
| Below the lower plate | An open cradle carries the payload between the landing skids. You can add a separate printed payload plate. |

**Try it in 3D.** In **Design**, open **More views → Explode** and slowly move the slider to separate the parts. Slide it back, then open **Avionics → Payload** and choose **Try a 300 g payload** on an empty build. Watch the load appear below the frame.

The balance calculation uses the modeled component positions. Plate spacing and mounting locations are approximate. Check the fit on your own frame before building.

## Try the workshop

Choose **Practice bench** in the toolbar. Start with **Discover** to learn the parts or **Motion** to see them work together.

| Try this | What to do |
| --- | --- |
| **Discover → Find the part** | What spins the propellers? Tap your answer on the drone or choose from the list. **Show me** highlights the part if you get stuck. |
| **Motion → Power** or **Signals** | Follow the moving dot along one route. Pause and step through it, then switch to **Outline** to see the parts more clearly. |
| **Motion → More 3D demonstrations → Balance** | Rotate the sample drone, then slide the camera left or right. Watch the orange balance point follow the load. **Center** moves the camera back to the middle. |

## Practice wiring and setup

The starter drone uses **Pixhawk 6C + PM02**. The battery feeds the PM02 power module, which measures voltage and current, and a distribution board shares the power between the speed controllers. Motor signals go through a small PWM board, then along one ten-wire cable to **I/O PWM OUT**.

The larger example drones use a Cube flight controller. Under **Design → Power**, choose how to carry it:

- **Kore** holds the Cube and distributes battery power on one board.
- **ADS-B + PM07** puts the Cube on the ADS-B carrier. A separate **PM07** board distributes power and measures battery voltage and current.

### Check weight, price and clearance

The parts list counts the controller once. The Cube and Kore prices are [SpektreWorks catalog estimates in USD](https://spektreworks.com/product-category/autopilots/).

| Power setup | Controller | Power board |
| --- | --- | --- |
| Pixhawk 6C + PM02 | Pixhawk 6C · 59.3 g · estimated $340 | PM02 and distribution board · estimated 35 g · estimated $50 |
| Kore | [Cube Orange+ module](https://www.airbot-systems.com/produit/cube-orange-imu-v8/?lang=en) · 33 g · $277.83 | [Kore without Cube](https://docs.spektreworks.com/carrier_board_v1_3_1/) · 79 g · $369.90 |
| ADS-B + PM07 | Cube and ADS-B carrier set · estimated 75 g · $400 | PM07 · 40.3 g · estimated $44 |

The 3D view and inertia calculations share approximate power board dimensions. Weigh your own parts for an accurate build estimate.

In **Design → Avionics**, try a 300 g payload or type its weight in grams. Drag **Down ↔ Up** (Offset Y in Advanced controls) to adjust height. The two readouts show the gap above the payload and its clearance from the ground with the drone resting on its skids. New designs start with 10 mm below the mount. If the load overlaps the mount or touches the ground, tap the suggested correction to change height while keeping the other two offsets. This check covers vertical clearance only.

### Connect the Kore board

With Kore in your design, open **Practice bench → Wire**. Hold the board with **MAIN PWR** at the bottom and the orange Cube’s arrow pointing up. The practice view follows the [Kore v1.3.1 layout](https://docs.spektreworks.com/carrier_board_v1_3_1/) with extra space around the touch targets.

1. Tap the outlined port. **Show me where** zooms in without making the connection. Tap the enlarged port or choose **Full board** to zoom out. The first connection is the battery, on the two flat **MAIN PWR** pads.
2. Choose **Next connection**. For motor signals, tap the corner connector and choose the numbered **MAIN** row in the enlarged side view. A wrong row gives a hint so you can retry.
3. For connections away from the board, use **Connect** or **Confirm**. The exercise groups repeated power leads and motor phase leads.
4. Tap a green port to see what’s connected. Each match saves immediately in this browser. Use **Undo** before advancing to retry the current connection.

**Diagram** lets you practice matching connectors. If you miss one, **Show on board** highlights the location. Open **Reference** to inspect any connection, then choose **Resume wiring** to return to your step. The ADS-B carrier uses the diagram and the separate board explorer. The Pixhawk 6C uses the diagram, and its board is drawn in chapter 5 of the course.

The wiring sheet lists the battery sensor settings for Kore v1.3.1 with a Cube Orange+, from the [maker's manual](https://docs.spektreworks.com/carrier_board_v1_3_1/). An older [v1.3 board](https://docs.spektreworks.com/carrier_board_v1_3/) needs `BATT_AMP_PERVLT` 50 and `BATT_AMP_OFFSET` 0.45 instead of 69 and 0.38.

These are teaching diagrams. Check the board revision, labels, output assignments and pin order against the hardware manual before using real equipment.

### Recognize the carrier boards

Choose **Explore board** to see the base that holds the orange Cube flight controller. With a Cube in your design, find the board marked **yours**. With a Pixhawk 6C, both boards are previews. Use **↑ Front** and **Rear ↓** to orient yourself, then choose **Zoom +** for a closer look or **Fit** to see the whole board.

| ADS-B carrier | Kore carrier |
| --- | --- |
| ![ADS-B carrier with the receiver input highlighted at the left end of the rear connector strip](assets/board-adsb.png) | ![Kore carrier with the PPM receiver input highlighted near the lower right corner](assets/board-kore.png) |
| Find **RCIN** on the rear strip below the two power sockets. | Find **PPM** below **SBUS** on the right. Look for the gold battery pads along the bottom. |

Switch boards to compare the same connector on both layouts. The other board is a preview. Choose **Return to my board** to practice with your own cables.

### Can you find the socket without labels?

1. Choose **Try a cable**. Look at the plug shape and count its contacts.
2. Choose **Hide labels**. Drag the plug to a socket or tap your guess.
3. Missed it? Choose **Show the port**. The right socket stays outlined in yellow as you scroll or zoom. Tap it to connect the cable.
4. Follow the cable on the board. Open **Why this port?** to learn what the connection does, then choose **Next cable**.

The counter shows how many cables you’ve matched. Reopen **Explore board** in the same browser with the same design to pick up where you left off. After the last match, choose **Finish practice** to return to wiring. You can reopen the board and choose **Play again** to reset the cable count.

Choose **Compare with hardware** to see the reference for each drawing. The app enlarges spacing for touch and uses illustrative wire colors. Verify the board revision and pin order in the manufacturer’s manual before connecting hardware.

**Try a fault.** Choose **Back to wiring → Diagnose a fault**. In the radio test, pick an input and move the virtual stick. Does the channel bar follow? Try another input and compare. Find earned badges under **Challenges → Your badges**.

### Try Mission Planner and the radio

Open **Practice bench → Setup**. Both exercises run in the browser, and a check mark shows which ones you’ve finished for this design.

| Exercise | What to try |
| --- | --- |
| **Virtual radio** | Move both sticks through their full range, watch the channel bars and assign flight modes to a switch. |
| **Device checks** | Compare the displayed voltage with a simulated meter. If your design includes a Here4 GPS, find its port in your wiring plan and watch for **Here4 found**. |

The final **Motor mapping** question uses an example where the output number and motor number differ. Pick the motor you think will spin, then look for the highlighted motor on the simulated screen. Your wiring plan stays the same.

Use the numbered menu to jump between the nine setup steps. Open **Real hardware instructions** within a step for the full procedure and manufacturer references.

## 13 in-depth topics

These go further than the course and use your own design. Open **More → In-depth topics** and tap the choices under each illustration to see what changes. Choose **See it in 3D** to explore a sample without editing your drone. Try the **Quick check** for immediate feedback. **How it works** opens the longer explanation, and **Next** names the lesson ahead.

| Topics | What you can try |
| --- | --- |
| 1–3 · Parts, missions and frames | Turn a quadcopter, add a camera and compare how four, six or eight motors fit on a frame. |
| 4–7 · Propellers, motors and batteries | Compare propeller sizes, change motor speed and see why twice the battery capacity may give less than twice the flight time. |
| 8–10 · Sensors, wiring and balance | Trace power and signals, then move a camera to see how the load shifts between motors. |
| 11–13 · Motor failure, printed mounts and first flight | See what changes when a motor stops, explore vibration and review what to check before a real build. |

Six **sample challenges** let you experiment without changing your saved drone. In the balance challenge, slide the camera until the dot reaches the green zone. The comparison tables marked **on my design** apply your choices to your own build.

## Design your own drone

Open **More → Gallery** to preview a drone in 3D. Choose **Design assistant** in the toolbar to compare builds for your payload and flight-time goal. On a phone, open **Design → Frame** to find the assistant and example drones.

| I want to… | Where to go |
| --- | --- |
| Compare batteries | In **Practice bench → Experiment**, choose **Battery size**, pick a pack and predict the hover time. The new pack uses estimated weight. **Keep this change** clears any measured battery weight. |
| Find a part to swap | In **Practice bench → Experiment**, choose **Fly longer**, **More lift** or **Less weight**. Compare the bars before keeping a change. If no single swap improves the result and passes all checks, try another goal. |
| Find out which parts I still need | Enter quantities in **Practice bench → My parts**, then choose **Find builds for my shelf** to compare designs against your inventory. |
| Balance a payload | In **Design → Avionics**, move **Offset X** to shift the load sideways. Watch the orange dot marking the center of gravity. **Center payload** brings the load back to the middle without changing its height. |
| Repair a practice drone | **Practice bench → Challenges** lets you fix a missing controller, an overloaded drone or blades that are too close together. |
| Fly my design | In **Fly**, use **Simple view** and **Beginner** mode, then choose **Try a guided hover**. If a check blocks it, select **Fix in Design**. |
| Prepare for a real build | **Build** creates a parts list, wiring sheet and step-by-step checklist for your design. |

## Save or share your design

Your design and progress are saved in the current browser. Share links transfer a copy of the design only. To move a design from your phone to a computer, choose **More → Copy share link** and open the link on the other device. Anyone with the link can open it.

For a backup that includes imported 3D models, use **More → Save build (.json)**. Restore it with **More → Open build**. Share links omit imported models.

> [!IMPORTANT]
> The workshop and flight simulator are for practice. The virtual radio cannot configure or calibrate real hardware. Flight times and suggested settings are estimates. Check the documentation for your exact parts and firmware, and remove the propellers before bench testing.

## How it is built

Two static pages share one engine, and there is no build step. GitHub Pages serves the repository as it is.

- `index.html` and `course/` are the course, written with [Preact](https://preactjs.com) and [htm](https://github.com/developit/htm).
- `workbench.html` and `js/` are the workbench, plus the physics, 3D models and flight simulator that both pages use.
- `vendor/` holds the libraries and fonts, so the site loads nothing from other servers.

Run `node tools/serve.mjs` to preview and `npm test` to run the tests. To add a lesson, add an entry to a file in `course/lessons/`. After adding a module, run `node tools/site.mjs`.

## Feedback and contributions

[Report a problem or suggest an improvement](https://github.com/kaiesalmahmud/drone-builder/issues/new/choose). For a display or controls issue, include your device, browser and the step where it happened. To correct a part specification, include the manufacturer’s datasheet.

To share a design with the community, choose **More → Gallery → Submit your design**.

Developers can [run the app locally](docs/guide.md#run-locally), [run the tests](docs/guide.md#tests) or [explore the models and data sources](docs/guide.md#models-and-where-the-numbers-come-from). Please run `node tools/test.mjs` before opening a pull request.

## License

[MIT](LICENSE) covers the code. [CC BY 4.0](LICENSE-DATA.md) covers the component data, missions, lessons, community files and documentation. Manufacturer specifications and KDE Direct test measurements are excluded from both licenses. The bundled three.js, Preact (MIT) and htm (Apache 2.0) libraries and the Barlow font (OFL 1.1) are © their authors, with their licenses in `vendor/`.
