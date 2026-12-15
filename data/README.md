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

This file is outside the public web directory. PHP includes its data in the existing replay JSON response; the browser makes no live OpenF1 calls. Additional driver telemetry/map feeds can be integrated separately later.


## Race-control snapshot

`race-control-11731.json` contains 328 recorded messages retrieved on 15 December 2026 from https://api.openf1.org/v1/race_control?session_key=11731. Its metadata includes the session/meeting identifiers, matching replay UTC origin, source URL and captured-response SHA256. Messages retain UTC dates, flag, scope, marshal sector, driver/lap numbers and text; replay offsets use the same origin as the database. Pre-start messages remain negative.

The PHP layer only attaches this snapshot when both the session identifier and exact replay origin match. No database import or live browser API call is required. A missing/mismatched snapshot displays STATUS UNAVAILABLE.

The browser derives an active state from recorded messages: track clear, local/track yellow, safety car, SC in this lap, VSC, VSC ending, red or chequered flag. SC/VSC remains active until an explicit track-level release; local clears do not end it. Pit-exit green lights and driver-specific flags do not clear the track. TRACK CLEAR means no active cautions in the recorded messages, rather than an independently measured track condition. Marshal sectors are smaller flag zones, not the three lap timing sectors. Source field definitions: https://openf1.org/docs/#race-control.
