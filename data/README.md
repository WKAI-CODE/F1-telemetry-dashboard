# Replay snapshots

## Position-only field snapshot

`field-11731.json` adds all 22 drivers' position records to the replay. It does not add their telemetry or map coordinates, and requires no PostgreSQL migration/import.

The snapshot was retrieved on 14 December 2026 from these primary API endpoints:

- https://api.openf1.org/v1/drivers?session_key=11731
- https://api.openf1.org/v1/position?session_key=11731
- https://api.openf1.org/v1/session_result?session_key=11731

It contains session/meeting identifiers, the same UTC origin as the existing import, driver metadata, 880 position events and final classification/status fields. Captured-response SHA256 hashes and source URLs are included. Event timestamps were converted to seconds from `2026-10-04T08:33:00.114000Z`; events before replay start remain negative so initial positions can be selected without inventing a grid.

Hamilton's 47 position events were checked against the existing imported dataset and match exactly. Each driver's event list is sorted by timestamp. The PHP data layer only attaches this snapshot when the imported session identifier and exact clock origin match.

The browser chooses the last recorded event at or before the replay time. Source updates are asynchronous: duplicate ranks can briefly appear, and are highlighted rather than replaced with invented positions. Drivers without an event yet remain unknown. DNF/DNS/DSQ statuses and final classification are shown only at the end of this Hamilton replay, under an explicit final-classification heading; they are not used to invent retirement timestamps.

This file is outside the public web directory. PHP includes its data in the existing replay JSON response; the browser makes no live OpenF1 calls. Additional telemetry feeds can be integrated separately later. Full-field map coordinates now have their own snapshots below.


## Race-control snapshot

`race-control-11731.json` contains 328 recorded messages retrieved on 15 December 2026 from https://api.openf1.org/v1/race_control?session_key=11731. Its metadata includes the session/meeting identifiers, matching replay UTC origin, source URL and captured-response SHA256. Messages retain UTC dates, flag, scope, marshal sector, driver/lap numbers and text; replay offsets use the same origin as the database. Pre-start messages remain negative.

The PHP layer only attaches this snapshot when both the session identifier and exact replay origin match. No database import or live browser API call is required. A missing/mismatched snapshot displays STATUS UNAVAILABLE.

The browser derives an active state from recorded messages: track clear, local/track yellow, safety car, SC in this lap, VSC, VSC ending, red or chequered flag. SC/VSC remains active until an explicit track-level release; local clears do not end it. Pit-exit green lights and driver-specific flags do not clear the track. TRACK CLEAR means no active cautions in the recorded messages, rather than an independently measured track condition. Marshal sectors are smaller flag zones, not the three lap timing sectors. Source field definitions: https://openf1.org/docs/#race-control.


## Full-field map snapshots

`field-map-11731.json` is the clock-matched manifest for all 22 drivers and 73 pit visits. Hamilton continues using the original 24,404 database location samples and reviewed pit windows. `locations-11731/<driver>.json` supplies the other 21 drivers: 512,757 captured location rows reduced to 150,129 retained recorded points, about 3.1 MB in total. No coordinate is resampled in the files. Each `[elapsed_ms,x,y]` triple is an exact source sample; samples are retained at least 0.75 seconds apart, plus the final point. Runtime interpolation and circuit/pit alignment are calculated display estimates. The 1.5-second freshness/gap rule remains in force.

Sources are the OpenF1 `location` and `pit` endpoints for session 11731. Each driver snapshot includes its exact filtered request URL, captured-response SHA256, source row count, and shared origin. The manifest includes snapshot-file hashes. Browser/API validation compares every retained point against the raw response. Field data is rejected if its session, driver or exact UTC origin differs from the main replay.

For other drivers, pit windows are **derived estimates**: the captured `pit.date` behaves as the exit timestamp when cross-checked against Hamilton's reviewed stops; subtracting `lane_duration` gives an approximate entry, agreeing with Hamilton within 0.03 seconds. This interpretation is documented rather than treated as certified timing. Hamilton keeps the reviewed database bounds. Grid anchors follow the recorded initial timing order but their geometric spacing is illustrative. A STOPPED badge means approximate coordinates have stayed within 10 source units for at least 8 seconds; it is not a retirement timestamp.

The read-only `public/api/field-map.php?driver=<number>` endpoint streams a whitelisted snapshot, separate from Hamilton's main replay JSON. It rejects invalid drivers/methods. Loading three snapshots at a time and preparing geometry in a module worker keeps Hamilton playback usable during field loading. A failed driver snapshot can be retried independently. Names are optional, and hovering a dot or focusing a tower row identifies the car while Hamilton telemetry stays selected.

Only Hamilton has a simulated cooldown after the recorded finish; other dots are hidden during that explicitly simulated extension. They are not given invented post-race trajectories.

Optional developer regeneration (Python standard library only):

```powershell
python .\tools\build-field-map.py --cache C:\Temp\f1-map-api-cache
```

This uses the existing reviewed manifest and Hamilton pit bounds. Review new captures and rerun the tests before replacing published snapshots. Python is not required to run the dashboard. Endpoint field definitions: https://openf1.org/docs/#location and https://openf1.org/docs/#pit.
