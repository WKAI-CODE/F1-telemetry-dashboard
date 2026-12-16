# F1 Telemetry Replay Dashboard

A learning project using Python, PHP, PostgreSQL, HTML, CSS and JavaScript.

## AI-assisted learning project

Built with substantial ChatGPT assistance. The project author developed the concept, chose the features, guided design changes and tested the experience; ChatGPT generated most of the implementation code. The learning goal is to understand and explain that code while developing HTML, CSS, JavaScript, PHP and PostgreSQL skills.

## Current milestone

The full-race panel shows all 22 drivers as moving, team-coloured map dots, with driver-acronym circles enabled by default, slightly enlarged for readability and reduced in pit lane and hover/focus identification. Hamilton remains the only driver with detailed speed, RPM, gear, pedal, tyre and battery panels. Recorded pit visits, race positions and SC/VSC messages follow a shared clock; the map is explicitly approximate. Confirmed DNF drivers stop, wait for recorded SC/VSC, then fade out over six replay seconds and remain marked DNF in the tower. Safety-car context explains pit cycles and authorised unlapping without freezing or rewriting the timing order.

The dashboard includes a separated paddock-side pit route, circular speed dial, stylised car illustration, timeline/lap/pit controls and clickable SC/VSC bands, a clear on-circuit caution banner and amber track outline. Playback defaults to 1× and supports 2×, 3×, 5×, 10× and 20×. Each of the 19 finishers has a distinct deterministic pace profile and starts its labelled simulated cooldown at its own final-lap boundary, then returns to the pit lane and parks, then shows a result summary and **Replay again**. Desktop controls fit one screen, with docked playback on smaller windows. Recorded weather appears in a larger strip beneath the driver header, and OUT PIT marks the first eight seconds after pit exit. Short map-feed gaps interpolate without blinking; Lawson’s reviewed opening-grid movement uses recorded speed with clearly calculated alignment. The existing PHP/PostgreSQL setup remains sufficient; the packaged field-map files require no new database import.

All 22 rows fit the existing desktop tower and expanded timing window without scrolling. Expanded timing keeps playback running and includes its own Play/Pause control. The wider tower shows recorded intervals to the car ahead, with a leader-gap option. **Expand** opens all-driver lap times, interval, leader gap and same-lap pace difference. Hamilton’s sector cards run and lock at each sector boundary.

- [Run the race replay panel](docs/replay-panel.md)
- Open `http://127.0.0.1:8000/replay.html` after starting the existing development server.
- **Lap Lab** at `public/index.html` is the separate, redesigned Data check page: recorded signal charts, sector quality labels, peak readings, sample pagination/filtering and a direct link to replay the inspected lap. It uses the same PHP/PostgreSQL API.

- [Explore Lap Lab / Data check](docs/one-lap-check.md)
- [Database setup and import](database/README.md)
- [Database schema](database/schema.sql)
- [Validation queries](database/validate_import.sql)
- [Project plan and selected features](docs/project-plan.md)
- [Data review and limitations](docs/data-review.md)
- [Safety-car position review](docs/safety-car-review.md)

If the database is already imported, start with the replay panel guide. Otherwise follow the database guide first. Passwords are entered locally at launch and are not stored in project files.


Pit stops and post-race parking now use the FIA’s Sepang 2026 team garage allocation. Spacing on the map is schematic; the researched source and exact garage groups are listed in Data notes and [pit-order-2026.md](docs/pit-order-2026.md).

The default opening and Restart now begin at 0:00 with a labelled synchronized map launch. All 22 dots share the same launch signal; the illustration rejoins the recorded map clock by 2:00. **Grid launch** jumps to the later recorded restart around 6:30. Recorded readings and timing are unchanged. Lap-2 long waits are shown at the pit-exit queue, while short observed tyre-service stops remain at the team boxes. Original grid/current/final position changes appear in the tower, expanded timing and Hamilton header. Cooldown gets a blue **COOLDOWN LAP · SIMULATED** banner and replaces the race-lap counter with its phase. The Ferrari garage outline square is removed. Simulated passing during cooldown never changes the final classification.

Hamilton’s cooldown now keeps the instruments working with explicitly **SIMULATED TELEMETRY**: speed, RPM, gears, throttle, brake and speed trace. The simulated battery recovers partially during coasting and braking (about 15% → 37% in this return), then holds when parked. Original race readings and results are unchanged; no database re-import is needed.

High-priority motion fixes replace noisy pit-distance playback with smooth travel between recorded stop/queue anchors. Cooldown map movement and instruments now share one speed profile, with an 80 km/h simulated pit limiter and a gentle stop. [Fix details and validation](docs/high-priority-fixes.md).

The five remaining review findings are now resolved: recoverable field loading, Hamilton-only fallback for missing position data, a synchronized focused timeline, stronger database quality guards and Replay again in expanded timing. Restart with the supplied launcher to apply the safe database constraint update automatically. [Final fixes and validation](docs/final-bug-fixes.md).
