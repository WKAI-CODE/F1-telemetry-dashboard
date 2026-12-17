# Import the reviewed Hamilton data

This is the reviewed database foundation used by the replay dashboard and Lap Lab.

The import contains the reviewed Hamilton / Sepang snapshot: 55 laps, 24,017 car readings, 24,404 approximate location readings, three tyre stints, two pit visits, 165 sector events and 47 position-state messages. No battery readings are invented.

## 1. Get the project update

Open your existing project in VS Code:

`C:\Python self learning\F1 dashboard`

In its PowerShell terminal, run:

```powershell
git status --short
git pull --ff-only
```

If Git reports conflicting local changes, stop and keep the message so we can preserve your work. There is no need to clone another project folder.

## 2. Extract the import

Run once from the same project terminal:

```powershell
Expand-Archive -LiteralPath ".\database\hamilton-import.zip" -DestinationPath ".\database\import"
```

If that folder was already extracted, reuse it. The extracted files are ignored by Git because the original ZIP is already tracked.

The main file is now:

`C:\Python self learning\F1 dashboard\database\import\hamilton_import.sql`

## 3. Create the project database in pgAdmin

1. Expand your working PostgreSQL server.
2. Right-click **Databases -> Create -> Database**.
3. Enter **f1_telemetry** for the database name.
4. Use your existing `postgres` account as owner for this local setup step.
5. Click **Save**.

This creates a separate database for the project. Your earlier connection check used the existing `postgres` maintenance database; the project import deliberately refuses to run there.

## 4. Run the whole import

1. Right-click **f1_telemetry -> Query Tool**.
2. Confirm that the Query Tool connection is **f1_telemetry**.
3. Use **Open File** to open the extracted `hamilton_import.sql`.
4. Clear any text selection so the complete script is selected for execution.
5. Execute the **entire script** (Execute Script / F5). Use script execution, not just execution of the statement under the cursor.
6. Look for **Hamilton import complete** in the final result and a successful COMMIT in Messages.

The file includes schema, rows and validation in one transaction. A failing statement or validation prevents a successful commit. If the session remains in an aborted transaction after an error, run `ROLLBACK;` before trying again and send the error message.

This uses ordinary SQL `INSERT` batches, so it does not need psql-only commands, server file permissions, COPY paths or your password inside a file. On a small laptop, allow time for the script to finish before clicking Execute again.

## 5. Verify and inspect

Open and execute `database/validate_import.sql` in the same database. Expected rows:

| Table | Rows |
|---|---:|
| laps | 55 |
| telemetry_samples | 24,017 |
| location_samples | 24,404 |
| tyre_stints | 3 |
| pit_stops | 2 |
| sector_events | 165 |
| position_events | 47 |

For your first useful SQL query:

```sql
SELECT lap_number, reported_lap_time_s, position_at_end,
       compound, reported_tyre_age_lap_end
FROM f1.lap_summary
WHERE race_id = 1 AND driver_id = 1
ORDER BY lap_number;
```

Refresh **Schemas -> f1 -> Tables** in the Object Explorer if the tables do not appear immediately. The tables are in the `f1` schema, not `public`.

## How the tables connect

| Table | Job |
|---|---|
| races | Event and approximate UTC replay bounds |
| drivers | Driver name and abbreviation |
| race_entries | Driver's car number, team and result in this event |
| tyre_stints | Reviewed compound sequence and reported lap age |
| laps | Reported times, position, tyre age and approximate replay windows |
| sector_events | Timestamped sector progress with quality labels |
| telemetry_samples | Speed, RPM, gear, controls and raw control values |
| location_samples | Approximate map coordinates |
| pit_stops | Entry, exit, lane time, standstill and display switch convention |
| position_events | Position states, including the initial pre-race P2 |
| source_datasets | Source URLs, hashes and review provenance |

The internal IDs for this snapshot are `race_id = 1` and `driver_id = 1`. The OpenF1 identifiers remain separate: meeting `1308`, session `11731`, car `44`.

## Important data meanings

- Timestamps are stored as `TIMESTAMPTZ`. Match telemetry, coordinates and events using UTC; event labels can later display Malaysia time.
- Lap start/end windows are approximate. Keep reported lap-duration numbers separate; do not stretch samples or derive the absolute replay clock by summing durations.
- The separate export's `sesT`, `lST` and `lSD` are excluded from absolute replay joins because of the reviewed clock discrepancy.
- Missing controls stay `NULL`, never zero or `true`. Raw `104` values and quality flags are preserved. There are 43 invalid throttle readings and 70 invalid brake readings across 70 rows.
- Lap 2 sector 3 is still missing. Its recorded value is `NULL`; the separate calculated remainder is `145.264` seconds. Lap 1 sector 1 is labelled provider-only.
- Tyre age is reported completed-lap usage, not a wear percentage. Lap-based stints describe the reported lap records; for a live display during the pit visit, use the separate pit-exit switch event rather than switching immediately at a lap boundary. The fitting instant is unknown.
- Position messages are not a count of overtakes. DRS is unavailable; it is not measured Active Aero data.
- The implemented battery display is clearly labelled simulated and is separate from these records.

## Repeating the import

Existing primary keys are skipped with `ON CONFLICT DO NOTHING`; rows are not duplicated or deleted. Validation runs again. This is not a repair tool for manually changed rows, and it does not overwrite an existing dataset with new measurements. Schema changes will need a deliberate later migration.

The ZIP contains the reviewed source CSV subset and its manifests so the import can be reproduced:

```powershell
python tools/build_database_import.py --source-dir database/import/source
```

Rebuilding does not connect to PostgreSQL or call external APIs. It recreates the ZIP and an ignored `database/generated` directory.

Sources and their original data rights are recorded in the manifest and [data review](../docs/data-review.md). The private project dataset is not a new independent sensor recording.

## Updating an existing installation

After pulling the final bug-fix update, stop and restart PHP through `tools/start-dev.ps1`. It automatically applies `database/migrations/001_control_quality.sql` to add stricter raw-control quality checks without changing any race rows. No re-import is needed. Fresh import archives already have these named guards. [Details and troubleshooting](../docs/final-bug-fixes.md).
