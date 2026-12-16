# First-version project plan

## Goal and audience

A student learning project for F1 fans who enjoy seeing how car readings and recorded race strategy change over a full race. The first replay follows Lewis Hamilton at Sepang using the reviewed selected event dataset. Start date was originally undecided; environment setup and GitHub setup are now complete.

## Chosen experience

- Full race, all 22 driver map dots; detailed telemetry remains Hamilton-only.
- Design B: circuit map on the left, top-view car with detailed readings on the right.
- Show lap, sector and position beside the map.
- Speed is the largest number. Gear, RPM, throttle bar, brake indicator, compound and reported tyre age are smaller supporting displays.
- Recorded pit visits and tyre changes; replay keeps playing through the stops.
- Proposed controls: play/pause, a timeline slider, 1x/2x/3x/5x/10x/20x speed, jump to lap and jump to either pit stop.
- Simulated battery: bar, percentage and animated charging/deployment arrows. Always label it SIMULATED.
- Missing readings display as unavailable. Calculated splits remain explicitly calculated.

## Learning stack

Python prepares data; PostgreSQL stores it; pgAdmin is the database management tool; PHP retrieves the data; HTML/CSS/JavaScript provide the browser interface and synchronized playback. PHP/SQL are learning goals from the first version.

Development is local on the user's Windows computer using VS Code. PHP 8.6 and its PostgreSQL PDO driver were tested, and the PHP connection check successfully ran SELECT 1. The connected private GitHub repository is WKAI-CODE/F1-telemetry-dashboard. The project folder is C:\Python self learning\F1 dashboard. PHP itself remains in its separate Downloads installation folder for now.

## Milestones

1. **Database foundation (complete):** reviewed data imported; the user inspected laps 28-34 and confirmed the tyre transition.
2. **One-lap data flow (complete):** PHP returns one lap as JSON; the user confirmed the browser page works locally and practised HTML/CSS edits there.
3. **Animated replay (implemented):** the separate race-style `replay.html` page uses a shared clock, moving map dot and synchronized readings. Timing, missing samples and interpolation were checked in logic/browser tests.
4. **Full race (implemented):** one snapshot is cached in browser memory, with timeline seeking, 1x/2x/3x/5x/10x/20x playback, lap/pit jumps, tyre changes at pit exit and recorded position events.
5. **Battery illustration and layout (implemented):** deterministic model, charging/deployment indicators, responsive map/car panels and explicit quality labels. Awaiting the user's local Windows review of this new page.

These are build stages, not a fixed calendar schedule. The user chose to finish a working dashboard first, then study its code feature by feature. The original learning page remains available.

## Details still adjustable during implementation

The revised demonstration starts at 65%, recovers at 1.4 percentage points/second while braking at at least 40 km/h, and deploys at 2.8 points/second at at least 100 km/h with at least 85% throttle and no braking. It preserves a 15% illustrative energy reserve and shows mode/rate; deployment is twice as fast as recovery. These invented defaults are adjustable; they do not represent measured ERS behaviour. Seeking gives the same simulated value at the same timestamp. Full rules and gap handling are documented in docs/replay-panel.md.

The first browser layout targets a laptop/desktop with a side-by-side circuit/car engineering panel, and stacks on narrow screens. Browser checks cover 390, 768, 1024 and 1440px widths. Further design changes can follow the user's local review.

Exact timing is not certified. Approximate UTC alignment has data cross-checks and the animation has browser checks, but this is not an official engineering tool. Stationary service time and pit-lane duration are different values. The actual tyre-fitting instant remains unknown.

A recorded position list now covers all 22 drivers from the same session, with Hamilton highlighted. All drivers now have map dots; detailed telemetry remains Hamilton-only. Additional telemetry cars remain future work. Custom strategy experiments, comparisons, accounts/login, engine health, wing damage/angle displays and measured battery/ERS data remain outside this version.

## Import requirement

The user will receive ready-to-import schema/data files, setup instructions and validation queries. No manual typing of telemetry rows is expected. Recorded, calculated, unavailable and simulated information must remain distinguishable.


## Visual feedback incorporated

The map now has a dot for each available driver without a trail or halo. A circular speed dial accompanies the numeric speed; a larger stylised Ferrari-red car illustration replaces the small schematic. Data is arranged in separate gear/RPM/pedal and tyre/battery areas. Unavailable wing and health panels are omitted. The original learning page remains separate.

## Screen-fit refinement

The desktop panel now uses one viewport at widths from 1000px and heights from 640px, with a compact header, map, car instruments, persistent playback row and slim strategy strip. On smaller windows the main content scrolls while a fixed control dock keeps playback usable; lap/pit jump controls expand on demand. Detailed data notes moved into a dialog, and a full-screen toggle provides more space. Tests cover 1024×768 through 1920×1080 desktop layouts and 390/768px dock behaviour, including clipping, visible controls, dialog and full-screen actions.

## Position and map refinement

The position tower is wider, with larger driver/rank text and better-balanced key labels. Map locations are now aligned to the circuit centreline for display, including the opening position. A visible schematic pit route, eased transitions and light path smoothing keep the dot on a coherent route through both visits. Hamilton's position row shows IN PIT during the recorded entry/exit windows; other drivers now also have map locations and approximate pit windows. Raw samples and UTC timings are unchanged. The map alignment and lane separation are explicitly approximate display conventions.

## Start marker and sensor readability

The opening map dot is now anchored behind an explicit chequered start marker, holds while the recorded opening feed is stationary and eases into the aligned coordinate stream over 25 seconds after movement begins. This is an illustrative opening placement; the telemetry/race clock is not shifted. The Sepang pit route uses a dedicated paddock-side schematic with entry/exit joins matched to each visit, while IN PIT continues to use the actual recorded entry/exit bounds. RPM, throttle and brake labels/values and bars are slightly larger within the existing one-screen layout.


## Pit lane, controls and race status

The pit lane now uses distinct dashed blue styling and a matching legend; pit indicators use blue while race cautions retain yellow/red. Pit motion interpolates distance smoothly along the visible route, preserving stationary samples, gaps and each visit's own entry/exit anchors. RPM, throttle and the larger binary brake state sit across the top of the car panel. The position tower is wider with larger labels, while shorter desktop screens compact row spacing to retain all 22 rows and visible playback controls.

A packaged, clock-matched snapshot of 328 real race-control messages adds track clear, local yellow, safety car, VSC, return/ending and race-end states. Clear conditions are derived from active recorded cautions, with unavailable shown if matching data is absent. No database re-import is required.


## Separate pit geometry and post-race return

The Sepang lane is now drawn as a dedicated route around the outside of Turn 15 and along the paddock side of the main straight, with curved connectors instead of copying noisy pit samples. Its label and thinner line styling avoid the S1/S3 markings. Each visit maps its recorded distance progression onto this shared route; real pit-state and tyre-change times remain unchanged.

After the recorded finish, a clearly labelled simulated cooldown follows the circuit, returns to the pit-lane garage marker and stops. This extends the illustration timeline. Race lap count stays 55 and final classification/results and tyre age remain fixed. Clearly labelled simulated cooldown instruments keep working; the simulated battery recovers gradually during coasting/braking, without being forced to full, and holds when parked. Recorded telemetry is unchanged. The post-race phase supports seeking, pause, playback speed and restart.


## Full-field map and safety-car review

The expanded replay adds the other 21 recorded location feeds, sharing the existing circuit, pit route and UTC clock. Team colours, optional names, dot hover and tower-row focus identify cars; the right-hand telemetry stays Hamilton-only. Pit badges cover all drivers, with approximate non-Hamilton timing documented. Stationary-coordinate indicators do not invent retirement timestamps. Additional files stream separately and prepare in a worker; failures have an independent retry.

Safety-car position changes were checked against pit cycles, stationary coordinates and the recorded unlapping instruction. Recorded timing order stays intact. SC/VSC bands support navigation, the tower explains neutralisation context, and SC-return wording reflects the restart/control-line distinction. The parked finish shows a result summary and Replay again. The 55 race laps and original Hamilton source arrays remain unchanged.


## Driver visibility and caution refinement

Driver acronyms appear inside team-coloured circles at the calculated car positions by default. Along-track interpolation and pit-join anchors improve motion through corners; the map updates at browser animation-frame cadence. Confirmed final DNF results gate estimated terminal-stop removal times, with DNF retained in the tower and restored correctly on backwards seeking. This estimate is documented and does not mistake temporary grid/pit stops for retirement. SC/VSC has a large map banner and amber circuit outline; no physical safety-car position is invented. Added playback choices: 2× and 3×.


## Latest field and weather refinement

Added matching circular acronym markers, eight-second OUT PIT badges and recorded track/air temperature, wind, pressure and humidity in a prominent conditions strip. Invalid coordinate spans are unavailable rather than creating fast circuit sweeps; valid movement uses bounded smoothing and circular start-line alignment. All 19 finishers now start their explicitly simulated cooldown and pit-return paths only at their own final-lap boundary with separate schematic parking positions. Retired cars remain excluded. The original learning page and database import are unchanged.


## Timing and motion refinement

The wider tower now defaults to car-ahead interval, offers leader gap, and expands to a full timing table with last completed lap and same-lap pace difference. Rolling sector counters reset each sector when it starts, lock recorded splits at completion and retain previous later-sector values. The weather strip is larger and easier to notice. Smaller map markers scale down in pit lane; confirmed retirees stop, wait for recorded SC/VSC and fade before DNF removal. Short retained-feed gaps interpolate without blinking. Lawson’s reviewed opening approach/departure uses recorded speed with calculated grid alignment. Each finisher keeps racing until its own boundary, then has a faster, eased simulated return. No database re-import is required.


## Live timing and pit-team allocation

The expanded timing view now keeps playback running, has its own Play/Pause button and fits all 22 rows without scrolling at the tested desktop sizes. The main tower also fits all 22 rows in its existing dimensions using responsive row spacing/fonts. Dot size is slightly larger on road and in pit lane. Pit stops and final parking use FIA Document 7’s team garage allocation, with schematic map spacing. Retired cars wait for a recorded active SC/VSC before a six-second fade; exact recovery is illustrative. These refinements require no new installation or database import.


## Group launch and clearer post-race experience

Default speed is 1×. Playback opens at 0:00 with a labelled synchronized first-opening map illustration; the later recorded restart at 390.083 s is available through Grid launch. Field loading finishes before initial Play is enabled. Original-grid position changes are visible in the tower, expanded timing and Hamilton header. Blue cooldown styling, a phase slot and separate clock distinguish post-race movement from counted race laps. Each finisher has a deterministic 98–126-second road return with smooth pace variation and passing, while final classification remains fixed. The small Ferrari garage outline is removed; assigned pit-box routing stays intact.


## Shared first launch and pit-exit queue correction

All 22 first-opening map dots now share one signal (5.522 s) and blend back to recorded location timing by 120 s. This is visibly labelled simulated; sensor/timing data remain recorded. The second start remains on its recorded clock. Lap-2 long waits are moved to the pit-exit queue, in source exit order, while short observed service stops remain at team boxes. Queue arrivals/releases and the opening illustration have continuity, immutability and seeking tests. Default/Restart returns to 0:00.

## High-priority motion repairs and Lap Lab

Replaced noisy pit-route progress with continuous speed profiles that preserve recorded garage stops and pit-exit queues. Cooldown gauges and map distance now use one shared speed law, including the 80 km/h simulated limiter and a gentle parked stop. Return duration follows each team’s schematic parking distance.

Data check is now Lap Lab: a race-style editorial layout, recorded Speed/RPM/Throttle charts, sector quality badges, peak readings, complete-control counts, eight-row sample pagination/filtering, Source JSON and Replay this lap. It uses the existing API; no new database import or dependencies.

## First-version bug cleanup

The seven reviewed findings are addressed across the two fix updates. The final five changes add recoverable worker/optional-field loading, correct slider interaction, shared endpoint-aware transport controls and an automatic constraint-only database migration. Feature work is complete for the first version; the final local Windows launch check remains. The README transparently identifies the substantial ChatGPT implementation assistance.
