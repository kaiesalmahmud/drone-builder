# Build the lab's drone twin, not another calculator

The lab should build a web-first tool. React with three.js/react-three-fiber handles the 3D builder in any browser. A Rust flight-dynamics core compiles to WebAssembly for instant in-browser flight, and the same core runs natively on the Threadripper next to ArduPilot SITL's JSON backend for firmware-in-the-loop flight. Every propulsion number in it should come from the lab's own KDE Direct dynamometer tables rather than generic motor constants. The data needed to do this is better than expected. KDE publishes full throttle sweeps for all four of the lab's motors, giving current, power, thrust, RPM and torque. It also publishes propeller coefficients (C_T, C_Q) that match those sweeps to within about 6%, so the propulsion model can be built directly from them. The weak points are elsewhere. Frame geometry (motor-mount patterns, arm lengths, battery bays, the D130's bare mass) is missing or contradictory in every source, and the lab must measure it. The lab's own BOM also contains real problems that the tool's design checks should catch on day one:

- The octocopter's prop adapters are the wrong (legacy M3) version.
- A 7215XF-135 + CF215-DP pairing that KDE does not support.
- Motor and ESC currents that exceed continuous ratings at 6S full throttle.
- A Tarot X6 that leaves only about 10 mm between 18.5-inch prop tips.
- A PM07 labelled "14S" that Holybro documents as 2–12S.
- No batteries anywhere in the parts list.

None of the surveyed tools combines a component database, 3D assembly, computed CG and inertia, validated heavy-lift propulsion and SITL export in one tool. eCalc claims only ±15%, while published graybox models reach 2–3%, so a lab tool calibrated on KDE data and its own flight logs can beat the commercial reference outright.

## KDE publishes enough data to drive the propulsion model directly

The propulsion database can be filled almost entirely from manufacturer (high-confidence) sources. The avionics data is mostly high confidence. The frame data is mostly medium or low confidence and has gaps that only a tape measure and a scale can close. Confidence follows the research convention: **H** = manufacturer page or file, **M** = reseller or third-party docs, **L** = inferred or derived here. Anything marked L or GAP must be shown as "unverified" in the tool's UI until someone measures it.

### Motors and ESCs

| Component | Key specs | Mass | Conf. | Source |
|---|---|---|---|---|
| KDE5215XF-330 (octo) | Kv 330, Kt 0.0289 Nm/A, Rm 0.044 Ω, I0 0.7 A@10 V, 62 A / 1835 W cont. (180 s), 4S–8S, 24S22P (11 pole pairs), rotor J 0.631 kg·cm², shaft ф4 (ф8 internal), mount M3/M4 × ф30 and M5 × ф40 | 305 g bare / 360 g with leads | H | [KDE](https://www.kdedirect.com/products/kde5215xf-330) |
| KDE4215XF-465 (mid hex/quad) | Kv 465, Kt 0.0205, Rm 0.052 Ω, I0 0.7 A, 62 A / 1375 W cont., 4S–6S, 24S22P, J 0.302 kg·cm², mount M4/M3 × ф25 and M3/M2.5 × ф32 | 195 / 250 g | H | [KDE](https://www.kdedirect.com/products/kde4215xf-465) |
| KDE2814XF-515 (small quad) | Kv 515, Kt 0.0185, Rm 0.130 Ω, I0 0.3 A, 24 A / 535 W cont., 4S–6S, 12S14P (7 pole pairs), J 0.093 kg·cm², mount M3 × ф25 and M3/M2.5 × ф19 | 95 / 125 g | H | [KDE](https://www.kdedirect.com/products/kde2814xf-515) |
| KDE7215XF-135 (heavy-lift order) | Kv 135, Kt 0.0707, Rm 0.074 Ω, I0 0.5 A, 45 A / 2915 W cont., 6S–14S, 24S22P, J 2.024 kg·cm², ф10 shaft, mount M4 × ф35 and M5/M4 × ф40 | 555 / 640 g | H | [KDE](https://www.kdedirect.com/products/kde7215xf-135) |
| KDE-UAS75HVC | 75 A cont., 130 A / 5 s, 3S–12S LiHV, PWM 50–600 Hz, no BEC, IP56 | 78 / 114 g | H | [KDE](https://www.kdedirect.com/products/kde-uas75hvc) |
| KDE-UAS95HVC | 95 A cont., 165 A / 5 s, 3S–12S LiHV | 78 / 114 g (**suspect**: the page shows exactly the 75HVC's figures; weigh it) | H / L | [KDE](https://www.kdedirect.com/products/kde-uas95hvc) |
| KDEXF-UAS55 | 55 A cont., 95 A / 5 s, 2S–8S LiHV, bare-PCB "XF" style | 32 / 60 g | H | [KDE](https://www.kdedirect.com/products/kdexf-uas55) |
| KDEXF-UAS35 | 35 A cont., 60 A / 5 s, 2S–8S | 24 / 50 g | H | [KDE](https://www.kdedirect.com/products/kdexf-uas35) |
| KDE-UBECUVC | 4S–14S input; 5/6/8/12 V out; 10 A / 120 W cont., 22 A / 5 s | 90 / 110 g | H | [KDE](https://www.kdedirect.com/products/kde-ubecuvc) |

Every motor and ESC rating assumes **at least 5 mph of airflow** over the windings or heatsink. KDE publishes **no peak motor current** and **no DShot, OneShot or telemetry** for the ESCs, so the tool should treat them as PWM-only ([KDE UAS75HVC](https://www.kdedirect.com/products/kde-uas75hvc)).

### Propellers and adapters

The blades are carbon "3K matrix" and sold as matched CW/CCW sets. In current production, KDE has moved the 15.5–21.5 inch blades from **M3 to M4 blade screws**, so they need "-M4" adapters ([KDE CF215-DP](https://www.kdedirect.com/products/kde-cf215-dp)). The table below gives the published coefficients, where C_T = T/(ρn²D⁴) and C_Q = Q/(ρn²D⁵), with n in rev/s and ρ = 1.11 kg/m³ (3500 ft).

| Prop | D × P (in), blades | Blade mass | C_T | C_Q | Adapter required | Conf. / source |
|---|---|---|---|---|---|---|
| CF215-TP | 21.5 × 7.3, 3 | 25.8 g | 0.0971 | 0.00514 | TPA-ML-**M4** | H [curve PDF](https://cdn.shopify.com/s/files/1/0496/8205/files/KDE-CF215-TP_Performance_Curve.pdf) |
| CF185-DP | 18.5 × 6.3, 2 | 18.8 g | 0.0705 | 0.00323 | DPA-ML-**M4** (current blades) | H [curve PDF](https://cdn.shopify.com/s/files/1/0496/8205/files/KDE-CF185-DP_Performance_Curve.pdf) |
| CF125-TP | 12.5 × 4.3, 3 | 10.1 g | ≈0.072–0.074 | ≈0.0038 | TPA-ML (page contradicts itself) | **L**, derived here from the XLSX; no curve PDF exists |
| CF215-DP | 21.5 × 7.3, 2 | 25.8 g | 0.0763 | 0.00359 | DPA-ML-M4 | H [curve PDF](https://cdn.shopify.com/s/files/1/0496/8205/files/KDE-CF215-DP_Performance_Curve.pdf) |
| CF275-DP | 27.5 × 8.9, 2 | 43.2 g | 0.0705 | 0.00326 | DPAHL-ML (33 g) | H [curve PDF](https://cdn.shopify.com/s/files/1/0496/8205/files/KDE-CF275-DP_Performance_Curve.pdf) |

The coefficients reproduce the dynamometer tests to within about 6%. For example, CF275-DP at 4850 RPM predicts 12.4 kg against 12.7 kg measured. They can therefore seed the simulator's rotor model directly ([KDE7215 XLSX](https://cdn.shopify.com/s/files/1/0496/8205/files/KDE7215-135kV_rev2.xlsx)).

The CF125-TP gap was closed by fitting the 2814XF-515 sweep. The top three throttle rows give C_T 0.0717 at 4S and 0.0737 at 6S, and C_Q 0.0039 and 0.0037. The same procedure applied to the lab's other combinations reproduces KDE's published coefficients to within about 2–5%. That agreement validates the fitting method, which the tool should also use to import any thrust-stand CSV.

Rotor mass is adapter mass plus blade mass times blade count. For example, 7215 + CF275-DP = 33 g + 86.4 g = 119.4 g. KDE publishes no blade inertia and no maximum blade RPM. Blade inertia must be estimated (a uniform-rod approximation, m·R²/3 per blade, is an upper bound) or measured with a bifilar pendulum.

### KDE thrust-table highlights for the lab's combinations

All values are at 100% throttle at 3500 ft, from the KDE rev2 XLSX files. KDE's sea-level column is about 9.7% higher for thrust and comes from KDE's own RPM-based calculation. KDE gives no sea-level power figures.

| Motor + prop @ voltage | Max thrust | Current / power | g/W at 50% | Flag |
|---|---|---|---|---|
| 5215-330 + CF215-TP @ 4S | 4457 g | 47.8 A / 803 W | 9.21 | **Only voltage tested with this prop** ([XLSX](https://cdn.shopify.com/s/files/1/0496/8205/files/KDE5215-330kV_rev2.xlsx)) |
| 5215-330 + CF215-DP @ 6S | 7267 g | 68.5 A / 1726 W | 7.88 | Exceeds 62 A motor rating |
| 5215-330 + CF185-TP @ 6S | 5900 g | 52.7 A / 1328 W | 7.27 | KDE's recommended prop; within ratings |
| 4215-465 + CF185-DP @ 4S | 3470 g | 38.8 A / 651 W | 9.28 | Within all ratings ([XLSX](https://cdn.shopify.com/s/files/1/0496/8205/files/KDE4215-465kV_rev2.xlsx)) |
| 4215-465 + CF185-DP @ 6S | 5608 g | 62.6 A / 1576 W | 6.40 | Exceeds the 55 A UAS55 ESC and the motor's 1375 W |
| 2814-515 + CF125-TP @ 4S | 1383 g | 15.0 A / 221 W | 10.22 | Within ratings ([XLSX](https://cdn.shopify.com/s/files/1/0496/8205/files/KDE2814-515kV_rev2.xlsx)) |
| 2814-515 + CF125-TP @ 6S | 2490 g | 25.1 A / 632 W | 6.03 | Marginally exceeds 24 A / 535 W |
| 7215-135 + CF275-DP @ 8S | 7736 g | 37.4 A / 1257 W | 10.04 | Within ratings |
| 7215-135 + CF275-DP @ 12S | 12718 g | 71.9 A / 3626 W | 7.50 | Exceeds 45 A / 2915 W; 12S is the UAS95HVC ceiling |

### Frames and avionics

The avionics are well documented. The **Here4** is ф68 × 16 mm and 60 g with cable, uses an F9P receiver with 1 cm + 1 ppm RTK, and connects over DroneCAN ([CubePilot](https://docs.cubepilot.org/here-4/here-4-manual.md)). The **CubeID** is 25 × 13.75 × 3.5 mm and 10 g, and provides FAA *standard* Remote ID integrated with the flight controller ([CubePilot](https://docs.cubepilot.org/cube-id/cube-id.md)). The **Cube Orange/Orange+** cube is 38.25 × 38.25 × 22.3 mm and sits on a 94.5 × 44.3 × 17.3 mm carrier, takes 4.1–5.7 V and runs ArduPilot or PX4. Its official mass was **not found**; retail figures of about 73–75 g are unverified ([PX4 docs](https://docs.px4.io/main/en/flight_controller/cubepilot_cube_orangeplus.html)). The **Kore carrier** handles up to 12S and **140 A continuous / 280 A surge in still air**, with V/I sensing (BATT_VOLT_MULT 15.3, BATT_AMP_PERVOLT 50); its dimensions and mass are a GAP ([CubePilot Kore](https://docs.cubepilot.org/carrier-boards/kore-carrier-board.md)). The **SiK V3** radio is 23.5 g and draws about 100 mA on transmit ([Holybro](https://holybro.com/products/sik-telemetry-radio-v3)). The **Archer R10 Pro** is 21 g at 3.5–10 V (M) and has been discontinued in favour of the R10+ ([FlyingTech](https://www.flyingtech.co.uk/product/frsky-archer-r10-pro-2-4ghz-10ch-pwm-receiver-with-sbus-fport/)). The Ruko R111 Remote ID module is 13.5 g, but its FAA Declaration of Compliance status is unconfirmed ([Ruko](https://www.ruko.net/blogs/ruko/introducing-ruko-r111-remote-id-module-enhancing-drone-safety-and-compliance)). The DJI M600 Pro collapsible GPS mount is discontinued and its geometry is unknown ([B&H](https://www.bhphotovideo.com/c/product/1324826-REG/dji_cp_sb_000333_matrice_600_pro_part23_collapsible_gps.html/compatibility)).

| Frame | Published data | Conf. | Critical gaps |
|---|---|---|---|
| Foxtech D130 X8 V2 | 1300 mm; 30 mm × 2 mm CF arms; 12S MTOW 24 kg (6S 20 kg); "7.2 kg no battery" probably **includes the power system** (bare frame likely ~4 kg); Foxtech recommends U8 KV100 + 28" props at 12S ([Foxtech](https://store.foxtech.com/d130-x8-v2-frame)) | H, with a conflict on mass | Arm length, plate dims, motor-mount pattern, KA005B/KA006/KA002 parts, gear spread |
| Tarot X6 | 960 mm, ~2.0 kg, ~9 kg MTOW; arm 392 mm vs 370 mm and gear 320 mm vs 395 mm, depending on reseller ([FlyingTech](https://www.flyingtech.co.uk/product/tarot-x6-960mm-carbon-fibre-foldable-hexacopter-frame)) | M, with conflicts | Arm tube ф, mount pattern, battery bay |
| Tarot X4 | 960 mm, 392 mm / 113 g arms, 1.6 kg, 8 kg MTOW, 395 mm gear ([UnmannedTechShop](https://www.unmannedtechshop.co.uk/products/tarot-x4-heavy-lift-professional-uav-quadcopter-frame)) | M | Arm ф (likely 30 mm, L), mount pattern |
| ZD550 "Pro" (rc-wing) | **No listing found**. The generic ZD550 is 550 mm, ~630 g, with 260 mm gear ([Robocraze](https://robocraze.com/products/lji-zd550-3k-full-carbon-fiber-fpv-foldable-quadcopter-frame-kit)) | M (different product) | Everything; measure the lab's unit |

## The physics core is a solved chain: prop → motor → ESC → battery → 6DOF

The approach to copy is Quan Quan's Flyeval chain, which solves backwards from the required thrust to battery current. Wrap it in a RotorPy-style Newton–Euler model with explicit aerodynamic terms. Replace generic coefficients with KDE table lookups wherever the lab's data exists. The equations are below. Items not re-verified against a primary source are marked (L).

```
PROPELLER (Dai, Quan et al. 2018; KDE PDFs)
  T = C_T · ρ · n² · D⁴        Q = C_Q · ρ · n² · D⁵        P = 2π·n·Q,  n = RPM/60
  ρ(h,T°C) = 273/(273+T) · (1 − 0.0065·h/(273+T))^5.2561 · 1.293
  Default for unknown props: C_T = 0.323·B·φ,  C_M = 0.0432·B²·(0.01 + 0.9·φ²),  φ = atan(P/(πD))
  Forward flight: C_T(J), C_P(J) tables or BEMT, J = V/(nD) (the quadratic model is valid for hover only)

MOTOR (first-order DC model, Quan Eq. 16)
  I = π·Q·Kv·U0 / (30·(U0 − I0·Rm)) + I0
  U = I·Rm + (U0 − I0·Rm)/(Kv·U0) · N          (U0 = 10 V no-load test voltage; effective Rm ≈ 2–3× datasheet)
  η_m = (1 − I·Rm/U)·(1 − I0/I)
  Actuator lag: dω/dt = (ω_cmd − ω)/τ_m          (τ_m ≈ 100–200 ms for 20–30" props, L: identify on stand)
  Thermal (L): C_th·dT/dt = I²Rm + U·I0 − (T − T_amb)/R_th(airflow)

ESC (Quan Eq. 31)
  σ·U_e = U_m + I_m·R_e      I_e = σ·I_m      (σ = duty/throttle; R_e ≪ 0.1 Ω)

BATTERY (Bauersfeld & Scaramuzza graybox, Thevenin 1-RC, per cell)
  U0(E) = 4.2 − 0.1102178·E + 0.0103368·E² − 4.3778e-4·E³
  R0 = max(0.0015778 − 7.7608e-5·P̄_cell + 0.0069498·C_cell, 4.5 mΩ)
  dU_cap/dt = (0.00104846·P_cell − U_cap)/3.3 s
  U_cell = ½·[U0 − U_cap + sqrt((U0 − U_cap)² − 4·R0·P_cell)]
  Sizing mode: t_hover[min] = 0.85·C_b[mAh]/I_b[A]·60/1000;  I_b = Σ I_e + I_avionics(≈0.5 A)
  Pack mass (sizing): m = Wh / 140 Wh/kg (LiPo)

RIGID BODY (RotorPy)
  ẋ = v;  v̇ = (1/m)·R·(f_c + f_a) − g·e3;  Ṙ = R·Ω̂;  Ω̇ = J⁻¹·(m_c + m_a − Ω×JΩ)
  Body drag D_p = −diag(c_Dx,c_Dy,c_Dz)·‖v_a‖·v_a;  rotor drag D_ri = −K·ω_i·v_ai;  flapping m_i = −k_flap·ω_i·(v_ai × b3)
  Ground effect: T_IGE/T_OGE = 1/(1 − (R/4z)²);  wind = mean + Dryden (MIL-HDBK-1797, verify before use)
```

Sources: [Dai et al. 2018](https://ar5iv.labs.arxiv.org/html/1809.02472), [Bauersfeld & Scaramuzza](https://arxiv.org/abs/2109.04741), [RotorPy](https://arxiv.org/pdf/2306.04485), [Sánchez-Cuevas et al.](https://zenodo.org/record/2621464/files/2017-ROBOT-AerodynamicEffectsModelling.pdf).

The battery model is where the tool beats eCalc. The Thevenin fit achieved **1.3% voltage RMSE** and kept endurance within about 10% on commercial drones. The same paper warns that Peukert models fail at multicopter discharge rates ([Bauersfeld & Scaramuzza](https://arxiv.org/abs/2109.04741)). Its coefficients come from small 4S–6S packs, however, and the lab's large 6S–12S packs will need their own fit. Expose all coefficients as per-pack parameters and fit them from logged discharge curves.

**Coaxial losses (D130 X8 and any X8 built from the heavy-lift order).** Torque-balanced coaxial pairs lose **22% efficiency at z/D > 0.25 and 27% at z/D = 0.05** compared with two isolated rotors. The momentum-theory interference factor is k_int ≈ 1.24–1.26 on induced power, and co-rotating pairs are about 4% worse than counter-rotating ones ([Brazinskas et al.](https://www.mdpi.com/2226-4310/3/4/32/htm)). The tool should implement P_pair = k_int·P_ideal(2T) with a default k_int of 1.25, set the lower rotor's C_T to 0.80–0.85 of its isolated value, and expose the loss as an editable parameter. These figures come from 16-inch props; no 21–28 inch coaxial data exists, which makes the D130 a candidate for the lab's own thrust-stand calibration.

**Design checks with thresholds.** eCalc publishes usable traffic-light rules ([eCalc help](https://ecalc.ch/calcinclude/help/xcoptercalchelp.htm)), and the tool should adopt them with heavy-lift adjustments:

| Check | Green | Yellow | Red | Basis |
|---|---|---|---|---|
| Thrust/weight | ≥ 1.8 (heavy-lift target 2.0) | 1.2–1.8 | < 1.2 | eCalc; Quan uses 2.0 |
| Hover throttle (linear) | ≤ 60–65% | 65–80% | > 80% | eCalc |
| Motor/ESC current at max | < 70% of continuous | 70–100% (warn > 85% ESC) | > continuous (bursts < 2 s only) | eCalc; KDE ratings |
| ESC sizing | continuous ≥ 1.2–1.4 × I_max | | | eCalc |
| Specific thrust at hover | ≥ 6 g/W | 4–6 | < 4 | eCalc |
| Battery depth of discharge | ≤ 80% | 80–90% | > 90% | eCalc / Quan 85% |
| Prop tip clearance | D ≤ sin(180°/n)·frame (flat) or sin(360°/n)·frame (coax), with a 5–10% gap (L) | | | eCalc |
| Tip Mach | < 0.5 | 0.5–0.6 | > 0.6 | L, rule of thumb |
| Voltage window | pack within the motor, ESC, Kore/PM and UBEC ranges | | | KDE, CubePilot, Holybro |
| Motor-out | ACAI > 0 and remaining T/W ≥ 1.2 | yaw-degraded recoverable | ACAI = 0 | Du et al. |
| Printed-part HDT margin | ≥ 20 °C above environment | 10–20 °C | < 10 °C | L |

**Motor-out controllability needs the ACAI, not a rank test.** Du, Quan et al. show that controllability under failure requires the gravity wrench to lie inside the attainable-wrench polytope Ω = {B_f·f : 0 ≤ f ≤ K}. They compute the signed distance ρ to its boundary over all 3-column combinations of B_f. A standard PNPNPN hexacopter has an ACAI of 1.4861 when healthy and **0 (uncontrollable) after any single failure**, while the PPNNPN layout survives 4 of 6 failures ([Du et al.](https://ar5iv.labs.arxiv.org/html/1403.5986)). This matters directly for the lab's Tarot X6, which uses ArduPilot's standard Hexa-X motor order. The tool should report "full control" or "yaw-sacrificed recovery only" (the latter is possible on a failed PNPNPN hex when the per-rotor thrust margin is enough, per [arXiv 1307.0276](https://ar5iv.labs.arxiv.org/html/1307.0276)). The X8 coaxial layout keeps the failed rotor's partner on the same arm, so roll and pitch authority survive; yaw authority and the per-rotor thrust margin are the binding constraints there. The tool should compute the mixer as B_f with rows [Σf; −Σf·r·sinφ; Σf·r·cosφ; Σ±k_μ·f], where φ is 45° + 90°k for X4 and X8, 30° + 60°k for X6, and 22.5° + 45°k for a flat octo (L: verify against AP_MotorsMatrix).

**CG and inertia** come from summing component primitives with the parallel-axis theorem: r_cg = Σm_k·r_k/Σm_k and J = Σ[R_k·J_k·R_kᵀ + m_k·(‖d_k‖²·I − d_k·d_kᵀ)]. Motors are cylinders (m·r²/2 about the axis), arms are thin rods (m·L²/12), boxes use m(b² + c²)/12, and meshes use exact polyhedral integrals (next section). A CG offset δ enters the ACAI as G = [mg, m·g·δ_y, −m·g·δ_x, 0], so the tool can show how much control authority a payload hung off-centre removes. No published tolerance for CG offset on heavy-lift craft was found, so the tool should derive the limit from ACAI rather than a fixed percentage. Du et al.'s 1.535 kg hexacopter (J = diag(0.0411, 0.0478, 0.0599) kg·m²) serves as a sanity check for the inertia code.

## Printed parts need orientation-aware materials and a two-tier mass model

The printed-part feature should treat every user part as a mesh with a material, print settings and a build orientation. Mass, CG and inertia then follow from the geometry, and the strength checks use the layer direction. The materials table should store separate XY and Z values. Bambu Lab's data shows Z (interlayer) strength at about **0.90× XY for PLA, 0.68× for PETG HF and 0.64× for PETG-CF**, while MJF PA12 is effectively isotropic at 48 MPa in both directions ([Bambu PETG-CF TDS](https://cdn.shopify.com/s/files/1/0380/5149/files/Bambu_PETG-CF_Technical_Data_Sheet.pdf); [Materialise PA12](https://www.materialise.com/en/industrial/3d-printing-materials/pa12-mjf)).

| Material | ρ (g/cm³) | UTS XY (MPa) | Z/XY | E XY (GPa) | HDT @0.45 MPa | Drone use | Source |
|---|---|---|---|---|---|---|---|
| PLA (PolyLite) | 1.17 | 52.3 | 0.90 (Bambu) | ~2.7 (Bambu bending) | 60 °C | Prototypes only; creeps in sun | [Polymaker](https://wiki.polymaker.com/polymaker-products/polymaker-filaments/technical-data-at-a-glance) |
| PETG (PolyLite) | 1.25 | 50.8 | 0.68 (Bambu HF) | 1.5–1.8 (Prusament) | 78 °C | Minimum for outdoor parts | Polymaker; [Prusament](https://cdn.shopify.com/s/files/1/1745/6181/files/PETG_TechSheet_ENG.pdf) |
| PETG-CF (Bambu) | 1.25 | 59 | 0.64 | 2.46 (Z 1.34) | ~68 °C | Stiff brackets | [Bambu TDS](https://cdn.shopify.com/s/files/1/0380/5149/files/Bambu_PETG-CF_Technical_Data_Sheet.pdf) |
| ASA (Polymaker) | 1.13 | 43.8 | 0.5 default (L) | GAP | 103 °C | Best UV; sun-exposed parts | Polymaker |
| PC (PolyLite) | 1.19 | 69.1 | 0.5 default (L) | GAP | 111 °C | Hot zones | Polymaker |
| PA6-CF20 (annealed) | 1.17 | 109.3 | 0.5 default (L) | GAP | 215 °C | Arm clamps, motor-adjacent parts; moisture-sensitive | Polymaker |
| PA12 MJF | 1.01 | 48 | 1.0 | 1.7 (Z 1.8) | 175 °C | Service-bureau structural parts | [Materialise](https://www.materialise.com/en/industrial/3d-printing-materials/pa12-mjf) |
| Tough 2000 resin | 1.03 | 40.4 | ~1 | 1.8 (TDS inconsistent: 1.235) | 70 °C | Small fixtures | [Formlabs](https://formlabs-media.formlabs.com/datasheets/25011072-TDS-ENUS-0.pdf) |
| TPU 95A | 1.22 | GAP (551% elongation) | — | — | — | Dampers, bumpers | Polymaker |

**Mass from the mesh** uses signed tetrahedra: V = Σ v0·(v1×v2)/6 over a watertight, consistently oriented mesh, with the centroid and inertia tensor from the closed-form polyhedral integrals (Eberly/Tonon) (L, standard method). Infill makes uniform density wrong, so the tool needs two tiers:

- **Tier 1 (live, in the browser):** a shell-plus-infill estimate. Shell volume is the side area times perimeters times line width, plus the top/bottom area times layer count times layer height. The core is the remainder times the infill fraction, less 2–5% voids. Thin 2–4 mm brackets come out at nearly ρ·V regardless of infill.
- **Tier 2 ("exact grams" button):** run a headless slicer on the backend. OrcaSlicer 2.5+ with `--export-statistics` writes per-plate JSON with filament mass and print time ([Printago](https://printago.io/slicer-cli/export-statistics)). PrusaSlicer writes `; total filament used [g]` into G-code comments ([Debian manpage](https://dyn.manpages.debian.org/trixie/prusa-slicer/prusa-slicer.1)).

Tier 2 should feed a correction factor for each material and profile back into Tier 1, because slicer estimates for the same geometry swing from 85.75 g to 148.36 g with perimeter settings alone ([Prusa forum](https://forum.prusa3d.com/forum/prusaslicer/wrong-weight-information-in-sliced-info-and-wish-for-1-more-digit)). Avoid the Bambu Studio CLI for this until its preset handling is fixed: users report it ignores presets and returns `total_used_g: 0.0` ([Bambu forum](https://forum.bambulab.com/t/cli-cannot-apply-external-presets/197842)).

**Strength checks** should be closed-form first, because no mature in-browser FEA library exists. FEAScript's author says no major FEA code has been compiled to WebAssembly with full functionality ([FEAScript](https://github.com/feascript/feascript-core)). The tool should implement these checks (L, standard formulas):

- **Cantilever bending:** σ = F·L·c/I and δ = F·L³/(3EI), applied to GPS masts and payload arms under a 5–10 g inertial load. Use the Z allowable when bending tension crosses the layers.
- **Bolt bearing and tear-out:** σ_b = F/(d·t) and τ = F/(2·e·t), with edge distance e ≥ 2d.
- **Tube-clamp slip:** μ·N·r.
- **Resonance:** f_n = (1/2π)·√(3EI/L³ / (m_tip + 0.24·m_beam)), flagged when within ±20–30% of the rotor or blade-pass frequency. At hover, the octo's CF215-TP at about 2700 RPM gives roughly 45 Hz rotor and 135 Hz blade-pass excitation (L, interpolated).
- **Safety factors:** default SF ≥ 2 on static strength and 3–4 across layers or under creep (L, unsourced practice).

A detailed-analysis tier can mesh with fTetWild and solve with quadratic tetrahedra on the backend, using CalculiX or FreeCAD FEM; linear tets perform poorly ([Schneider et al.](https://arxiv.org/pdf/1903.09332.pdf)).

**Parametric CAD and export.** Use **manifold-3d** (WASM, Apache-2.0) for live parametric templates. It produces guaranteed-manifold booleans, has a `Merge` repair for near-manifold imports, and is used by OpenSCAD, Blender and Godot ([manifold](https://github.com/elalish/manifold)). Templates should be engine-agnostic JSON parameter schemas, so that a backend **build123d/CadQuery** service, or **replicad** (OpenCascade WASM, about 10 MB) in a worker, can regenerate the same part as **STEP** ([replicad](https://npmjs.org/package/replicad)). Export **3MF** as the primary format, since it carries units, colour and material. Writing 3MF needs `three-3mf-exporter` or `@jscadui/3mf-export` plus fflate, because three.js ships only a loader ([three.js](https://threejs.org/docs/pages/ThreeMFLoader.html)). Offer STL as a fallback and STEP only from the B-rep path. The template library should start with:

- a 30 mm tube clamp (bore D + 0.1–0.3 mm, wall 3–5 mm, width ≥ D, ring printed flat in XY);
- a GPS mast replacing the discontinued M600 mount;
- a Kore carrier case (CubePilot publishes [one](https://docs.cubepilot.org/3d-printing/kore-multi-rotor-carrier-board-case.md));
- payload plates, battery trays and landing-foot adapters;
- TPU damper mounts.

Heat-set insert holes follow CNC Kitchen practice: M3 at 3.9–4.0 mm, walls of 1.6–2 mm or more, and blind holes about 1 mm deeper than the insert ([CNC Kitchen](https://www.cnckitchen.com/blog/tipps-amp-tricks-fr-gewindeeinstze-im-3d-druck-3awey)).

## One codebase, two runtimes: browser builder plus workstation SITL farm

The architecture follows from three facts:

- **Browsers cannot open raw UDP sockets**, but ArduPilot SITL's JSON backend speaks UDP.
- **WebGPU on Linux is still incomplete.** Firefox shipped it on Windows and then macOS ARM, with Linux "in progress" ([web.dev](https://web.dev/blog/webgpu-supported-major-browsers)).
- Flight fidelity comes from the force model, not the rigid-body engine.

The stack is therefore WebGL2-first, with the dynamics in one Rust crate that compiles to both WASM and native code:

| Layer | Choice | Why / alternative |
|---|---|---|
| UI / 3D | React + TypeScript + three.js + react-three-fiber v9 + drei; WebGL2 baseline, WebGPU/TSL opt-in "high quality" mode; PBR + HDRI + postprocessing | R3F v10 makes WebGPU the default but is still in beta ([R3F beta.1](https://newreleases.io/project/npm/@react-three/fiber/release/10.0.0-beta.1)); one forum report has WebGPURenderer about 2× slower on CPU on many-mesh scenes. Alternative: Babylon.js 8 with Havok ([Microsoft](https://blogs.windows.com/windowsdeveloper/2025/03/27/announcing-babylon-js-8-0/)) |
| Snapping | Named connectors (`SNAP_` empties in glTF, or JSON) with type and compatibility tags (`tube_30mm_clamp`, `motor_M4x35`, `prop_adapter_M3x20`); three-mesh-bvh raycast plus ghost preview | No open-source drone configurator with documented snapping exists (L, design pattern) |
| Flight dynamics | Custom fixed-step RK4 6DOF in Rust, 1 kHz (≥ SIM_RATE_HZ), in a Web Worker (WASM) or a native thread | MuJoCo has official WASM bindings (`@mujoco/mujoco`, still work in progress) ([README](https://cdn.jsdelivr.net/npm/@mujoco/mujoco@3.9.0/README.md)) |
| Contacts | Rapier WASM for ground, gear and obstacles | Jolt |
| Firmware-in-loop | ArduPilot SITL `--model JSON`, Docker container per user on the Threadripper | Gazebo Harmonic + ardupilot_gazebo as a validation reference ([repo](https://github.com/ArduPilot/ardupilot_gazebo)); PX4 via MAVLink HIL on TCP 4560 ([PX4](https://docs.px4.io/main/en/simulation/)) |
| Backend | FastAPI session manager + WebSocket hub; mavlink2rest or BlueOS mavlink-server for browser MAVLink ([mavlink2rest](https://github.com/patrickelectric/mavlink2rest)); mavp2p/MAVProxy for QGC and Mission Planner | Keep the hot loop out of Python |
| GPU use | Clients render locally; the 2× RTX 5090 run optional Isaac Sim 5.1 + Pegasus (ArduPilot path "experimental") and RL/sysID batches | [Pegasus](https://github.com/PegasusSimulator/PegasusSimulator) |
| Desktop | Plain browser first; Electron if Linux WebKitGTK (Tauri) lacks WebGPU or Gamepad (unverified) | |

**SITL JSON integration** is a small, well-specified protocol ([ArduPilot JSON readme](https://github.com/ArduPilot/ardupilot/blob/master/libraries/SITL/examples/JSON/readme.md); [ArduPilot dev](https://ardupilot.org/dev/docs/sitl-with-JSON.html)).

- **Launch:** `sim_vehicle.py -v ArduCopter -f octaquad --model JSON:127.0.0.1`. The physics backend listens on UDP 9002 and replies to the sender.
- **SITL → physics:** a little-endian binary struct `{uint16 magic=18458; uint16 frame_rate; uint32 frame_count; uint16 pwm[16]}`. Use magic 29569 with 32 channels when `SERVO_32_ENABLE=1`. Use `frame_count` to drop duplicate frames and detect a SITL restart.
- **Physics → SITL:** one compact JSON object per line. The mandatory fields are `timestamp` (absolute seconds), `imu.gyro` (rad/s body), `imu.accel_body` (specific force, m/s²), `position` (NED, m), `velocity` (NED) and either `attitude` or `quaternion`.
- **Battery feed:** send `battery{voltage,current}` from the Thevenin model, so ArduPilot's failsafes see realistic sag.
- **RC input:** the gamepad or the Taranis in USB-joystick mode can go in through `rc{rc_1..rc_12}`.
- **Serialization gotcha:** write the JSON without spaces. `"no_lockstep": true` with a space is parsed as false.
- **Home location:** set it with `SIM_OPOS_*` or `-L`; the JSON lat/lon does not set it.
- **Lockstep:** the default lockstep is deterministic. Keep it for server-side runs, and use `no_lockstep` only in a browser-physics demo mode bridged through a WebSocket relay.

Two details remain unverified and need checking against `SIM_JSON.cpp` and the Python example: whether `accel_body` includes gravity (convention says yes, about −9.81 on z at rest) and the exact struct packing.

**Data model.** Component records are JSON Schema documents. Each has an `id`, `category`, `manufacturer`, `sku`, `url`, `mass_g`, `inertia_kgm2`, `cg_offset_m`, `geometry` (glTF and collision), `connectors[]`, and `electrical` (Kv, Rm, I0, Kt, current and voltage ratings, cooling assumption). It also carries a `performance` table reference with per-row source and conditions (KDE's 3500 ft, 68 °F, and test ESC), and a **per-field provenance object `{value, unit, confidence: H|M|L|measured, source_url, retrieved}`**. That provenance object is what lets the UI grey out unverified numbers.

A build file stores only references and attachments:

```
{schema_version, name, frame_id,
 parts: [{instance_id, component_id, attach: {parent, parent_connector, self_connector, rotation_index}}],
 motor_map: [{motor_number, instance_id, spin: CW|CCW, coax_level: upper|lower}],
 battery, printed_parts: [{mesh, material, orientation, profile}],
 params_overrides}
```

Mass, CG, J, T/W, hover throttle and endurance are always derived, never stored. Printed parts carry the material and print-profile references that both mass tiers use.

**Parameter export** should emit a `.param` file of suggestions, each with a comment explaining how it was derived:

- `FRAME_CLASS` and `FRAME_TYPE`. Quad = 1, Hexa = 2, Octa = 3, OctaQuad = 4 for the X8, with type X = 1 (L: confirm in the Copter parameter reference).
- `MOT_THST_HOVER` from the hover thrust ratio mapped through the thrust curve.
- `MOT_THST_EXPO` fitted from the thrust table using the method of ArduPilot's Thrust Expo WebTool. ArduPilot's default is 0.65 ([ArduPilot](https://ardupilot.org/copter/docs/motor-thrust-scaling.html)). Fits of normalized thrust against KDE's throttle axis span **0.08–0.64** depending on combination and voltage, so a per-build fit matters (L; KDE's throttle axis is the test ESC's command, not ArduPilot's post-`MOT_SPIN` output).
- `MOT_SPIN_ARM` and `MOT_SPIN_MIN`.
- `MOT_BAT_VOLT_MAX` and `MOT_BAT_VOLT_MIN` from the cell count.
- `BATT_CAPACITY`, plus Kore's `BATT_VOLT_MULT 15.3` and `BATT_AMP_PERVOLT 50`.
- `MOT_PWM_TYPE` = normal PWM, because the KDE ESCs document no DShot.
- A throttle-referenced harmonic notch (`INS_HNTCH_MODE` throttle-based, with the base frequency set to the predicted hover rotor rate, RPM/60), because there is no ESC RPM telemetry (L).
- Starting `ATC_*` gains scaled by inertia, with an "autotune required" banner.

The same derived parameters also configure the SITL dynamics and an optional PX4 Gazebo SDF. Hand-authoring the motor constant and inertia is the documented reason heavy custom models "won't take off" or "spin in yaw" ([PX4 Discuss](https://discuss.px4.io/t/heavy-drone-climbs-unresponsively-after-takeoff-in-px4-sitl-gazebo/39412)).

## Calculators lack 3D and simulators lack builders; nobody serves KDE-class heavy-lift

The competitive gap is a clean one:

- **eCalc xcopterCalc**, the de facto standard, has more than 15,000 components and covers coaxial layouts and motor failure, but it claims only **±15%**. It has no independent validation, no 3D, no CG or inertia, and no export. Only a KDE ESC, and no KDE XF motor line, was visible in its database ([eCalc](https://ecalc.ch/xcoptercalc.php)). Users report predictions that are both "very wrong" and "conservative" ([ArduPilot Discourse](https://discuss.ardupilot.org/t/tarot-650-pro-motor-config/34051)).
- **Flyeval** implements Quan's chain for free, but its authors caution that precision "highly depends on the modeling accuracy and parameter precision" ([arXiv 1908.06301](https://arxiv.org/pdf/1908.06301)).
- **KDE's own thrust calculator** uses the right data but is KDE-only and propulsion-only ([Model Aviation](https://www.modelaviation.com/mall-kdethrustcalc)).
- **Vaanfly AI Studio** shows a 3D layout with CG but no inertia ([Vaanfly](https://vaanfly.gitbook.io/vaanfly/platform-services/vaanfly-ai-studio/features)).
- **FPV simulators such as Liftoff** have the best assemble-then-fly UX, but they are closed, FPV-scale and export nothing ([Liftoff](https://www.liftoff-game.com/node/151)).
- **Research simulators** demand hand-authored models. ArduPilot JSON frames don't load default parameters ([ArduPilot Discourse](https://discuss.ardupilot.org/t/why-does-json-replace-the-vehicle-frame-definition-in-sitl-builds/131089)). MATLAB's ArduPilot plant cannot fly custom airframes in SITL ([MathWorks](https://www.mathworks.com/help/uav/ardupilot/ref/custom-multicopter-example.html)). AirSim is archived, Flightmare and RotorS are dormant, and Pegasus is locked to its Isaac Sim version.

The accuracy bar to beat comes from published models. Hwang et al. achieved **2.3% flight-time error** using manufacturer data plus one calibration flight ([Energies 2018](https://www.mdpi.com/1996-1073/11/9/2221/html)), and Bauersfeld reports 2.5% power error. The lab's tool should therefore make validation a first-class feature. That means importing Tyto/RCbenchmark thrust-stand CSVs and ArduPilot DataFlash logs, overlaying predicted against measured current and hover throttle, and refitting C_T, effective Rm, k_int and battery R0 per airframe. That closed loop is the one capability no competitor has, and it turns a design tool into a research instrument.

## The lab's own BOM fails seven checks the tool must automate

Running the lab's parts list through the checks above exposes problems that would otherwise appear on the bench or in the air. Each should become a rule in the compatibility engine.

**1. Wrong prop adapters (M3 → M4 change).** The octocopter BOM pairs CF215-TP blades with **KDE-TPA-ML**, the legacy M3 adapter rated only for CF125-TP to CF185-TP. Current CF215-TP blades are sold as KDE-CF215-TP-M4 and need the **TPA-ML-M4** ([KDE TPA-ML](https://www.kdedirect.com/products/kde-tpa-ml); [KDE CF215-TP](https://www.kdedirect.com/products/kde-cf215-tp)). The mid builds pair CF185-DP with the legacy **DPA-ML**, which fits only older M3-screw blades; current CF185-DP-M4 blades need the DPA-ML-M4 ([KDE CF185-DP](https://www.kdedirect.com/products/kde-cf185-dp)). Someone must check the screw size on the physical blades. The CF125-TP page contradicts itself on adapters, citing both TPA-ML and TPA-ML-M4.

**2. Unsupported 7215XF-135 + CF215-DP pairing.** The heavy-lift order buys eight CF215-DP pairs for the 7215 motors. KDE lists CF215-DP only for the 5215XF and 6213XF. Its DPA-ML-M4 adapter covers motors only up to the KDE6815XF. The 7215's DPAHL-ML adapter takes only CF245-DP to CF305-DP. KDE has **no test data** for the combination ([KDE CF215-DP](https://www.kdedirect.com/products/kde-cf215-dp); [KDE DPAHL-ML](https://www.kdedirect.com/products/kde-dpahl-ml)). The "3rd List" also attaches CF215-DP and CF275-DP props to a 4215XF-465 order, whose maximum is 18.5 inches, which looks like a line-item mix-up with the 7215 order. CF275-DP + DPAHL-ML is the supported 7215 combination.

**3. Current overruns at 6S and above.** 4215 + CF185-DP at 6S full throttle draws **62.6 A against the KDEXF-UAS55's 55 A continuous** rating, and 1576 W against the motor's 1375 W. KDE recommends the UAS55**HVC** for this motor anyway ([KDE 4215](https://www.kdedirect.com/products/kde4215xf-465)). 2814 + CF125-TP at 6S draws 25.1 A / 632 W, just over its 24 A / 535 W rating. 7215 + CF275-DP draws 53.2 A at 10S and 71.9 A at 12S against a **45 A** continuous rating. The octocopter's CF215-TP has data only at 4S: running it at 6S is untested, and the dual-blade version already draws 68.5 A there. The tool should cap `MOT_SPIN_MAX` or the pack voltage, or flag these builds, rather than assume full throttle is safe.

**4. Power distribution is the real bottleneck.** The Kore carrier is rated **140 A continuous / 280 A surge**, in still air. Every large build overruns it at full throttle (L, from the KDE tables):

- The 4S octocopter draws 8 × 47.8 = **382 A** at full throttle, 2.7× the continuous rating.
- A 7215/CF275-DP X8 draws 8 × 37.4 = 299 A even at 8S.
- The 6S hexacopter draws 6 × 62.6 = 376 A.

Hover currents are inside the limit (see the table below), but transient saturation is not. The Kore's ESC pads may let motor current bypass its sense path, but that wiring is not documented, so the lab must confirm it.

**5. PM07 rating mismatch.** The BOM labels the PM07 as "14S", but Holybro's documentation says **2–12S, 90 A continuous, 140 A burst under 60 s**. Its pre-soldered **XT60 is rated only 30 A continuous** ([Holybro PM07](https://docs.holybro.com/power-module-and-pdb/power-module/pm07-quick-start-guide)). The small quad at 6S full throttle draws about 100 A, and at 4S about 60 A. The XT60 must be replaced, and the module's label should be checked for a newer revision.

**6. Prop clearance on the Tarot X6.** For a flat hexacopter, the zero-clearance prop limit is sin(30°) × 960 mm = **480 mm**. The CF185-DP is **469.9 mm**, leaving about 10 mm (2%) between tips (L, using eCalc's formula ([eCalc help](https://ecalc.ch/calcinclude/help/xcoptercalchelp.htm)) and the reseller's wheelbase). The reseller arm-length conflict (392 mm vs 370 mm) makes the real figure uncertain. Measure it before flying. The Tarot X4 (679 mm limit), ZD550 (389 mm against a 317.5 mm prop) and D130 X8 (919 mm coax limit) are fine.

**7. Missing data that only measurement can supply.** The list covers:

- **No batteries appear anywhere in the BOM**, so endurance cannot be computed without the lab's real packs.
- Frame motor-mount patterns, arm lengths and center-plate geometry for all four frames.
- The D130's bare mass: 7.2 kg probably includes the power system, against a likely ~4 kg bare.
- KA005B/KA006/KA002 parts.
- The "Tarot coaxial motor mount" for 30 mm arms. No such Tarot part was found; Tarot's coaxial mounts are 16 mm and 25 mm, and the 25 mm one is discontinued.
- Cube Orange and Kore mass and footprint.
- The UAS95HVC's real mass.
- Prop and adapter inertia.
- The "ZD550 Pro" itself.

There is also a compliance question. The CubeID already provides standard Remote ID, which makes the Ruko broadcast module redundant on Cube builds, and Ruko's FAA DoC status is unconfirmed.

### First-pass build checks

Assumptions (L): avionics plus wiring of about 0.5–1.1 kg; LiPo at 140 Wh/kg; the KDE 3500 ft tables; a coaxial lower-rotor C_T of 0.82×; 85% usable capacity. These numbers show the tool's output format. They are not flight predictions.

| Build | Assumed pack / AUW | Max thrust → T/W | Hover per motor (ESC cmd) | Hover current | Est. hover time | Main flags |
|---|---|---|---|---|---|---|
| Small quad ZD550, 2814/CF125-TP, 4S | 4S 5 Ah / ~2.7 kg | 5.5 kg → 2.0 | ~63% | ~22 A | ~12 min | Hover throttle at the 60–65% limit |
| Same, 6S | 6S 5 Ah / ~3.0 kg | 10.0 kg → 3.4 | ~44% | ~19 A | ~13 min | Full throttle 25.1 A > 24 A; PM07 XT60 |
| Mid quad Tarot X4, 4215/CF185-DP, 6S | 6S 16 Ah / ~6.4 kg | 22.4 kg → 3.5 | ~38% | ~33 A | ~25 min | ESC overrun at full throttle |
| Mid hex Tarot X6, same, 6S | 6S 22 Ah / ~8.5 kg | 33.6 kg → 4.0 | ~34% | ~41 A | ~27 min | 10 mm tip gap; hex not motor-out tolerant |
| Octo D130 X8, 5215/CF215-TP, 4S | 2× 4S 22 Ah / ~14.3 kg | ~32.4 kg → 2.3 | ~56% | ~112 A | ~20 min | Full throttle 382 A vs Kore 140 A; wrong adapter |
| Heavy-lift X8, 7215/CF275-DP, 8S | — / 24 kg (D130 MTOW) | ~56 kg → 2.3 | ~55% | ~83 A | pack-dependent | Within motor ratings at 8S; Kore at full throttle |

Two conclusions follow from the table. First, the mid builds are heavily over-propped at 6S: hover at about 35% throttle sits in the low-efficiency region, where 4S would hover nearer 55–60% at about 8 g/W. The tool's optimizer should surface that trade-off. Second, Foxtech's recommended D130 power system is 12S with about 28-inch props, so the lab's 7215 + CF275-DP order looks like the natural fit for the D130. At 8S it stays within every continuous rating except the Kore's full-throttle limit. Tip Mach stays at or below about 0.52 for all lab combinations at full throttle (CF275-DP at 12S: 0.52; CF215-TP at 4S: 0.35; L).

## Ship the calculator in eight weeks, the twin in a year

The roadmap is ordered so that each phase delivers something useful while de-risking the next. Durations assume one or two graduate developers and are estimates (L).

**Phase 0, data foundation (weeks 1–3).** Write the JSON Schemas. Ingest KDE's XLSX sweeps and curve PDFs automatically, including the C_T/C_Q fitting used above. Enter avionics records with provenance. Run a measurement campaign:

- Weigh every component, including the Cube, Kore, UAS95HVC, D130 bare frame and the lab's batteries.
- Photograph and caliper the frames and mounts.
- Model the frames in CAD as glTF with SNAP_ connectors.
- Check blade screw sizes.

**Phase 1, MVP calculator plus 3D viewer (weeks 4–8).** Build the browser app: a catalog, snapping assembly of the lab's five airframes, computed mass, CG and inertia, the Flyeval-style hover chain on KDE tables, the design-check panel with every rule above, and BOM CSV and `.param` export. This alone catches all seven BOM issues.

**Phase 2, flight in the browser (months 3–4).** Port the Rust 6DOF core to WASM. Add a simple attitude/rate controller with ArduPilot-like mixing, Rapier ground contact, Thevenin battery sag, coaxial interference, ground effect and Dryden wind. Add gamepad and Taranis input with a calibration UI, and replay of ArduPilot logs.

**Phase 3, firmware in the loop (months 4–6).** Build the native dynamics server with the SITL JSON backend, the Docker-per-user session manager, the mavlink2rest bridge, and QGC/Mission Planner access. Validate the exported X4 and X8 models against Gazebo Harmonic + ardupilot_gazebo and against real hover logs. Add ACAI motor-out analysis and injected failures.

**Phase 4, printed parts (months 6–8).** Add the manifold-3d template library, STL/3MF import with repair, the two-tier mass model with OrcaSlicer statistics calibration, the orientation-aware closed-form checks, and STEP export through build123d.

**Phase 5, research-grade fidelity (months 8–12).** Build the validation loop: thrust-stand CSV import (including the lab's own 21–28 inch coaxial measurements), per-airframe parameter refits, and an accuracy dashboard targeting under 5% on hover current and endurance. Add BEMT forward flight, a thermal model, a PX4 HIL adapter and SDF export, optional backend tet-FEA, and optional Isaac Sim/Pegasus perception mode on the RTX 5090s.

## Conclusion

The hard part of this project is not the rendering or the physics. Both are solved problems with mature open tools. The hard part is trustworthy component data. The lab is in an unusually strong position: its propulsion vendor publishes dynamometer-grade data that most of the industry lacks, and its own parts list already shows why a data-driven builder pays off. Undetected adapter mismatches, an unsupported heavy-lift pairing, and a power-distribution board that overruns by 2–3× at full throttle are exactly the errors a builder with provenance-tagged data and automated rules prevents. Making confidence a field on every number, and measurement a first-class workflow, is what separates this from eCalc.

The longer-term payoff is a lab-owned instrument rather than a calculator. With the same Rust core serving the browser, SITL and fitting jobs, every flight log becomes calibration data. Coaxial losses on 21–28 inch props, prop inertia and large-pack battery coefficients, which are unpublished today, become measurable lab outputs. Once validated, those parameters are publishable results in their own right.
