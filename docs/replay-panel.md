# Race replay panel

## Run it on your Windows computer

Use the project terminal in VS Code. If the old server is running, stop it with Ctrl+C first.

```powershell
git pull --ff-only
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-dev.ps1
```

Enter the PostgreSQL password in the local prompt, then open:

http://127.0.0.1:8000/replay.html

The existing `f1_telemetry` import is sufficient; do not re-import or install anything new. Keep the terminal running. If your server uses a different port, use that port in the browser address. If Git reports a conflict, keep your work and resolve it before continuing; do not discard your learning edits.

The replay is a separate page. Your original HTML/CSS exercises remain in `public/index.html` and `public/assets/style.css`. The **Data check** link returns to that page. You can open a selected lap directly, for example `/replay.html?lap=31`.

## What to try

- Press Play. All available driver dots and Hamilton’s speed, RPM, gear, throttle and brake follow the shared imported race clock. Space toggles playback when focus is outside a control.
- Select 1x, 2x, 3x, 5x, 10x or 20x. Changing speed preserves the current replay position.
- Drag the full-race timeline, jump to a lap, or restart from the beginning. Seeking while playing continues from the new point.
- Click either pit button to jump to five seconds before that pit entry. The **IN PIT** indicator appears during the visit, followed by **OUT PIT** for eight replay seconds. The tyre compound changes at pit exit.
- Jump to lap 2 to see the calculated sector 3 remainder label; lap 1 sector 1 is provider-only.
- Watch **RACE STATUS** beside the event heading: it follows recorded clear conditions, local yellows, safety car and VSC messages as you play or seek.
- Resize the window: the side-by-side desktop map and car panel stack on narrower screens.

Playback pauses when the browser tab becomes hidden. After the recorded race finish it continues through a clearly labelled simulated cooldown and pit return, then stops parked. Play at that final parked endpoint restarts the replay. The timeline includes both the recorded race and the simulated extension: a white tick marks the recorded finish and the final dashed blue segment is the cooldown. The race data loads once into memory (about 2.9 MB of JSON for the current import), so seeking needs no further database requests. Packaged snapshots add all 22 drivers’ recorded positions and map dots; they require no new database import. Only Hamilton has detailed telemetry. The additional map files total about 3.1 MB and load separately, with a visible progress count and independent retry. The tower uses the same clock as the replay, highlights Hamilton and retains temporary duplicate source ranks during asynchronous updates. Final classification and DNS/DSQ labels appear at the recorded race finish. Confirmed DNF drivers may be marked earlier at the documented estimated terminal-stop time. On narrow screens the tower follows the car panel and scrolls to expose the full field.

## Screen layout and controls

Desktop windows at least 1000 CSS pixels wide and 640 pixels high use a screen-height layout. The header, driver strip, map, car instruments, controls and compact tyre strategy share one viewport; the page itself does not need scrolling. The position tower can scroll internally on shorter screens. RPM, throttle and the larger brake state occupy a full-width strip at the top of the car panel. Brake shows ON / BRAKING, OFF / RELEASED or unavailable; it is a binary feed, not measured pedal pressure. The wider position tower has larger ranks and driver abbreviations. The car and speed dial scale together, and the small trace remains visible. The important readings were checked for clipping as well as viewport bounds.

On narrower or shorter windows, the content remains scrollable for readability but Play/Pause, restart, replay speed and the timeline stay fixed at the bottom. Use **Lap / pit jumps** to expand the secondary controls. Padding follows the dock's actual height so it does not cover the end of the page.

**Full screen** expands the dashboard when the browser supports it; use the same button or Escape to leave. **Data notes** opens an accessible dialog instead of extending the page. Opening notes pauses replay; Close or Escape returns to the panel. Space toggles playback outside form controls and the notes dialog. The timeline has a larger pointer/touch hit area than its visible track.

## Readings and limitations

Speed, RPM, gear and controls are recorded feed samples, held for at most 1.5 seconds. A missing throttle/brake value stays unavailable and appears as an em dash. Neutral gear zero displays as N. No future telemetry sample is displayed early. There can be a brief wait for the first sample at race start.

The map outline is derived from a complete racing lap (lap 10). For display, approximate locations are projected onto continuous circuit segments rather than the individual sample points. This keeps the opening offset from appearing as a pit start and avoids treating small feed offsets as off-track motion. The opening dot is placed behind the display start marker along the preceding circuit segment, rather than simply snapping the first raw coordinate wherever it falls. It remains there while the opening feed is stationary, then an along-track correction eases away over 25 seconds after the first recorded movement. This initial grid placement is an illustrative display alignment, not a measured grid coordinate. Telemetry still waits for its own timestamp. A brief initial feed delay (at most 1.5 seconds) can use this same grid anchor.

The Sepang pit route is a paddock-side schematic around the outside of Turn 15 and above the main straight in this map orientation, with curved entry and exit connectors and a blue dashed style. It does not copy the noisy pit-coordinate trace or cross the coloured racing segments. Its label sits above the pit line, away from S1/S3, and a small square marks the illustrative garage position. This is display geometry, not a surveyed lane.

For each recorded visit, the approach and merge times are found where the approximate recorded racing coordinates meet the fixed route joins, within bounded windows around pit entry/exit. Cumulative distance through that visit's raw location samples is mapped monotonically along the schematic route; cubic interpolation smooths progress and preserves stationary samples. The official entry/exit timestamps still control IN PIT and tyre changes. Long feed gaps remain unavailable. Both visits use the same route without jumps at its joins. Raw API/database coordinates, telemetry values and timestamps remain unchanged.

Hamilton's dot and IN PIT badge turn blue during the recorded entry-to-exit interval, and his row shows **IN PIT**. At pit exit, a green OUT PIT badge replaces IN PIT for eight replay seconds, even while the schematic merge completes. Other drivers use the documented approximate pit windows from the full-field manifest and also show IN PIT badges. Circuit/pit geometry is calculated once when loading the replay; all available field dots share the map, with Hamilton highlighted and no tail or glow.

The three sector cards are the selected lap's archived results, including splits later in that lap. They are explicitly labelled **REPORTED LAP RESULTS**, rather than presented as splits already completed in the replay. Official lap durations are not used to stretch or rescale the sample clock. Position uses recorded position events, not the future position at lap end.

Tyre colour denotes the reported compound. Age is reported lap-end usage, with the referenced lap shown; it is not measured wear or continuously measured age. The compound appears in the tyre card; the stylised car illustration uses neutral tyres rather than implying individual tyre measurements. Used sets retain their reported previous usage. At a stop, the old compound remains until recorded pit exit: this is a display convention, not a measurement of the fitting instant. The strategy strip separately shows lap-based stint records. Pit lane and stationary times are different measurements.

The enlarged car is a stylised Ferrari-red illustration, generated for the panel with matte shades and clean outlines; it is not a manufacturer blueprint. Its asset and generation notes are documented in [car-art.md](car-art.md). The circular speed gauge is a 0–400 km/h display driven by recorded speed, with a numeric readout; neutral/missing values are not invented. Unavailable wing and health panels are omitted. The RPM lights are a generic 0–15,000 RPM display, not manufacturer shift instructions. Front/rear wing state and engine health are unavailable and are not invented.

## Simulated cooldown and pit return

After the recorded 55-lap finish, each of the 19 finishers makes a cooldown circuit from its last usable location and returns through the pit entry to an illustrative parking spot. Retired cars remain excluded. This is explicitly **SIMULATED** post-race motion, not a recorded lap 56 or a third recorded pit stop. The total timeline extends to include it; a white finish tick separates the race from the dashed blue cooldown segment. At 1×, the circuit portion lasts 180 seconds plus 1.5 seconds per finishing-position offset, followed by a slower pit return that decelerates to rest. Durations and parking spots are animation choices, not recorded driver behaviour or actual garage assignments.

During the extension, speed, RPM, gear, throttle and brake show unavailable, and the live speed trace is empty. Race position/classification, final-lap results, tyre age and the battery finish value stay fixed. The state changes from **COOLDOWN** to **PIT RETURN** to **PARKED**; Hamilton's row shows IN PIT on the return and PARKED at the end. Playback pauses automatically when every available finisher is parked; Hamilton can park before the rest. Seeking is deterministic in either direction, and pause, playback speed and restart also apply to this animation. All recorded API/database arrays remain untouched.

## Recorded race status

The event heading displays a state derived from 328 packaged race-control messages on the same replay clock. Green means **TRACK CLEAR** (no active cautions in the recorded messages); amber distinguishes **LOCAL YELLOW**, **SAFETY CAR**, **SC IN THIS LAP**, **VIRTUAL SAFETY CAR** and **VSC ENDING**. Red and chequered messages have their own states. Local-yellow details refer to marshal flag zones, not the three timing sectors.

A safety car return announcement does not immediately clear the race. The display keeps SC/VSC active until an explicit track-level release, ignores pit-exit green lights for this purpose, and does not let a single local clear cancel a global caution. Driver-specific flags are not treated as whole-track warnings. Seeking backwards recomputes the same historical state. Missing/mismatched data displays **STATUS UNAVAILABLE**. This is an interpretation of recorded messages, not live race monitoring. Source and clock checks are documented in [data/README.md](../data/README.md).

## Battery illustration

The visible **SIMULATED** label always accompanies the battery panel. Its invented rules are:

- Start at 65%.
- Recover 1.4 percentage points per second when the recorded brake is on and speed is at least 40 km/h. Braking at standstill does not charge the model.
- Deploy at 2.8 percentage points per second when brake is off, throttle is at least 85%, and speed is at least 100 km/h: twice the recovery rate.
- Otherwise hold; preserve an illustrative 15% reserve and cap at 100%. At the reserve, deployment stops until braking recovers energy. The panel shows the current mode and rate.
- Freeze across feed gaps longer than 1.5 seconds. Missing controls do not create charging/deployment inputs.

The model is precomputed from race start. Moving backwards and forwards gives the same value at the same timestamp. Charging/deployment indicators animate during playback, respecting reduced-motion preferences. These parameters are adjustable design choices, not measured ERS capacity, efficiency, deployment or charging behaviour.

## Files to learn later

| File | Purpose |
|---|---|
| `public/replay.html` | Race panel structure, speed dial and car illustration. |
| `public/assets/replay.css` | Race-style appearance and base responsive layout. |
| `public/assets/replay-layout.css` | Screen-height desktop arrangement, fixed narrow-screen controls and notes dialog. |
| `public/assets/replay-map.mjs` | Circuit alignment, schematic pit route and smooth display positions; leaves raw data untouched. |
| `public/assets/replay-context.mjs` | Recorded weather lookup, pit-exit badges and circular marker style. |
| `public/assets/replay-core.mjs` | Sample lookup, interpolation, tyres, timing and deterministic battery rules. |
| `public/assets/replay-race-control.mjs` | Resolves recorded flags, safety car and VSC states for the replay clock. |
| `public/assets/replay.mjs` | Playback controls, browser updates and canvas drawing. |
| `public/api/replay.php` | Read-only JSON endpoint with generic failure responses. |
| `src/replay-data.php` | Reads one consistent PostgreSQL snapshot using the existing connection helper. |
| `data/field-11731.json` | Reviewed position-only snapshot for all 22 drivers; source URLs and capture hashes included. |
| `data/weather-11731.json` | Recorded weather observations, source hash and shared clock. |
| `data/race-control-11731.json` | Recorded race-control messages with source and clock metadata. |
| `tests/replay-core.test.mjs` | Timing and data-handling checks; optional Node.js is for these developer tests only. |

The browser uses JavaScript modules (`.mjs`) and must load through PHP's HTTP server, not by double-clicking the HTML file. No framework, build step, external font service or paid API is required at runtime. Data comes from your local database.

## Validation

See [replay-test-results.json](replay-test-results.json). The implementation was checked on Linux with PHP 8.4.27, PostgreSQL 17.12 and Chromium 156 using the existing import. All 24,017 telemetry rows and 24,404 location rows were compared against the packaged source CSV. Browser checks cover playback, pause, restart, seeking to the finish, lap/pit jumps, tyre transitions, missing controls, deterministic battery seeking, error/retry and desktop screen-fit at 1024×768, 1280×640, 1280×720, 1366×768, 1440×900, 1536×864 and 1920×1080, plus docked controls at 390px and 768px widths. Essential readings were checked against both the viewport and their containing panels; Play was checked for obstruction. Dialog, full-screen toggling and expandable jump controls were also exercised. The updated checks also cover all 22 driver rows, the position order, final classification, image loading, speed dial and removal of unavailable system panels.

Run the portable logic tests with `node --test tests/replay-*.test.mjs` if Node.js is available. Node.js is not required to run the dashboard. Your Windows PHP 8.6 setup still needs a local check of the new replay page; earlier screenshots confirmed the separate one-lap page worked.

The latest balance refinement enlarges the desktop position tower, ranks/acronyms and key labels while preserving the screen-fit layout. On short windows the position list can scroll internally. Added checks cover the visible starting dot, both Hamilton pit badges, badge clearing at exit, continuous pit joins, and display alignment without raw-data mutation.

The RPM, throttle and brake readings now use larger values/labels and taller bars. They sit at the top of the car panel, with a larger, labelled brake state and a red background while braking. The displayed start marker is a chequered cross-track line. The user-provided circuit illustration guided the pit-route shape; the FIA circuit/pit drawing is a reference, not a claim that source coordinates or opening placement are surveyed: https://www.fia.com/system/files/decision-document/2026_bahrain_grand_prix_in_malaysia_-_competition_notes_-_circuit_map_pit_lane_drawing_emergency_exits_map_and_red_zone.pdf


The latest validation passes 31 portable logic tests, checks the top sensor strip and enlarged brake states in the browser, and follows SC deployment, SC return, track clear, VSC and backward seeking. The real-sample integration also checks both pit visits and per-visit route joins. Screen-fit checks include the larger tower and top sensor strip at all desktop sizes listed above.


The Sepang fixture adds checks that the lane stays on the paddock side, has clear separation through its straight section, never crosses a racing segment, and meets both visits continuously. Cooldown checks cover the full circuit return, continuous pit entry, gradual stop, stable parked position, absent telemetry, frozen battery, backward seeking and automatic stop/restart. The compact fixture is described in [tests/fixtures/README.md](../tests/fixtures/README.md).


The route side and Turn 15 approach were corrected against the user's circuit image and the circuit operator's [Daily Safety Briefing](https://www.sepangcircuit.com/media/wysiwyg/pdf/Daily_Safety_Briefing.pdf), circuit-details slide 03 and pit entry/exit slide 06. The space between the racing straights contains the main grandstand; the pit building/lane is on the opposite, paddock side of the main straight. The dashboard keeps a schematic separation for readability rather than claiming surveyed lane width or exact garage coordinates. Tests enforce the correct side of the main straight and reject any racing-line crossing.


## Full field and safety-car context

All 22 available cars now have independent team-coloured dots. Driver acronyms are enabled by default. Use **NAMES** to hide/show their acronyms, hover a dot for its timing position/pit state, or focus/hover a tower row to highlight it. These actions do not change the Hamilton telemetry selection. Gaps hide unavailable dots; stationary recorded locations remain stationary. The map header reports available dots and loading/retry state. Preparation runs in a module worker when supported, with a synchronous fallback.

IN PIT now covers the whole field using the reviewed/derived windows in [data/README.md](../data/README.md). Other drivers may show STOPPED when approximate coordinates remain stationary for at least eight seconds; this does not assert when a retirement happened. Final DNF confirmation gates the estimated retirement display described below; DNS/DSQ remains end-of-race classification data. After the race, all 19 finishers follow their own explicitly simulated cooldown and pit return, with IN PIT and PARKED states in the tower. At PARKED the top sensor area becomes a final-position/laps/stops summary, and the play button says **Replay again**.

Yellow SC and orange VSC bands below the timeline show recorded neutralisation periods. Hover/focus for timestamps or click to jump to deployment. The tower footer explains active pit cycles or recorded unlapping permission. SC-return text distinguishes the restart phase and the control-line restriction. Source ranks and transient duplicate ranks remain unchanged. A moving dot passing another dot is not proof of a prohibited on-track overtake: map and timing feeds are approximate and independently updated. See [safety-car-review.md](safety-car-review.md) for concrete cases checked against the new feeds.

New files: `public/assets/replay-field-map.mjs` (field alignment/context), `replay-field-worker.mjs` (background preparation), `public/api/field-map.php` (snapshot reader), `data/field-map-11731.json` and `data/locations-11731/` (captured map data), `tests/replay-field-map.test.mjs` (source/clock/context checks), and optional `tools/build-field-map.py` (reproduction). No new framework or runtime installation is needed.


## Labels, smoother motion and visible neutralisation

Driver acronyms sit inside team-coloured circles at the calculated car positions, following the supplied visual example. Contrast-aware text remains readable. Close cars can overlap naturally; Hamilton and the hovered driver draw on top. The NAMES switch changes the circles to smaller dots without changing positions.

Racing-line interpolation now follows distance along the closed circuit rather than chords between samples. This avoids corner cutting and handles the start/finish wrap. Explicit display anchors connect the pit route between usable source samples, without bridging missing-data gaps. Map movement updates on animation frames while heavier instrument/tower rendering remains around 30 Hz. These are display improvements, not additional coordinate precision.

Confirmed DNF drivers disappear at an **estimated** time derived from their terminal stationary trace; they remain in the tower with DNF and a quality tooltip. Temporary stationary periods stay STOPPED. The active-dot count excludes retired drivers, and backwards seeking restores them. Method and the three derived timestamps are documented in [data/README.md](../data/README.md).

During SC or VSC, a prominent circuit banner replaces the small map caption and an amber outline highlights the full circuit. VSC uses a dashed outline; return/ending phases have their own text. Both clear when the recorded state releases. This represents the race-control condition, not a physical safety-car GPS position. The map and layout remain on one screen. Playback now also offers 2× and 3×.


## Weather and invalid locations

The top bar shows recorded track/air temperature (°C), wind speed (m/s), pressure (mbar) and humidity (%). It holds the most recent observation at or before the replay clock, never a future value. Weather more than 180 seconds old is unavailable. Hover a reading for the observation time, age and wind direction where supplied. Weather stays at the race-finish value during the simulated extension. No database import is needed.

Lawson’s early feed repeatedly contains the off-circuit coordinate (-7201, -8347), notably before 45.84 seconds and around 348–393 seconds. The display rejects points farther than 10% of the map extent from both the circuit and pit route and does not interpolate through them. A missing Lawson dot means location unavailable, not DNF. Opening alignment now uses the shortest circular distance around the start-line wrap and is disabled when the initial feed is invalid or late.

For valid on-track spans, a bounded local fit over ±1.1 seconds reduces coordinate/timestamp jitter. It never crosses missing/pit segments, preserves join anchors and stationary plateaux, and limits correction to 2.5% of map extent. This is a calculated display estimate, not extra telemetry precision. The full-field motion audit is documented in [motion-review.md](motion-review.md). Raw snapshots and Hamilton’s database samples remain unchanged.
