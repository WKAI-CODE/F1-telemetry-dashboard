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
2. **One-lap data flow (current):** PHP returns one lap as JSON; the browser displays results, quality labels and a telemetry preview. Needs the user's local browser check.
3. **One-lap replay:** shared UTC clock, moving map dot and synchronized readings; visually check timing and gap handling.
4. **Full race:** load/cache data ahead, timeline seeking, lap/pit jumps, tyre states and position changes.
5. **Battery illustration and polish:** deterministic simulation, arrows, layout and readable quality labels.

These are build stages, not a fixed calendar schedule. Each stage should be explained and tested before the next one.

## Details still adjustable during implementation

The exact battery starting level and rates are not yet selected. The proposed demonstration charges under braking and uses energy under strong acceleration; these are invented educational rules. Seeking must give the same simulated value at the same timestamp.

The first browser layout targets a laptop/desktop; detailed responsive arrangements can be refined later. The playback speed choices and control positions remain easy to adjust after a working one-lap view.

Exact timing is not certified. Approximate UTC alignment has data cross-checks; the future animated replay still needs visual verification. Stationary service time and pit-lane duration are different values. An exact tyre-fitting animation would be a visual approximation.

Custom strategy experiments, extra drivers, comparisons, accounts/login, engine health, wing damage/angle displays and measured battery/ERS data are outside the first version.

## Import requirement

The user will receive ready-to-import schema/data files, setup instructions and validation queries. No manual typing of telemetry rows is expected. Recorded, calculated, unavailable and simulated information must remain distinguishable.
