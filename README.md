# Drone Builder

**[Open Drone Builder ↗](https://kaiesalmahmud.github.io/drone-builder/)** · [Your first build](#your-first-build) · [Inside the frame](#inside-the-frame) · [Wiring and setup](#practice-wiring-and-setup) · [Compare boards](#recognize-the-carrier-boards) · [13 interactive lessons](#13-interactive-lessons) · [Full guide](docs/guide.md)

Build a drone in 3D, wire it up and try your first simulated flight. Drone Builder runs in a browser on your phone, tablet or computer. You can start without an account, installation or hardware.

[![Tarot X6 hexacopter in Drone Builder with the battery strapped on top, electronics between two frame plates and a payload suspended between the skids.](assets/frame-x6.png)](https://kaiesalmahmud.github.io/drone-builder/)

## Your first build

Open [Drone Builder](https://kaiesalmahmud.github.io/drone-builder/) and choose **Start with the basics**. You’ll follow the same practice quadcopter from its first parts to a simulated landing.

1. **Basics** — Rotate the drone, tap a part to learn its job and adjust the throttle until the drone hovers.
2. **Practice** — Choose **Start building**. Drag each part to the glowing target or tap to fit it, then match the wires to their sockets.
3. **Setup** — Move the virtual radio sticks and flip the switches. Watch the channel bars respond in the simulated Mission Planner, then practice sensor calibration and bench checks.
4. **Fly** — Follow the on-screen prompts to take off, hover and land.

Return to the start screen in the same browser to pick up where you left off. Choose **Explore independently** to jump straight to a tool.

## Inside the frame

Every build uses **two main plates with one electronics bay between them**, inspired by a custom Tarot X6 hexacopter. Drag the drone around to a side view and look for three landmarks.

| Where to look | What you’ll see |
| --- | --- |
| On top | The upper plate doubles as the battery deck. Two straps hold the pack in place. |
| Between the plates | The flight controller sits near the center. The speed controllers surround it, one for each motor. |
| Below the lower plate | An open cradle carries the payload between the landing skids. You can add a separate printed payload plate. |

**Try it in 3D.** In **Design**, open **View → Explode** and slowly move the slider to separate the parts. Slide it back, then open **Avionics → Payload** and choose **Try a 300 g payload** on an empty build. Watch the load appear below the frame.

The balance calculation uses the modeled component positions. Plate spacing and mounting locations are approximate. Check the fit on your own frame before building.

## Try the workshop

Choose **✦ Practice** above the 3D drone. Start with **Discover** to learn the parts or **Motion** to see them work together.

| Try this | What to do |
| --- | --- |
| **Discover → Find the part** | What spins the propellers? Tap your answer on the drone or choose from the list. **Show me** highlights the part if you get stuck. |
| **Motion → Power** or **Signals** | Follow the moving dot along one route. Pause and step through it, then switch to **Outline** to see the parts more clearly. |
| **Motion → More 3D demonstrations → Balance** | Rotate the sample drone, then slide the camera left or right. Watch the yellow balance point follow the load. **Center** moves the camera back to the middle. |

## Practice wiring and setup

New builds use **Kore**. This board holds the Cube flight controller and distributes battery power. Under **Design → Power**, you can also choose **ADS-B + PM07**. In that setup the Cube sits on the ADS-B carrier, and a separate **PM07** board distributes power and measures battery voltage and current.

### Check weight, price and clearance

The parts list counts the controller once. Prices are [SpektreWorks catalog estimates in USD](https://spektreworks.com/product-category/autopilots/).

| Power setup | Controller | Power board |
| --- | --- | --- |
| Kore | [Cube Orange+ module](https://www.airbot-systems.com/produit/cube-orange-imu-v8/?lang=en) · 33 g · $277.83 | [Kore without Cube](https://docs.spektreworks.com/carrier_board_v1_3_1/) · 79 g · $369.90 |
| ADS-B + PM07 | Cube and ADS-B carrier set · estimated 75 g · $400 | PM07 · 40.3 g · estimated $44 |

The 3D view and inertia calculations share approximate power board dimensions. Weigh your own parts for an accurate build estimate.

In **Design → Avionics**, try a 300 g payload or type its weight in grams. Drag **Down ↔ Up** (Offset Y in Advanced controls) to adjust height. The two readouts show the gap above the payload and its clearance from the ground with the drone resting on its skids. New designs start with 10 mm below the mount. If the load overlaps the mount or touches the ground, tap the suggested correction to change height while keeping the other two offsets. This check covers vertical clearance only.

### Connect the Kore board

Open **✦ Practice → Wire**. Hold the board with **MAIN PWR** at the bottom and the orange Cube’s arrow pointing up. The practice view follows the [Kore v1.3.1 layout](https://docs.spektreworks.com/carrier_board_v1_3_1/) with extra space around the touch targets.

1. Tap the outlined port. **Show me where** zooms in without making the connection. Tap the enlarged port or choose **Full board** to zoom out. The first connection is the battery, on the two flat **MAIN PWR** pads.
2. Choose **Next connection**. For motor signals, tap the corner connector and choose the numbered **MAIN** row in the enlarged side view. A wrong row gives a hint so you can retry.
3. For connections away from the board, use **Connect** or **Confirm**. The exercise groups repeated power leads and motor phase leads.
4. Tap a green port to see what’s connected. Each match saves immediately in this browser. Use **Undo** before advancing to retry the current connection.

**Diagram** lets you practice matching connectors. If you miss one, **Show on board** highlights the location. Open **Reference** to inspect any connection, then choose **Resume wiring** to return to your step. The ADS-B carrier uses the diagram and the separate board explorer.

These are teaching diagrams. Check the board revision, labels, output assignments and pin order against the hardware manual before using real equipment.

### Recognize the carrier boards

Choose **Explore board** to see the base that holds the orange Cube flight controller. Find the board marked **yours**. Use **↑ Front** and **Rear ↓** to orient yourself, then choose **Zoom +** for a closer look or **Fit** to see the whole board.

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

Open **✦ Practice → Setup**. Both exercises run in the browser, and a check mark shows which ones you’ve finished for this design.

| Exercise | What to try |
| --- | --- |
| **Virtual radio** | Move both sticks through their full range, watch the channel bars and assign flight modes to a switch. |
| **Device checks** | Compare the displayed voltage with a simulated meter. If your design includes a Here4 GPS, find its port in your wiring plan and watch for **Here4 found**. |

The final **Motor mapping** question uses an example where the output number and motor number differ. Pick the motor you think will spin, then look for the highlighted motor on the simulated screen. Your wiring plan stays the same.

Use the numbered menu to jump between the nine setup steps. Open **Real hardware instructions** within a step for the full procedure and manufacturer references.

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
| Find a part to swap | In **Practice → Experiment**, choose **Fly longer**, **More lift** or **Less weight**. Compare the bars before keeping a change. If no single swap improves the result and passes all checks, try another goal. |
| Find out which parts I still need | Enter quantities in **Practice → My parts**, then choose **Find builds for my shelf** to compare designs against your inventory. |
| Balance a payload | In **Design → Avionics**, move **Offset X** to shift the load sideways. Watch the yellow dot marking the center of gravity. **Center payload** brings the load back to the middle without changing its height. |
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
