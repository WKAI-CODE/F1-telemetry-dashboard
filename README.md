# F1 Telemetry Replay Dashboard

A learning project using Python, PHP, PostgreSQL, HTML, CSS and JavaScript.

## Current milestone

The race-style replay panel now follows Hamilton through the full imported race: a single circuit-aligned moving dot with a grid-start anchor, separated blue paddock-side pit route with smooth entry/exit motion, circular speed dial, enlarged stylised car illustration, synchronized telemetry, timeline controls, pit jumps, recorded tyre changes and a clearly labelled battery illustration. A top sensor strip makes RPM, throttle and the enlarged brake state easier to read. Recorded race-control messages show clear conditions, local yellows, safety car and VSC. A larger recorded position tower covers all 22 drivers; Hamilton remains the only telemetry/map car, with an IN PIT badge during his recorded visits. After the recorded finish, a labelled simulated cooldown lap returns to the pit lane and parks; recorded telemetry is hidden during that extension. The desktop dashboard fits one screen, with a full-screen option and controls that remain reachable on smaller windows. It uses the existing PHP/PostgreSQL setup; no additional runtime tools are required.

- [Run the race replay panel](docs/replay-panel.md)
- Open `http://127.0.0.1:8000/replay.html` after starting the existing development server.
- The original `public/index.html`, `public/assets/app.js` and `public/assets/style.css` remain the separate one-lap check and learning page. The replay does not overwrite those files.

- [Run the one-lap browser check](docs/one-lap-check.md)
- [Database setup and import](database/README.md)
- [Database schema](database/schema.sql)
- [Validation queries](database/validate_import.sql)
- [Project plan and selected features](docs/project-plan.md)
- [Data review and limitations](docs/data-review.md)

If the database is already imported, start with the replay panel guide. Otherwise follow the database guide first. Passwords are entered locally at launch and are not stored in project files.

