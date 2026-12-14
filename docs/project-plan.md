# First-version project plan

## Goal and audience

A student learning project for F1 fans who enjoy seeing how car readings and recorded race strategy change over a full race. The first replay follows Lewis Hamilton at Sepang using the reviewed selected event dataset. Start date was originally undecided; environment setup and GitHub setup are now complete.

## Chosen experience

- Full race, one car dot; other drivers can be added later.
- Design B: circuit map on the left, top-view car with detailed readings on the right.
- Show lap, sector and position beside the map.
- Speed is the largest number. Gear, RPM, throttle bar, brake indicator, compound and reported tyre age are smaller supporting displays.
- Recorded pit visits and tyre changes; replay keeps playing through the stops.
- Proposed controls: play/pause, a timeline slider, 1x/5x/10x/20x speed, jump to lap and jump to either pit stop.
- Simulated battery: bar, percentage and animated charging/deployment arrows. Always label it SIMULATED.
- Missing readings display as unavailable. Calculated splits remain explicitly calculated.

## Learning stack

Python prepares data; PostgreSQL stores it; pgAdmin is the database management tool; PHP retrieves the data; HTML/CSS/JavaScript provide the browser interface and synchronized playback. PHP/SQL are learning goals from the first version.

Development is local on the user's Windows computer using VS Code. PHP 8.6 and its PostgreSQL PDO driver were tested, and the PHP connection check successfully ran SELECT 1. The connected private GitHub repository is WKAI-CODE/F1-telemetry-dashboard. The project folder is C:\Python self learning\F1 dashboard. PHP itself remains in its separate Downloads installation folder for now.

## Milestones

1. **Database foundation (complete):** reviewed data imported; the user inspected laps 28-34 and confirmed the tyre transition.
2. **One-lap data flow (complete):** PHP returns one lap as JSON; the user confirmed the browser page works locally and practised HTML/CSS edits there.
3. **Animated replay (implemented):** the separate race-style `replay.html` page uses a shared clock, moving map dot and synchronized readings. Timing, missing samples and interpolation were checked in logic/browser tests.
4. **Full race (implemented):** one snapshot is cached in browser memory, with timeline seeking, 1x/5x/10x/20x playback, lap/pit jumps, tyre changes at pit exit and recorded position events.
5. **Battery illustration and layout (implemented):** deterministic model, charging/deployment indicators, responsive map/car panels and explicit quality labels. Awaiting the user's local Windows review of this new page.

These are build stages, not a fixed calendar schedule. The user chose to finish a working dashboard first, then study its code feature by feature. The original learning page remains available.

## Details still adjustable during implementation

The first demonstration starts at 60%, charges at 1.8 percentage points/second while braking, and deploys at 0.65 points/second above 80 km/h with at least 90% throttle and no braking. These invented defaults are adjustable; they do not represent measured ERS behaviour. Seeking gives the same simulated value at the same timestamp. Full rules and gap handling are documented in docs/replay-panel.md.

The first browser layout targets a laptop/desktop with a side-by-side circuit/car engineering panel, and stacks on narrow screens. Browser checks cover 390, 768, 1024 and 1440px widths. Further design changes can follow the user's local review.

Exact timing is not certified. Approximate UTC alignment has data cross-checks and the animation has browser checks, but this is not an official engineering tool. Stationary service time and pit-lane duration are different values. The actual tyre-fitting instant remains unknown.

Custom strategy experiments, extra drivers, comparisons, accounts/login, engine health, wing damage/angle displays and measured battery/ERS data are outside the first version.

## Import requirement

The user will receive ready-to-import schema/data files, setup instructions and validation queries. No manual typing of telemetry rows is expected. Recorded, calculated, unavailable and simulated information must remain distinguishable.

