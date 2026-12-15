# F1 Telemetry Replay Dashboard

A learning project using Python, PHP, PostgreSQL, HTML, CSS and JavaScript.

## Current milestone

The full-race panel shows all 22 drivers as moving, team-coloured map dots, with driver acronyms inside circular markers enabled by default and hover/focus identification. Hamilton remains the only driver with detailed speed, RPM, gear, pedal, tyre and battery panels. Recorded pit visits, race positions and SC/VSC messages follow a shared clock; the map is explicitly approximate. Confirmed DNF drivers leave the map at an estimated terminal-stop time and remain marked DNF in the tower. Safety-car context explains pit cycles and authorised unlapping without freezing or rewriting the timing order.

The dashboard includes a separated paddock-side pit route, circular speed dial, stylised car illustration, timeline/lap/pit controls and clickable SC/VSC bands, a clear on-circuit caution banner and amber track outline. Playback supports 1×, 2×, 3×, 5×, 10× and 20×. After the recorded finish, labelled simulated cooldowns return all 19 finishers to the pit lane and park them, then shows a result summary and **Replay again**. Desktop controls fit one screen, with docked playback on smaller windows. Recorded weather appears in the top bar, and OUT PIT marks the first eight seconds after pit exit. Invalid location readings are hidden instead of projected across the circuit. The existing PHP/PostgreSQL setup remains sufficient; the packaged field-map files require no new database import.

- [Run the race replay panel](docs/replay-panel.md)
- Open `http://127.0.0.1:8000/replay.html` after starting the existing development server.
- The original `public/index.html`, `public/assets/app.js` and `public/assets/style.css` remain the separate one-lap check and learning page. The replay does not overwrite those files.

- [Run the one-lap browser check](docs/one-lap-check.md)
- [Database setup and import](database/README.md)
- [Database schema](database/schema.sql)
- [Validation queries](database/validate_import.sql)
- [Project plan and selected features](docs/project-plan.md)
- [Data review and limitations](docs/data-review.md)
- [Safety-car position review](docs/safety-car-review.md)

If the database is already imported, start with the replay panel guide. Otherwise follow the database guide first. Passwords are entered locally at launch and are not stored in project files.

