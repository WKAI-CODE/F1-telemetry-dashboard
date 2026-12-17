# Race replay panel

## Run on Windows

In the VS Code project terminal:

```powershell
git pull --ff-only
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-dev.ps1
```

Stop an old development server with Ctrl+C before starting it again. The launcher checks/applies the stricter database control-quality constraints automatically without changing recorded rows; no re-import is needed. Enter the PostgreSQL password locally, then open http://127.0.0.1:8000/replay.html and refresh with Ctrl+F5. The existing database import is sufficient. No new runtime installation is required. Keep any local learning edits if Git reports a conflict.

Lap Lab (`public/index.html`, `public/assets/app.js`, `public/assets/style.css`) is the separate, redesigned one-lap inspector. **Data check** opens it. `/replay.html?lap=31` opens a selected lap.

## Controls and layout

- Play/Pause, restart, timeline seeking, lap jumps and both Hamilton pit jumps share one replay clock. Space toggles playback outside form controls/dialogs.
- Default replay speed is 1×; 2×, 3×, 5×, 10× and 20× remain available.
- During the lap-2 grid wait, an amber explanation says why the cars stop: a standing start after the wet Safety Car laps. It changes to a brief green launch/lap-3 explanation when racing begins, then clears shortly after the last opening pit starter rejoins. Active caution messages take precedence. See [opening-start-context.md](opening-start-context.md) for evidence and timing limits.
- The default opening and Restart start at 0:00. All 22 map dots wait for one shared signal at about 5.5 seconds, then launch together in a clearly labelled **SYNCHRONIZED OPENING · SIMULATED** map presentation. It blends back to recorded map timing by 2:00. Telemetry, positions, lap/sector timing and the UTC origin remain unchanged. **Grid launch** jumps to the later recorded restart at 390.083 s. Initial Play waits for field preparation, with independent retry available for a failed map.
- The wider timing tower shows an **INTERVAL** to the car immediately ahead: P2–P1, P3–P2, etc. The first car shows LEADER. Choose **TO LEADER** for the overall gap.
- **Expand** opens a timing table with position, original grid, places gained/lost, current lap, last completed lap, interval, leader gap, same-lap time difference against the car ahead and state. Positive lap Δ means the lap was slower. Missing/stale timing stays unavailable.
- Weather has a dedicated, larger **CIRCUIT CONDITIONS** strip below the driver header.
- **NAMES** toggles team-coloured acronym circles/smaller plain dots. Hover a marker or focus a tower row to identify a car. Hamilton remains selected for detailed telemetry.
- **Expand** keeps the current playback state and updates live; its own Play/Pause/Replay again button shares the main transport action. **Data notes** pauses playback. Close or Escape dismisses either dialog. **Full screen** expands the page where supported.

Desktop windows at least 1000 CSS pixels wide and 640 high fit the critical readings and controls in one viewport. The existing tower dimensions are preserved while row spacing/fonts scale to show all 22 drivers without internal scrolling. The expanded timing window also fits all 22 rows across the tested desktop sizes. On smaller windows the content scrolls while the playback dock stays visible. Expand **Lap / pit jumps** for secondary controls.

## Recorded values and calculated display

During the race, Hamilton’s speed, RPM, gear, throttle and binary brake are recorded samples, fresh for at most 1.5 seconds. Missing controls remain unavailable. Neutral gear is N. No future telemetry value is displayed early. Grid-change arrows use original starting positions and recorded timing positions; positive/green means places gained. Non-finishes stay explicit. Hamilton’s header also shows grid → current/finish. Wing state, health and other unavailable systems are omitted. The speed dial covers 0–400 km/h; RPM lights are a generic display, not manufacturer shift guidance. The stylised car is an illustration; see [car-art.md](car-art.md).

All 22 drivers have recorded positions and approximate map locations. Only Hamilton has detailed telemetry. Final classification is applied per finisher at its own approximate final-lap crossing; before then, recorded position events remain in force. Temporary duplicate ranks are retained during asynchronous timing updates.

### Rolling sectors

At a new lap, S1 starts counting from zero. S2 and S3 retain their previous-lap splits. At the S1 crossing, S1 locks to its recorded split and S2 starts at zero. At S2, S2 locks and S3 starts at zero. At lap completion S3 locks and the sequence restarts with S1.

Each card identifies RUNNING or the source lap/quality of its completed value. Running counters use the shared replay clock and sector-event boundaries, so they are calculated display times. Completed sector durations remain recorded where supplied. Lap 1 S1 is provider-only. Lap 2 S3 is unavailable; its calculated remainder appears only after lap completion. Seeking recomputes the same state without revealing future splits.

### Intervals and lap comparison

The packaged timing snapshot adds 21,448 interval observations and 1,145 lap rows. Intervals and leader gaps come from OpenF1, rather than distances between map dots. The latest past observation is held for at most 30 seconds. Its inferred preceding/leading driver must still match the displayed order; otherwise the gap is unavailable until a matching update arrives. A string such as +1 LAP stays a lap gap, not a number of seconds.

Last lap only uses a completed lap boundary at or before the replay clock. Lap Δ subtracts the car-ahead’s time for that same numbered lap, provided both have completed it. This pace comparison differs from the running interval. Final-lap boundaries use provider date_start plus lap_duration and are approximate UTC alignment. Hamilton keeps the reviewed database finish. Source details are in [data/README.md](../data/README.md).

## Map movement and retirement

The outline uses reference lap 10. Racing movement follows distance along the closed circuit and wraps start/finish without cutting corners. A bounded local fit reduces timestamp/coordinate jitter over ±1.1 seconds, limits correction to 2.5% of map extent and respects pit joins, missing segments and stationary plateaux. Raw source arrays are unchanged.

Retained map samples have 34 shared gaps of 1.5–1.98 seconds. The map now interpolates across valid gaps up to 2.5 seconds, preventing the previous blink. Telemetry keeps its stricter 1.5-second rule. Longer gaps briefly retain a dim, dashed last-known marker with a LOCATION FEED HOLD tooltip, for at most ten seconds; no long missing path is invented. Positions far from both circuit and pit route are invalid.

Lawson’s corrupt opening trace is reviewed separately. His captured speed profile reconstructs the initial departure and later approach to an illustrative grid position, holding still during recorded zero speed and blending into usable locations. This is labelled calculated in the notes and review, not precise GPS. See [motion-review.md](motion-review.md).

Marker size follows available map height as well as width. Road markers are slightly larger (normal radius 8–12px plus selected/hover emphasis); pit markers retain 72% of road size, shrink gradually and return to normal after exit. Driver acronyms stay centred on calculated locations; genuine clusters can overlap. Hamilton/hovered markers draw on top. NAMES reduces clutter without moving cars.

Confirmed final DNF results gate retrospective retirement display estimates. At the terminal stationary trace the dot stops. After an eight-second stationary confirmation, it waits until recorded SC/VSC is active, then shrinks and fades over six replay seconds before disappearing as the tower shows DNF. If no matching caution exists, the dot remains stopped rather than inventing a recovery. Temporary grid/pit waits never become DNF. Rewinding restores earlier states. These are display stages, not official retirement timestamps.

## Pit route and status

The dashed blue Sepang lane follows a paddock-side schematic outside Turn 15 and above the main straight, with curved connectors. It avoids S1/S3 and the grandstand area between the racing straights. It is not a surveyed lane. The operator reference is the [Daily Safety Briefing](https://www.sepangcircuit.com/media/wysiwyg/pdf/Daily_Safety_Briefing.pdf), slides 03 and 06.

Each visit’s recorded distance progression is fitted onto the same route, preserving stops and continuous joins. Short service plateaux align to the team’s researched pit box without changing timestamps. For the five lap-2 visits held across the grid restart, the longer stationary plateau is aligned to an ordered pit-exit queue, not treated as a garage stop. Visits without an observed stop are not given an invented service pause. The FIA allocation and mapping method are documented in [pit-order-2026.md](pit-order-2026.md). Hamilton’s reviewed entry/exit timestamps control IN PIT and tyre changes. Other drivers use documented approximate API pit windows. OUT PIT lasts eight replay seconds after exit. Tyre age is reported lap-end usage, not measured wear; used sets retain previous usage. The tyre card reports compound, not individual-wheel measurements.

## Race status and weather

328 recorded race-control messages drive track clear, local yellow, SC, VSC, return/ending, red and chequered states. A return announcement does not clear an SC before its release. Pit-exit green lights, local clears and driver-specific flags do not clear global cautions. Marshal zones differ from the three timing sectors. SC/VSC has a prominent map banner, amber outline and clickable timeline bands. This indicates race control, not a physical safety-car GPS position. Position changes can reflect pit cycles, problems or authorised unlapping; see [safety-car-review.md](safety-car-review.md).

Weather uses 254 recorded observations: track/air temperature °C, wind speed m/s, pressure mbar and humidity %. Only the latest past sample is used, for at most 180 seconds. Hover for observation time, age and wind direction. During Hamilton’s return, weather stays at his recorded finish value. No database import or live browser API call is needed.

## Independent simulated finish returns

Every classified finisher continues racing until its own final-lap boundary. Verstappen finishes around 6435.360 seconds, Hamilton at 6440.147, and Perez at 6464.588. Hamilton finishing does not trigger another driver’s slowdown. The additional retained location tail covers the later finishers.

Each of the 19 finishers starts a separate, explicitly SIMULATED return from its own final mapped position. It eases from its preceding pace into a car-specific 98–126-second circuit return, then returns at a simulated 80 km/h pit limit and decelerates to a team-assigned schematic parking spot. Durations and paths after finish are illustration choices. Each driver number selects a fixed duration and smooth pace modulation; no random values are regenerated while seeking. All profiles move forwards, preserve continuous joins and can produce passing between cars. The official final order is never derived from their post-race map positions. Team order follows the official pit allocation; exact spatial spacing and teammate parking offsets are schematic. No lap 56 or extra recorded stop is added. DNF cars stay excluded.

A blue **COOLDOWN LAP · SIMULATED** map banner and blue driver strip distinguish the extension. The lap slot shows COOLDOWN / PIT RETURN / PARKED instead of 55/55, and its clock shows cooldown elapsed time. Sector cards and the reported-lap card explicitly say FINAL RACE LAP. The final classification locks after the last finisher crosses, and a footer explains that cooldown map order does not change results.

After Hamilton’s own finish, his instruments switch to a blue SIMULATED TELEMETRY state. Speed, RPM, gear, throttle, brake and the blue speed trace are generated for his return; tyre age and race results stay fixed. Other cars can still be racing. The tower then follows each car through COOLDOWN, IN PIT and PARKED. Playback waits for the last returning finisher, supports pause/seek/speed changes and shows Replay again at the final endpoint.

## Simulated battery

During the race, the visible SIMULATED battery starts at 65%. It recovers 1.4 percentage points/second under recorded braking at at least 40 km/h, deploys at 2.8 points/second with no braking, throttle at least 85% and speed at least 100 km/h, preserves a 15% reserve and caps at 100%. Missing controls and gaps freeze it. Seeking is deterministic. This is not measured Ferrari ERS capacity or deployment.

During cooldown, a separate illustration samples every 0.25 replay seconds. Road speed starts from the return-motion pace, with a final eight-second taper toward pit entry; pit speed is capped at 80 km/h. The same speed profile drives the map distance and instruments; both slow to 80 km/h on the approach and ease to a stop at the assigned box. Pit duration follows that distance and limit (about 10.7–42.0 seconds across this field), rather than a fixed short duration. Values remain simulated and the map scale is schematic, not measured post-race speed. Gears, RPM and lighter pedal inputs follow that speed and its change. Braking recovers 0.50 percentage points/second; coasting/light throttle recovers 0.16 points/second above 20 km/h. Recovery stops at at most 22 extra points, with a 98% ceiling unless already higher. It never reduces an already-full starting value. There is no forced full recharge. On this replay, the finish value of about 15% reaches about 37%. At parking, speed/RPM/throttle become zero, gear becomes N and charging stops. Pause, seeking and replay speed use the same deterministic replay-time model. Recorded arrays and the race battery calculation are unchanged.

## Files and validation

| File | Purpose |
|---|---|
| public/replay.html | Panel structure and timing/notes dialogs |
| public/assets/replay-layout.css | Screen layout, tower, weather, dialogs |
| public/assets/replay.mjs | Browser playback and drawing |
| public/assets/replay-cooldown-telemetry.mjs | Explicitly simulated return instruments and partial battery recovery |
| public/assets/replay-core.mjs | Telemetry lookup, clock, tyres, battery |
| public/assets/replay-motion.mjs | Continuous speed/distance ramps for pit movement and parking |
| public/assets/replay-map.mjs | Circuit/pit alignment, opening correction and returns |
| public/assets/replay-field-loader.mjs | Worker optimisation with constructor/error/timeout fallback |
| public/assets/replay-field-map.mjs | Per-driver movement, finish and retirement |
| public/assets/replay-experience.mjs | Grid-launch selection, position changes and deterministic cooldown profiles |
| public/assets/replay-start-context.mjs | Sourced lap-2 grid-wait, standing-launch and lap-3 explanations |
| public/assets/replay-context.mjs | Weather, marker style and pit phase |
| public/assets/replay-timing.mjs | Intervals, lap comparisons and rolling sectors |
| src/replay-data.php | Read-only PostgreSQL and clock-matched packaged snapshots |
| data/timing-11731.json | Recorded field intervals/laps and derived finish times |
| data/pit-order-11731.json | FIA team garage allocations and schematic map fractions |
| data/opening-motion-30.json | Recorded speed profile for reviewed Lawson correction |

Run `node --test tests/replay-*.test.mjs` for the optional developer logic tests. Node.js is not required at runtime. All 65 tests pass. Integration used Linux PHP 8.4.27, PostgreSQL 17.12 and Chromium 156; all 24,017 Hamilton telemetry and 24,404 location samples match the source CSV unchanged. Browser checks cover timing details, rolling sectors, own-driver finish behaviour, simulated cooldown instruments and partial charging, playback/seek/retry, pits, missing controls, SC/VSC, seven desktop viewport sizes and mobile docks. Essential readings remain inside their panels and viewport. Windows remains a local user check. See [replay-test-results.json](replay-test-results.json).


## Opening and comparison details

The captured opening has staggered individual pit departures (roughly 3–59 s). At the user’s request, the first opening is now a **map illustration**, not a claim that the archived field actually departed together. A shared 5.522 s signal starts all 22 illustrated dots. Each driver’s display-only location clock is eased from its own departure offset back to the common recorded clock by 120 s. A short acceleration ramp and offset anchoring prevent jumps at the signal; the mapping stays monotone and joins continuously. All raw samples, measured car readings, timing ranks, lap/sector boundaries and later pit visits remain unchanged. The green map banner and marker tooltip identify the simulated opening.

The later restart remains on the recorded clock around 390.083 s and has its own Grid launch navigation button. During lap 2, Piastri, Bortoleto, Stroll, Hülkenberg and Pérez are assigned front-to-back exit-queue slots using their source pit exit order. Their long stationary waits remain at their original times. Short preceding service plateaux stay at their team boxes; no extra service stop is invented when none is observed. The tower reads PIT EXIT while waiting and OUT PIT after the recorded lane exit.

Arrows compare original recorded grid position with the current recorded rank or final result. DNF/DNS/DSQ do not receive a misleading numeric gain; their outcome is explicit in the expanded view. This comparison does not use cooldown track order.

The outlined Ferrari garage square has been removed from the map, while the eleven small team allocation ticks and the underlying pit-box routing remain.

Race pit movement now uses display-only continuous speed ramps around exact source-time service/queue plateaux. Original snapshots, entry/exit timing and garage order are unchanged. The schematic lane can exaggerate real distances, so the 440 km/h map-equivalent guard is an animation bound, not a claimed pit-lane physical speed. Cooldown uses its own true shared simulated 80 km/h profile. See [high-priority-fixes.md](high-priority-fixes.md).

If optional field data is missing or has an unusable shape, Hamilton-only playback remains available and the map explains the missing data. The selected driver’s grid/final positions come from the database; unavailable other-driver classifications are not fabricated. Worker failures fall back to the same map builder, and failed field requests expose retry without disabling ongoing playback. The focused timeline resumes thumb updates as soon as active pointer/key scrubbing ends. See [final-bug-fixes.md](final-bug-fixes.md).
