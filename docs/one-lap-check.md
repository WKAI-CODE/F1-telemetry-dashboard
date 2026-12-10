# Read one lap through PHP

This milestone connects the browser to PHP and PostgreSQL. It shows a selected lap's recorded results and a small telemetry preview. It is not yet the animated dashboard.

## Start on your Windows computer

Open the existing project folder in VS Code (`C:\Python self learning\F1 dashboard`). In its PowerShell terminal:

```powershell
git pull --ff-only
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-dev.ps1
```

The execution-policy option applies only to this launch, not a permanent machine-wide setting. The script uses the PHP folder already tested during setup, prompts for the local PostgreSQL password with hidden input, and starts PHP on `127.0.0.1:8000`. The password is not stored in a file, sent to the browser or included in a URL. The temporary environment setting is restored when the script exits.

Open **http://127.0.0.1:8000** in your browser. Keep the terminal running. Use **Ctrl+C** to stop it when finished. Serve this page through PHP rather than VS Code Live Server, which does not execute the PHP endpoint.

If you moved PHP or need a different port:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-dev.ps1 -PhpFolder "C:\your-php-folder" -Port 8001
```

The corresponding browser address is then `http://127.0.0.1:8001`.

## What to try

1. Load lap **31**: reported time **1:48.868**, position at lap end **P5**, **SOFT**, reported age **31** laps.
2. Load lap **32**: reported time **2:00.477**, position at lap end **P7**, **MEDIUM**, reported age **4** laps, used set.
3. Load lap **2**: sector 3 is displayed as **2:25.264, calculated**, with the recorded split still unavailable.
4. Load lap **1**: sector 1 is labelled provider-only. Enable **Unavailable controls only** to inspect missing readings shown as `—`.
5. Use **View JSON** to see the response from `api/lap.php?lap=31`.

The response includes every telemetry and location sample for the selected lap. The page deliberately previews only the first ten relevant telemetry rows. The unavailable-controls filter shows the first ten matching rows, not invented replacement values.

## How this works

1. `public/index.html` provides the page structure.
2. `public/assets/style.css` styles it.
3. `public/assets/app.js` calls the PHP endpoint using `fetch()`.
4. `public/api/lap.php` validates the lap number and returns JSON.
5. `src/database.php` opens the PostgreSQL connection using local environment settings.
6. `src/lap-data.php` runs parameterized SELECT queries in a read-only transaction and preserves types and NULLs.

Only the `public` directory is served. Database import archives, source PHP helpers and project documents remain outside that web root. The API is fixed to the first-version race/driver IDs, both `1`, and accepts integer laps from `1` to `55`. Invalid inputs return HTTP 400; unsupported methods return 405; a missing imported lap returns 404; connection/query failures return a generic 500 without exception traces or passwords.

## Connection settings

Defaults match the tested setup:

| Environment variable | Default |
|---|---|
| F1_DB_HOST | localhost |
| F1_DB_PORT | 5432 |
| F1_DB_NAME | f1_telemetry |
| F1_DB_USER | postgres |
| F1_DB_PASSWORD | Entered locally by the launcher |

If needed, set the non-password values in the terminal before starting the script. This local learning milestone uses the existing PostgreSQL account and forces the API queries into read-only transactions. A separate application account can be introduced later.

## Meanings to keep clear

Lap time and position refer to the recorded lap result. The tyre compound and age describe the reported lap record, not the exact fitting instant or physical wear. Future live playback will use the separate pit-exit switch events. Telemetry and coordinate samples share UTC dates but are sampled at different instants; do not match them by row number. Lap boundaries and coordinates remain approximate.

There is no battery percentage, moving dot, playback clock or interpolation in this milestone. These will be added after the browser-to-database flow is confirmed on the user's computer.

## Troubleshooting

- **Server did not return JSON:** use the PHP server address, not a file URL or Live Server.
- **Could not load the lap:** check the password entered at launch and confirm that `f1_telemetry` was imported. No password should be posted in chat.
- **PostgreSQL PDO driver missing:** confirm that the configured PHP folder contains the working `php.ini` from setup.
- **Address already in use:** stop the earlier PHP terminal with Ctrl+C or use `-Port 8001`.
- **Git pull reports local changes:** keep the message and resolve them without discarding your work.

References: [PHP PDO prepared statements](https://www.php.net/manual/en/pdo.prepare.php), [PostgreSQL read-only transactions](https://www.postgresql.org/docs/17/sql-set-transaction.html), [JavaScript Fetch API](https://developer.mozilla.org/en-US/docs/Web/API/Fetch_API/Using_Fetch).
