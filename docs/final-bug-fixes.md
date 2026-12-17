# Final five review fixes

16 December 2026. This update resolves the five review findings left after the high-priority motion fixes. Features are complete for the first version. The owner subsequently confirmed the updated dashboard locally on Windows/PHP 8.6; automated coverage remains the Linux environment described below.

## Update and run

Stop an existing PHP server with **Ctrl+C**. In the project PowerShell terminal:

```powershell
git pull --ff-only
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-dev.ps1
```

Enter your database password locally as usual, then open `http://127.0.0.1:8000/replay.html` and refresh with **Ctrl+F5**.

The launcher now runs `tools/migrate-database.php` before starting the web server. Existing imports receive two stricter control-quality constraints automatically. The migration preserves every recorded row and is safe to repeat. Fresh imports already contain the named checks. **No database re-import or manual row editing is needed.**

If the project tables have not been imported yet, the helper skips the migration and keeps the normal import workflow. If an existing row was manually made inconsistent, validation fails and the transaction rolls back; the script does not guess a replacement or edit that row. A generic error directs you here. Check the local connection settings or inspect the existing data in pgAdmin; do not post a password in chat. The ordinary project owner account from setup can apply the constraints.

For an installation started outside the supplied launcher, the same migration can be run once in pgAdmin Query Tool, connected to **f1_telemetry**, by executing all of `database/migrations/001_control_quality.sql`. The launcher is the recommended path.

## What changed

| Finding | Result |
|---|---|
| Worker construction/loading failure | Worker creation, init, message, runtime-error and timeout failures fall back to the same local map builder. Pending requests settle, loading cleanup always runs and retry remains usable. |
| Missing optional position data | Hamilton-only playback continues with recorded database positions and finish position. The map clearly says position data is unavailable; other drivers are not invented. Missing field maps also leave Hamilton usable. |
| Focused timeline thumb | Only active pointer/keyboard scrubbing suspends thumb updates. Releasing the pointer/key resumes synchronization while focus can remain on the slider. |
| Raw-control NULL loophole | Named constraints require non-NULL raw values when a control is marked recorded. Unavailable controls remain allowed to have NULL normalized readings. |
| Expanded timing at replay end | Both transport buttons use one endpoint-aware action. The expanded button says Replay again and restarts without closing the dialog. |

The fallback retains Hamilton's real grid and finish positions using the database, including when the optional field/timing snapshots are absent. No other driver's missing classification is inferred. On a background retry, playback controls stay available.

## Database implementation

Fresh schema guards are `telemetry_throttle_quality_v2` and `telemetry_brake_quality_v2`. The SQL migration adds these to a legacy import as NOT VALID checks and validates them inside one transaction. A lock timeout and statement timeout bound that operation. It refuses another database name. Existing older constraints may remain alongside the stronger guards; no destructive schema rebuild is needed.

The PHP migration helper is CLI-only and outside the public root. It checks whether the named guards are already validated, then exits quickly on later launches. Startup stops with a generic error if connection or validation fails. The launcher's temporary password environment variable is still restored in its finally block.

`database/hamilton-import.zip` was rebuilt from its unchanged source CSVs with the new schema and validation block. Its SHA-256 is `c5519a02ba6babdf1b0b46007ec9f95d255d91e14ff387e4ce6b7b4d6f719621`.

## Validation

- **61 logic tests passed**, including five new field-loader failure/concurrency cases.
- Native browser regression checks reproduced and verified the blocked-worker fallback, missing/malformed field snapshots, missing field plus timing data, failed-map retry, focused slider, keyboard release, pointer drag/release and expanded Replay again.
- Normal replay and Lap Lab browser suites passed without uncaught page errors, including desktop/mobile layouts.
- All 48,421 Hamilton telemetry/location samples and 150,368 additional retained map points still match the reviewed captured source.
- Native PostgreSQL 17.12 tests reproduced the old NULL loophole, migrated an old import without changing its row fingerprint, rejected recorded-raw NULL/mismatch edits, retained legitimate unavailable values and verified repeat execution.
- A deliberately corrupted legacy fixture caused an atomic migration failure without automatic row repair. Fresh imports and repeat imports passed the new guards. Wrong-database and connection failures were handled safely.
- The rebuilt ZIP reproduces byte-for-byte from its included source files.

These checks used Linux PHP 8.4.27, PostgreSQL 17.12 and Chromium 156. The Windows launcher was inspected; it was not executed in this environment. This closes the seven known findings across both fix updates, without claiming that testing can rule out every possible future bug.
