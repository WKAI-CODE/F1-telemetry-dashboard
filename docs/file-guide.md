# File guide

This catalogue covers **all 113 tracked files** including the README screenshots. A file can be important without running in the browser: setup scripts, source records, tests and documents have separate roles.

No runtime file was moved or renamed. `public/` is the web root; `src/`, `data/` and `database/` are server-side/project inputs. `data/locations-11731/` has 21 files because Hamilton's coordinates come from PostgreSQL.

The extracted `database/import/`, regenerated `database/generated/`, caches and local environment files are ignored, not additional committed runtime files.

## Root files

| File | Category | Purpose |
|---|---|---|
| [.gitignore](../.gitignore) | Git configuration | Keeps local environment files, Python caches and extracted/generated imports out of Git. |
| [CHANGELOG.md](../CHANGELOG.md) | Reference | Completed v1.0 milestone and documentation pass; not a GitHub release/tag. |
| [README.md](../README.md) | Start here | Project identity, v1.0 features, AI credit, data categories, startup and navigation. |

## Browser files

| File | Category | Purpose |
|---|---|---|
| [public/README.md](../public/README.md) | Documentation | Browser-page and endpoint overview. |
| [public/api/field-map.php](../public/api/field-map.php) | Runtime · PHP endpoint | Streams one whitelisted additional-driver map snapshot after identity/clock checks. |
| [public/api/lap.php](../public/api/lap.php) | Runtime · PHP endpoint | Validates a GET lap number and returns one-lap JSON/status codes. |
| [public/api/replay.php](../public/api/replay.php) | Runtime · PHP endpoint | Returns the complete read-only Hamilton replay and matching shared snapshots. |
| [public/assets/app.js](../public/assets/app.js) | Runtime · JavaScript | Lap Lab requests, charts, summaries, filtering, pagination and error handling. |
| [public/assets/images/ferrari-panel-44.webp](../public/assets/images/ferrari-panel-44.webp) | Runtime · generated artwork | Transparent stylised number-44 car illustration; not a technical chassis drawing. |
| [public/assets/replay-context.mjs](../public/assets/replay-context.mjs) | Runtime · context | Weather freshness, marker styles, pit phases and team-box assignment helpers. |
| [public/assets/replay-cooldown-telemetry.mjs](../public/assets/replay-cooldown-telemetry.mjs) | Runtime · simulation | Post-finish speed/RPM/gear/controls and partial battery recovery using simulated return pace. |
| [public/assets/replay-core.mjs](../public/assets/replay-core.mjs) | Runtime · logic | Time/sample lookup, race state, positions, formatting and simulated race battery rules. |
| [public/assets/replay-experience.mjs](../public/assets/replay-experience.mjs) | Runtime · context/simulation | Grid launch lookup, position-change labels, pit-exit queue assignment and cooldown options. |
| [public/assets/replay-field-loader.mjs](../public/assets/replay-field-loader.mjs) | Runtime · loading | Worker-backed geometry builder with error/timeout fallback and pending-request cleanup. |
| [public/assets/replay-field-map.mjs](../public/assets/replay-field-map.mjs) | Runtime · estimates/context | Other-driver positions, pits, caution intervals and confirmed-result-gated retirement display. |
| [public/assets/replay-field-worker.mjs](../public/assets/replay-field-worker.mjs) | Runtime · background worker | Processes geometry requests off the main browser thread. |
| [public/assets/replay-layout.css](../public/assets/replay-layout.css) | Runtime · CSS | Layout refinements, timing tower, weather, status banners, dialogs and mobile dock. |
| [public/assets/replay-map.mjs](../public/assets/replay-map.mjs) | Runtime · estimates/simulation | Circuit/pit geometry and alignment; synchronized opening and cooldown paths. |
| [public/assets/replay-motion.mjs](../public/assets/replay-motion.mjs) | Runtime · estimates | Continuous distance/speed profiles between route and stationary anchors. |
| [public/assets/replay-race-control.mjs](../public/assets/replay-race-control.mjs) | Runtime · recorded context | Resolves active flags/cautions from recorded messages, with explicit release/precedence rules. |
| [public/assets/replay-start-context.mjs](../public/assets/replay-start-context.mjs) | Runtime · explanation | Lap-2 wait/launch and brief lap-3 acknowledgement from reviewed restart boundaries. |
| [public/assets/replay-timing.mjs](../public/assets/replay-timing.mjs) | Runtime · timing | Completed laps, individual finishes, interval relationships and rolling sector cards. |
| [public/assets/replay.css](../public/assets/replay.css) | Runtime · CSS | Base dashboard visual tokens, typography, panels and instruments. |
| [public/assets/replay.mjs](../public/assets/replay.mjs) | Runtime · JavaScript | Replay orchestration: loading, one clock, events, UI rendering, map/gauge/trace drawing. |
| [public/assets/style.css](../public/assets/style.css) | Runtime · CSS | Lap Lab colours, cards, tables, charts and responsive layout. |
| [public/index.html](../public/index.html) | Runtime · HTML | Lap Lab markup and lap-selection form. |
| [public/replay.html](../public/replay.html) | Runtime · HTML | Main dashboard markup, controls, cards and dialogs. |

## PHP helpers

| File | Category | Purpose |
|---|---|---|
| [src/README.md](../src/README.md) | Documentation | Server-helper roles and environment configuration. |
| [src/database.php](../src/database.php) | Runtime · PHP | Creates PDO connection from environment settings; no embedded project password. |
| [src/lap-data.php](../src/lap-data.php) | Runtime · PHP/SQL | Read-only one-lap queries and number/boolean/NULL normalization. |
| [src/replay-data.php](../src/replay-data.php) | Runtime · PHP/SQL | Full-race read-only queries; session/origin checks before attaching JSON snapshots. |

## Packaged data

| File | Category | Purpose |
|---|---|---|
| [data/README.md](../data/README.md) | Data reference | Detailed provenance, formats, quality categories and display conventions. |
| [data/field-11731.json](../data/field-11731.json) | Runtime · recorded/reported | 22-driver identities, position events and final results with source metadata. |
| [data/field-map-11731.json](../data/field-map-11731.json) | Runtime · manifest/estimates | Driver file hashes, counts, grid positions and derived approximate pit windows. |
| [data/locations-11731/1.json](../data/locations-11731/1.json) | Runtime · recorded approximate coordinates | Lando NORRIS #1 (NOR): retained [elapsed_ms,x,y] source points; runtime motion is estimated. |
| [data/locations-11731/10.json](../data/locations-11731/10.json) | Runtime · recorded approximate coordinates | Pierre GASLY #10 (GAS): retained [elapsed_ms,x,y] source points; runtime motion is estimated. |
| [data/locations-11731/11.json](../data/locations-11731/11.json) | Runtime · recorded approximate coordinates | Sergio PEREZ #11 (PER): retained [elapsed_ms,x,y] source points; runtime motion is estimated. |
| [data/locations-11731/12.json](../data/locations-11731/12.json) | Runtime · recorded approximate coordinates | Kimi ANTONELLI #12 (ANT): retained [elapsed_ms,x,y] source points; runtime motion is estimated. |
| [data/locations-11731/14.json](../data/locations-11731/14.json) | Runtime · recorded approximate coordinates | Fernando ALONSO #14 (ALO): retained [elapsed_ms,x,y] source points; runtime motion is estimated. |
| [data/locations-11731/16.json](../data/locations-11731/16.json) | Runtime · recorded approximate coordinates | Charles LECLERC #16 (LEC): retained [elapsed_ms,x,y] source points; runtime motion is estimated. |
| [data/locations-11731/18.json](../data/locations-11731/18.json) | Runtime · recorded approximate coordinates | Lance STROLL #18 (STR): retained [elapsed_ms,x,y] source points; runtime motion is estimated. |
| [data/locations-11731/23.json](../data/locations-11731/23.json) | Runtime · recorded approximate coordinates | Alexander ALBON #23 (ALB): retained [elapsed_ms,x,y] source points; runtime motion is estimated. |
| [data/locations-11731/27.json](../data/locations-11731/27.json) | Runtime · recorded approximate coordinates | Nico HULKENBERG #27 (HUL): retained [elapsed_ms,x,y] source points; runtime motion is estimated. |
| [data/locations-11731/3.json](../data/locations-11731/3.json) | Runtime · recorded approximate coordinates | Max VERSTAPPEN #3 (VER): retained [elapsed_ms,x,y] source points; runtime motion is estimated. |
| [data/locations-11731/30.json](../data/locations-11731/30.json) | Runtime · recorded approximate coordinates | Liam LAWSON #30 (LAW): retained [elapsed_ms,x,y] source points; runtime motion is estimated. |
| [data/locations-11731/31.json](../data/locations-11731/31.json) | Runtime · recorded approximate coordinates | Esteban OCON #31 (OCO): retained [elapsed_ms,x,y] source points; runtime motion is estimated. |
| [data/locations-11731/41.json](../data/locations-11731/41.json) | Runtime · recorded approximate coordinates | Arvid LINDBLAD #41 (LIN): retained [elapsed_ms,x,y] source points; runtime motion is estimated. |
| [data/locations-11731/43.json](../data/locations-11731/43.json) | Runtime · recorded approximate coordinates | Franco COLAPINTO #43 (COL): retained [elapsed_ms,x,y] source points; runtime motion is estimated. |
| [data/locations-11731/5.json](../data/locations-11731/5.json) | Runtime · recorded approximate coordinates | Gabriel BORTOLETO #5 (BOR): retained [elapsed_ms,x,y] source points; runtime motion is estimated. |
| [data/locations-11731/55.json](../data/locations-11731/55.json) | Runtime · recorded approximate coordinates | Carlos SAINZ #55 (SAI): retained [elapsed_ms,x,y] source points; runtime motion is estimated. |
| [data/locations-11731/6.json](../data/locations-11731/6.json) | Runtime · recorded approximate coordinates | Isack HADJAR #6 (HAD): retained [elapsed_ms,x,y] source points; runtime motion is estimated. |
| [data/locations-11731/63.json](../data/locations-11731/63.json) | Runtime · recorded approximate coordinates | George RUSSELL #63 (RUS): retained [elapsed_ms,x,y] source points; runtime motion is estimated. |
| [data/locations-11731/77.json](../data/locations-11731/77.json) | Runtime · recorded approximate coordinates | Valtteri BOTTAS #77 (BOT): retained [elapsed_ms,x,y] source points; runtime motion is estimated. |
| [data/locations-11731/81.json](../data/locations-11731/81.json) | Runtime · recorded approximate coordinates | Oscar PIASTRI #81 (PIA): retained [elapsed_ms,x,y] source points; runtime motion is estimated. |
| [data/locations-11731/87.json](../data/locations-11731/87.json) | Runtime · recorded approximate coordinates | Oliver BEARMAN #87 (BEA): retained [elapsed_ms,x,y] source points; runtime motion is estimated. |
| [data/opening-motion-30.json](../data/opening-motion-30.json) | Runtime · recorded input | Lawson opening speed profile used to calculate a corrected display path. |
| [data/pit-order-11731.json](../data/pit-order-11731.json) | Runtime · source/schematic | Reviewed team garage groups and schematic route fractions; not surveyed pit coordinates. |
| [data/race-control-11731.json](../data/race-control-11731.json) | Runtime · recorded | 328 race-control messages on the shared replay clock. |
| [data/timing-11731.json](../data/timing-11731.json) | Runtime · recorded/calculated | Field lap/interval records, inferred neighbours and approximate individual finish boundaries. |
| [data/weather-11731.json](../data/weather-11731.json) | Runtime · recorded | 254 weather observations and source/clock metadata. |

## Database and import

| File | Category | Purpose |
|---|---|---|
| [database/README.md](../database/README.md) | Setup/reference | pgAdmin import steps, expected row counts, data meanings and regeneration. |
| [database/TESTING.md](../database/TESTING.md) | Validation record | Initial embedded-engine import checks and later native PostgreSQL migration checks. |
| [database/hamilton-import.zip](../database/hamilton-import.zip) | Import · reproducible archive | SQL import, manifest, validation and reviewed CSV/provenance subset; extract once for pgAdmin. |
| [database/migrations/001_control_quality.sql](../database/migrations/001_control_quality.sql) | Startup · SQL migration | Idempotent stricter raw-control guards; validates without repairing source rows. |
| [database/schema.sql](../database/schema.sql) | Import · SQL | Schema, tables, relations, quality constraints, indexes and lap-summary view. |
| [database/test_results.json](../database/test_results.json) | Validation record | Machine-readable import and quality-migration results from recorded runs. |
| [database/validate_import.sql](../database/validate_import.sql) | Validation · SQL | Dataset invariants and row-count checks to execute in the project database. |

## Documentation

| File | Category | Purpose |
|---|---|---|
| [docs/README.md](../docs/README.md) | Documentation | Current-guides and historical-review index. |
| [docs/car-art.md](../docs/car-art.md) | Art attribution | Generated illustration provenance, runtime asset and original edit prompt. |
| [docs/credits.md](../docs/credits.md) | Current guide | Owner/ChatGPT roles, source/art credit and suggested repository About text/topics. |
| [docs/data-review.md](../docs/data-review.md) | Historical research | Pre-build research and timing discrepancies; older future-work statements are stage-specific. |
| [docs/file-guide.md](../docs/file-guide.md) | Current guide | This complete file catalogue, including itself. |
| [docs/final-bug-fixes.md](../docs/final-bug-fixes.md) | Dated repair record | Worker/fallback, timeline, raw-control guards and expanded Replay again repairs. |
| [docs/high-priority-fixes.md](../docs/high-priority-fixes.md) | Dated repair record | Pit-motion repair, shared cooldown model and Lap Lab redesign; later fixes are linked. |
| [docs/images/dashboard-overview.webp](../docs/images/dashboard-overview.webp) | Documentation · screenshot | Owner-supplied overview of the local replay dashboard, used in the README. |
| [docs/images/expanded-timing.webp](../docs/images/expanded-timing.webp) | Documentation · screenshot | Owner-supplied full-field timing view with intervals, lap comparisons and status. |
| [docs/images/safety-car.webp](../docs/images/safety-car.webp) | Documentation · screenshot | Owner-supplied Safety Car view showing the amber circuit, caution banner and pit labels. |
| [docs/learning-guide.md](../docs/learning-guide.md) | Current guide | Beginner reading order through HTML/CSS/JavaScript/PHP/SQL and the replay. |
| [docs/motion-review.md](../docs/motion-review.md) | Review/reference | Lawson corrections, map gaps, retirement/finish handling and pit-exit queue decisions. |
| [docs/one-lap-check.md](../docs/one-lap-check.md) | Current guide | Lap Lab usage, API/data flow, connection settings and quality labels. |
| [docs/one-lap-test-results.json](../docs/one-lap-test-results.json) | Validation record | Machine-readable earlier one-lap data-flow results; not a new test run. |
| [docs/one-lap-testing.md](../docs/one-lap-testing.md) | Validation record | Earlier one-lap API tests plus the Lap Lab redesign checks. |
| [docs/opening-start-context.md](../docs/opening-start-context.md) | Current reference | Wait/start explanation evidence and phase boundaries; brief racing-message expiry. |
| [docs/pit-order-2026.md](../docs/pit-order-2026.md) | Review/reference | Source garage allocation interpretation and schematic spacing limits. |
| [docs/project-plan.md](../docs/project-plan.md) | Current scope | Completed v1.0 feature contract, limits and next learning goal. |
| [docs/replay-panel.md](../docs/replay-panel.md) | Current guide | Replay controls, data rules, geometry, simulation behaviour and validation summary. |
| [docs/replay-test-results.json](../docs/replay-test-results.json) | Validation record | Accumulated replay/data/browser results; distinguish current logic counts from earlier runs. |
| [docs/repository-review.md](../docs/repository-review.md) | Review record | This organization pass: scope, checks, unchanged runtime/data and remaining metadata tasks. |
| [docs/safety-car-review.md](../docs/safety-car-review.md) | Review/reference | Recorded timing changes, pit cycles, problem cars and authorised-unlapping context. |
| [docs/setup.md](../docs/setup.md) | Current guide | Requirements, first run, connection settings, updates, stashed edits and troubleshooting. |

## Developer tools

| File | Category | Purpose |
|---|---|---|
| [tools/README.md](../tools/README.md) | Documentation | Tool roles and which are optional. |
| [tools/build-field-map.py](../tools/build-field-map.py) | Optional developer · Python | Captures/caches source API data and prepares location snapshots for deliberate review. |
| [tools/build_database_import.py](../tools/build_database_import.py) | Optional developer · Python | Regenerates the SQL/ZIP from included reviewed source files without network/database access. |
| [tools/dev-router.php](../tools/dev-router.php) | Runtime launch · PHP | Public-file routing and explicit 404 handling. |
| [tools/migrate-database.php](../tools/migrate-database.php) | Startup · PHP CLI | Runs the reviewed quality migration safely; skips empty schema and refuses the wrong database. |
| [tools/start-dev.ps1](../tools/start-dev.ps1) | Runtime launch · PowerShell | Local password prompt, migration and PHP loopback server; accepts PHP-folder/port options. |

## Tests and fixtures

| File | Category | Purpose |
|---|---|---|
| [tests/README.md](../tests/README.md) | Documentation | Logic-test command, validation evidence and platform/coverage limitations. |
| [tests/fixtures/README.md](../tests/fixtures/README.md) | Test documentation | Origins/purpose of compact geometry and Hamilton-opening sample fixtures. |
| [tests/fixtures/hamilton-opening.json](../tests/fixtures/hamilton-opening.json) | Test-only data | 472 retained original Hamilton opening samples and movement anchor. |
| [tests/fixtures/sepang-map.json](../tests/fixtures/sepang-map.json) | Test-only data | Compact reference/pit/final-location subset; not an additional runtime feed. |
| [tests/replay-context.test.mjs](../tests/replay-context.test.mjs) | Optional logic test | Weather freshness, labels, pit badges and marker scaling. |
| [tests/replay-cooldown-telemetry.test.mjs](../tests/replay-cooldown-telemetry.test.mjs) | Optional logic test | Shared simulated map/instruments, pit limit, partial charging and parked values. |
| [tests/replay-core.test.mjs](../tests/replay-core.test.mjs) | Optional logic test | Lookup, missing controls, state, clock, positions and simulated battery rules. |
| [tests/replay-experience.test.mjs](../tests/replay-experience.test.mjs) | Optional logic test | Grid launch, position change and deterministic cooldown profiles. |
| [tests/replay-field-loader.test.mjs](../tests/replay-field-loader.test.mjs) | Optional logic test | Worker failures/timeouts, fallback and request cleanup. |
| [tests/replay-field-map.test.mjs](../tests/replay-field-map.test.mjs) | Optional logic test | Per-driver maps, pit context, gaps and retirement display. |
| [tests/replay-map.test.mjs](../tests/replay-map.test.mjs) | Optional logic test | Schematic circuit/pit joins, immutable inputs and cooldown geometry. |
| [tests/replay-motion.test.mjs](../tests/replay-motion.test.mjs) | Optional logic test | Continuous speed/distance, stops, ramps and source-time anchors. |
| [tests/replay-opening-queue.test.mjs](../tests/replay-opening-queue.test.mjs) | Optional logic test | Shared opening signal, queue continuity, garage assignment and caution-gated fade. |
| [tests/replay-pit-order.test.mjs](../tests/replay-pit-order.test.mjs) | Optional logic test | Garage allocation, service anchors and teammate parking. |
| [tests/replay-race-control.test.mjs](../tests/replay-race-control.test.mjs) | Optional logic test | Recorded caution precedence, local flags, SC/VSC transitions and release. |
| [tests/replay-start-context.test.mjs](../tests/replay-start-context.test.mjs) | Optional logic test | Wait/launch/lap-3 phases, short expiry, fallback, seeking and no future labels. |
| [tests/replay-timing.test.mjs](../tests/replay-timing.test.mjs) | Optional logic test | Intervals, completed-lap comparison, rolling sectors and individual finishes. |
