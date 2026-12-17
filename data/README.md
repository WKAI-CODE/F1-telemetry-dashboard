# Replay snapshots

**Current v1.0 data reference.** These files are packaged snapshots, not a live feed. Source metadata and calculated/simulated display conventions are documented below. See [credits](../docs/credits.md), [file descriptions](../docs/file-guide.md#packaged-data) and the [documentation index](../docs/README.md).

## Position-only field snapshot

`field-11731.json` adds all 22 drivers' position records to the replay. It does not add their telemetry or map coordinates, and requires no PostgreSQL migration/import.

The snapshot was retrieved on 14 December 2026 from these primary API endpoints:

- https://api.openf1.org/v1/drivers?session_key=11731
- https://api.openf1.org/v1/position?session_key=11731
- https://api.openf1.org/v1/session_result?session_key=11731

It contains session/meeting identifiers, the same UTC origin as the existing import, driver metadata, 880 position events and final classification/status fields. Captured-response SHA256 hashes and source URLs are included. Event timestamps were converted to seconds from `2026-10-04T08:33:00.114000Z`; events before replay start remain negative so initial positions can be selected without inventing a grid.

Hamilton's 47 position events were checked against the existing imported dataset and match exactly. Each driver's event list is sorted by timestamp. The PHP data layer only attaches this snapshot when the imported session identifier and exact clock origin match.

The browser chooses the last recorded event at or before the replay time. Source updates are asynchronous: duplicate ranks can briefly appear, and are highlighted rather than replaced with invented positions. Drivers without an event yet remain unknown. Final classification and DNS/DSQ are shown at the recorded race finish. A confirmed final DNF can also gate an earlier, explicitly estimated retirement display time, using the terminal-location method below; this does not supply an official retirement timestamp.

This file is outside the public web directory. PHP includes its data in the existing replay JSON response; the browser makes no live OpenF1 calls. Additional telemetry feeds can be integrated separately later. Full-field map coordinates now have their own snapshots below.


## Race-control snapshot

`race-control-11731.json` contains 328 recorded messages retrieved on 15 December 2026 from https://api.openf1.org/v1/race_control?session_key=11731. Its metadata includes the session/meeting identifiers, matching replay UTC origin, source URL and captured-response SHA256. Messages retain UTC dates, flag, scope, marshal sector, driver/lap numbers and text; replay offsets use the same origin as the database. Pre-start messages remain negative.

The PHP layer only attaches this snapshot when both the session identifier and exact replay origin match. No database import or live browser API call is required. A missing/mismatched snapshot displays STATUS UNAVAILABLE.

The browser derives an active state from recorded messages: track clear, local/track yellow, safety car, SC in this lap, VSC, VSC ending, red or chequered flag. SC/VSC remains active until an explicit track-level release; local clears do not end it. Pit-exit green lights and driver-specific flags do not clear the track. TRACK CLEAR means no active cautions in the recorded messages, rather than an independently measured track condition. Marshal sectors are smaller flag zones, not the three lap timing sectors. Source field definitions: https://openf1.org/docs/#race-control.


## Full-field map snapshots

`field-map-11731.json` is the clock-matched manifest for all 22 drivers and 73 pit visits. Hamilton continues using the original 24,404 database location samples and reviewed pit windows. `locations-11731/<driver>.json` supplies the other 21 drivers: 512,757 captured location rows reduced to 150,129 original retained recorded points (plus the 239-point finish tail described below), about 3.1 MB in total. No coordinate is resampled in the files. Each `[elapsed_ms,x,y]` triple is an exact source sample; samples are retained at least 0.75 seconds apart, plus the final point. Runtime interpolation and circuit/pit alignment are calculated display estimates. Map display interpolation allows valid retained gaps up to 2.5 seconds; recorded telemetry keeps the 1.5-second freshness rule.

Sources are the OpenF1 `location` and `pit` endpoints for session 11731. Each driver snapshot includes its exact filtered request URL, captured-response SHA256, source row count, and shared origin. The manifest includes snapshot-file hashes. Browser/API validation compares every retained point against the raw response. Field data is rejected if its session, driver or exact UTC origin differs from the main replay.

For other drivers, pit windows are **derived estimates**: the captured `pit.date` behaves as the exit timestamp when cross-checked against Hamilton's reviewed stops; subtracting `lane_duration` gives an approximate entry, agreeing with Hamilton within 0.03 seconds. This interpretation is documented rather than treated as certified timing. Hamilton keeps the reviewed database bounds. Grid anchors follow the recorded initial timing order but their geometric spacing is illustrative. A STOPPED badge means approximate coordinates have stayed within 10 source units for at least 8 seconds; it is not a retirement timestamp.

The read-only `public/api/field-map.php?driver=<number>` endpoint streams a whitelisted snapshot, separate from Hamilton's main replay JSON. It rejects invalid drivers/methods. Loading three snapshots at a time and preparing geometry in a module worker keeps Hamilton playback usable during field loading. A failed driver snapshot can be retried independently. Names are optional, and hovering a dot or focusing a tower row identifies the car while Hamilton telemetry stays selected.

All 19 classified finishers now have explicitly simulated cooldown/pit-return paths after their own final-lap boundary. Their starting points come from their last usable mapped locations; animation durations and exact parking spacing are invented, while team order follows the FIA allocation below. DNF drivers remain excluded. Recorded arrays are unchanged.

Optional developer regeneration (Python standard library only):

```powershell
python .\tools\build-field-map.py --cache C:\Temp\f1-map-api-cache
```

This uses the existing reviewed manifest and Hamilton pit bounds. Review new captures and rerun the tests before replacing published snapshots. Python is not required to run the dashboard. Endpoint field definitions: https://openf1.org/docs/#location and https://openf1.org/docs/#pit.


## Estimated retirement and recovery display

The final result confirms DNF for Bottas (#77), Albon (#23) and Russell (#63), but these snapshots do not certify retirement or crane-removal UTC times. Terminal stationary detection still requires a feed covering the finish, a stationary tail of at least 30 seconds and an eight-second continuous confirmation. Map gaps over 2.5 seconds restart that confirmation. Temporary stops never imply DNF without the final result.

After confirmation, the display waits for an active recorded SC/VSC period, then fades/shrinks the stationary marker for six replay seconds. If the car stops during an existing caution, no new deployment is required. If no recorded caution matches, the stopped marker remains; the replay does not invent a recovery.

| Driver | Terminal stop | Confirmation | Fade begins | Dot removed / DNF display |
|---|---:|---:|---:|---:|
| Bottas #77 | 1136.023 | 1144.023 | 1155.886 | 1161.886 |
| Albon #23 | 4793.786 | 4801.786 | 4801.786 | 4807.786 |
| Russell #63 | 5753.147 | 5761.147 | 5761.147 | 5767.147 |

All times are replay seconds. The caution comes from recorded messages, while the fade/removal is an illustrative recovery animation, not a reported marshal action. Source ranks and raw locations remain unchanged. Backward seeking recomputes the same stop/wait/fade state.


## Recorded weather

`weather-11731.json` packages 254 observations retrieved on 15 December 2026 from https://api.openf1.org/v1/weather?session_key=11731. The captured response SHA256 is `a2f1c46e8d0b764804361739d1f8c82c262bd0c4c057fa43d474761887301168`. Metadata binds it to session 11731 and UTC origin `2026-10-04T08:33:00.114000Z`. PHP only attaches a matching snapshot.

Track/air temperature uses °C, wind speed m/s, wind direction degrees, pressure mbar and humidity %. The interface holds the latest past observation for at most 180 seconds; it neither invents missing values nor interpolates future weather. Hover details expose observation time/age and supplied wind direction. During post-race simulation, weather stays at the recorded-finish lookup. Source definitions: https://openf1.org/docs/#weather.

## Display quality and pit exits

Raw retained samples remain exact source points, including invalid coordinates. Runtime display preparation rejects locations far outside both circuit and pit-route geometry, prevents interpolation through invalid spans, uses the shortest opening offset around the circuit wrap, and applies a bounded local fit to valid on-track spans. Lawson’s reviewed corrupt opening periods also use his recorded speed and an illustrative grid anchor. See [motion-review.md](../docs/motion-review.md). This changes calculated display positions, not raw feed data.

OUT PIT lasts eight replay seconds after each pit exit and is a UI indication, not a new official feed state. Hamilton uses reviewed pit bounds; the other drivers retain the derived approximate windows described above.


## Field timing and individual finishes (16 December update)

`timing-11731.json` packages 21,448 interval observations and 1,145 lap rows for all 22 drivers. Source URLs/hashes are included: `intervals?session_key=11731` (captured 16 December) and the previously captured `laps?session_key=11731`. It retains source interval/gap values, including +1 LAP strings and nulls. Provider definitions: https://openf1.org/docs/#intervals and https://openf1.org/docs/#laps.

Each compact interval row is `[elapsed_s, interval, gap_to_leader, ahead_number_at_observation, leader_number_at_observation]`. The final two fields are calculated from the position events at that observation; ambiguity stays null. The UI accepts observations up to 30 seconds old only when the inferred neighbour/leader still matches the displayed unique order. It does not derive race gaps from map geometry. Lap Δ compares the same numbered completed lap against the car ahead; future lap results are hidden.

Finisher times are approximate `date_start + lap_duration` for lap 55, with Hamilton’s reviewed database boundary retained. Three DNF drivers have no finish-return time. The later finishers require additional real location coverage beyond Hamilton’s original cutoff. A shared captured location response from 10:20:22.100Z to 10:20:48Z supplies 239 additional retained exact source points, with no original points removed. Each changed snapshot and the manifest include tail source/hash/counts; per-file SHA256 and retained row counts are updated. Total additional-driver retained points: 150,368. Original capture counts remain labelled as original source rows.

`opening-motion-30.json` stores Lawson’s recorded opening speed profile from the clock-matched `car_data` endpoint, source URL and response hash. Its grid-approach/departure display is calculated, not another physical location feed. This corrects his corrupt opening coordinate spans without inventing measured telemetry. See [motion-review.md](../docs/motion-review.md).

DNF recovery display uses the stationary confirmation followed by recorded SC/VSC and a six-second fade, as documented above. This is retrospective animation, not a live official retirement or marshal-removal announcement.


## FIA pit-team allocation

`pit-order-11731.json` records the eleven team garage groups from FIA Document 7 (01 October 2026), page 3, reviewed on 16 December. It includes the original FIA URL, API-host retrieval URL, PDF response SHA256, source version, team/drivers, garage numbers and a schematic normalized route fraction. The allocation strip follows its printed FAST LANE chevrons from Cadillac toward McLaren. The table and interpretation are documented in [pit-order-2026.md](../docs/pit-order-2026.md).

An observed service plateau within a recorded pit visit is mapped to the assigned team fraction, with monotone approach/departure and original times. In the five lap-2 visits held across the restart, the long exit-queue pause uses a separate anchor beyond the garages; a shorter preceding service stop remains at the box if observed. No service stop is inserted if no plateau is observed. Post-race returns park within the team’s area with small teammate offsets. Garage assignment is researched; precise box coordinates, normalized spacing and post-race parking are schematic. The PHP layer only attaches a snapshot matching the imported session and exact UTC origin. No database re-import or live runtime API request is required.


## Opening view and cooldown pace

The source’s first minute is a staggered pit-lane release. The user-selected first-opening map now illustrates a synchronized launch at 5.522 s, easing back to the recorded map clock by 120 s. It is labelled simulated and changes no telemetry, timing ranks, sector events or source timestamps. Default/Restart is 0:00. Grid launch navigates to the later recorded restart around 390.083 s (not a certified lights-out timestamp). Pit service and wait timing remain recorded.

Position-change arrows subtract the current/final rank from the original grid position in the reviewed manifest. DNF/DNS/DSQ outcomes remain explicit. No final rank is derived from cooldown coordinates. Cooldown durations and local pace variations are deterministic simulations keyed by driver number, not recovered post-race telemetry. Source samples, timestamps, classifications and database rows are unchanged.


The lap-2 queue assignments are derived from the reviewed pit manifest: visits beginning before and ending after the 390.083 s grid launch. Their longest low-motion plateau of at least six seconds is treated as the exit wait, with any shorter observed preceding service plateau anchored separately. Queue spacing near the route endpoint is schematic. See [motion-review.md](../docs/motion-review.md) for all five observed windows and the explicit distinction between service stops and pit-exit waiting.

## Cooldown instruments

`public/assets/replay-cooldown-telemetry.mjs` generates Hamilton’s post-finish instruments and partial battery recovery locally from the simulated return pace. No additional measured telemetry was obtained or inserted. The panel and notes label these readings simulated; source CSV/JSON/database rows remain unchanged. Rules, limits and sampling are documented in [replay-panel.md](../docs/replay-panel.md).

## High-priority motion fixes and Lap Lab

No source snapshot, CSV, database row, garage allocation or recorded event boundary changes in this update. Race pit motion uses smooth estimated distance profiles around retained service/exit-queue plateaux, replacing raw cumulative jitter playback. Cooldown uses one simulated speed profile for its dot and instruments, including an 80 km/h pit limit and gradual parking. The distance-dependent return takes longer than the old fixed short pit duration. Lap Lab charts and summaries are calculated only from the existing per-lap API; missing values stay missing. See [fix validation](../docs/high-priority-fixes.md).
