# Drone Builder

**[Open Drone Builder ↗](https://kaiesalmahmud.github.io/drone-builder/)** · [Your first build](#your-first-build) · [Read the full guide](docs/guide.md)

Learn how a drone works by building one in 3D. Pick parts, practice wiring, calibrate a virtual radio and try your first hover. All you need is a browser on your phone, tablet or computer. No account, installation or drone required.

[![A 3D quadcopter with labels for the motors, propellers, flight controller, battery and other parts. Open Drone Builder.](assets/social.png)](https://kaiesalmahmud.github.io/drone-builder/)

## Your first build

Choose **Start with the basics**. One guided path takes you through **Basics → Practice → Setup → Fly**. Turn the drone, try the throttle and explore its parts. Then choose **Start building** to assemble the same quadcopter, match wires, practice setup and land.

Use **Home** to resume on this device. **Explore independently** opens the full menu. Experiments, part markings, tools and repairs are optional activities in the workbench step menu. Practice leaves your design and hardware checklist alone.

### Explore at your own pace

1. **Drone basics.** Replay the introduction from **Explore independently**. Try adjusting the throttle until the drone stops climbing and holds its height.
2. **Meet the parts.** Open **Practice → Discover** and spread the drone apart. Tap a motor to see what it does, where it sits and what connects to it.
3. **Put it together.** In **Practice → Build**, drag each part to the glowing target or tap to fit it. Switch to **Wire** to match cables to sockets. Each option explains its job. If you get stuck, choose **Show me**.
4. **Practice radio setup.** Choose **Practice → Setup → Practice with a virtual radio**. Move both sticks and flip the switches. Watch the channel bars respond on the simulated Mission Planner screen, then assign and verify three flight modes.
5. **Try a guided hover.** Open **Simulator** under **Explore independently**. The first available guided hover in Simple view skips the prediction prompt. In Simple view, choose Beginner mode, then select **Try a guided hover**. If a check blocks guided hover, choose **Fix in Design** to see what needs attention.

## What would you like to try next?

| Question | Where to go |
| --- | --- |
| Will a bigger battery keep me in the air longer? | **Practice → Experiment** compares the extra energy with the extra weight. |
| What can I build with the parts I own? | **Practice → My parts** lets you enter quantities and see what’s missing. |
| Can my drone carry a camera? | **Design assistant** suggests builds for your payload and flight-time goal. On a phone, tap **Design** to find it. |
| Where should I mount the camera? | In **Design → Avionics**, add payload mass and move the load. The yellow dot shows the center of gravity. **Center payload** resets its horizontal position. |
| How do I troubleshoot a drone? | **Practice → Challenges** lets you fix faults on a practice drone while keeping your own design. |
| How do I prepare for a real build? | **Build guide** creates a parts list, wiring sheet and step-by-step checklist for your design. |
| Can I learn the theory as I go? | **Lessons** has 13 interactive diagrams and quick checks. Six sample challenges let you experiment while keeping your design unchanged. |

## Save or share your design

The app keeps your progress in the current browser. To move a design from your phone to a computer, choose **File → Copy share link** and open the link on the other device. Anyone with the link can open a copy of the design.

For a backup that includes imported 3D models, use **File → Save build (.json)**. Restore it with **File → Open build**. Share links omit imported models.

> [!IMPORTANT]
> The workshop and flight simulator are for practice. The virtual radio cannot configure or calibrate real hardware. Flight times and suggested settings are estimates. Check the documentation for your exact parts and firmware, and remove the propellers before bench testing.

## Feedback and contributions

[Report a problem or suggest an improvement](https://github.com/kaiesalmahmud/drone-builder/issues/new/choose). For a display or controls issue, include your device, browser and the step where it happened. To correct a part specification, include the manufacturer’s datasheet.

To share a design with the community, choose **File → Gallery → Submit your design**.

Developers can [run the app locally](docs/guide.md#run-locally), [run the tests](docs/guide.md#tests) or [explore the models and data sources](docs/guide.md#models-and-where-the-numbers-come-from). Please run `node tools/test.mjs` before opening a pull request.

## License

[MIT](LICENSE) covers the code. [CC BY 4.0](LICENSE-DATA.md) covers the component data, missions, lessons, community files and documentation. Manufacturer specifications and KDE Direct test measurements are excluded from both licenses. The bundled three.js library is © its authors and distributed under MIT.
