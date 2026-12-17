# Sector 44 v1.0 scope

**Completed milestone:** 16 December 2026. This page describes the final first-version scope. Earlier design/review records are indexed in [docs](README.md).

## Purpose

An ICT diploma learning project for F1 fans curious about changing car readings, timing and reported race strategy. The selected replay follows Hamilton at Sepang, with full-field map/timing context and a race-panel design.

## Included in v1.0

| Area | Completed behaviour |
|---|---|
| Replay | Selected 55-lap snapshot, shared clock, all 22 driver markers |
| Telemetry | Hamilton speed, RPM, gear, throttle/brake and reported tyres |
| Timing | Positions, intervals/leader gaps, grid comparison, expanded timing and rolling sectors |
| Context | Cautions, weather, lap-2 wait explanation and brief restart acknowledgement |
| Pits | Recorded/derived windows, schematic lane/team boxes, exit queue and OUT PIT |
| Retirement | Confirmed-result-gated stop estimate, caution wait and illustrative fade |
| Controls | Play/pause/replay, seeking, lap/pit jumps, 1×–20× speeds, fullscreen and responsive controls |
| Simulations | Labelled battery, synchronized opening map and individual cooldown/instruments |
| Data check | Lap Lab charts, quality labels, filtering, pagination and JSON |
| Tooling | PHP/PostgreSQL, reproducible import, startup migration and optional logic tests |

## Technology and learning goal

HTML structures the pages; CSS styles them; JavaScript updates the replay and Canvas. PHP supplies read-only JSON from PostgreSQL and matching snapshots. Python prepares data; PowerShell starts the server. Python/Node are optional developer tools, not runtime requirements.

ChatGPT generated most code. The owner supplied the concept, selected features, tested and guided improvements. The next phase is to study the code and build independent editing skills. See [credits](credits.md), [learning guide](learning-guide.md) and [file guide](file-guide.md).

## Explicit limits

- Hamilton-only detailed telemetry; no arbitrary driver/event selector.
- Packaged snapshot, not a live feed. Coordinates, replay boundaries and pit geometry are approximate.
- Missing physical channels remain missing. Battery and cooldown are labelled simulations.
- Tyre age is usage, not measured wear. Position changes are not an adjudicated list of overtakes.
- Custom strategy, additional detailed telemetry, accounts/login and hosting remain future ideas.
- Engine health, wing damage/angle, measured ERS and measured post-race instruments are unavailable and not claimed.

## Completion

The isolated workspace checked import, source-row consistency, logic and browser behaviour. The owner confirmed the updated dashboard locally, including the final label duration. [Validation details](../tests/README.md) distinguish automated Linux runs from owner-confirmed Windows use. The original feature goal is complete; future additions can be planned separately.
