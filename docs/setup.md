# Local setup and updating

## Requirements

| Item | Purpose |
|---|---|
| PHP CLI with PDO and `pdo_pgsql` | JSON endpoints and development server |
| PostgreSQL server | Imported Hamilton dataset |
| pgAdmin or another database client | Create, import and inspect the database |
| Browser with ES modules and Canvas | Replay and Lap Lab |
| Git | Download updates |
| VS Code | Optional editor used by the owner |

Automated integration used PHP 8.4.27 and PostgreSQL 17.12 on Linux. The owner confirmed Windows/PHP 8.6 with `pdo_pgsql`. pgAdmin alone is not the database server. Python is optional for data preparation; Node is optional for logic tests. There is no npm build/install step.

## First installation

1. Clone the repository if you have access, or open your existing checkout. Work in the folder containing `README.md`, `public`, `src` and `tools`.
2. Check your PHP installation and its loaded configuration. For a PHP installation at `C:\php`, for example:

   ```powershell
   & "C:\php\php.exe" --ini
   & "C:\php\php.exe" -m
   ```

   Use your actual folder. The module list must include `pdo_pgsql`. If needed, point `extension_dir` at that PHP installation's `ext` folder and enable `extension=pdo_pgsql` in its loaded `php.ini`.
3. Start PostgreSQL. Create **f1_telemetry**, extract the archive and run its complete SQL import using the [database guide](../database/README.md). Do not import into the `postgres` maintenance database.
4. From the repository's PowerShell terminal, start PHP:

   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-dev.ps1
   ```

   The default PHP folder matches the owner's original Downloads installation. Supply your actual folder if it differs:

   ```powershell
   powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-dev.ps1 -PhpFolder "C:\your-php-folder"
   ```

5. Enter the local PostgreSQL password at the hidden prompt. Open <http://127.0.0.1:8000/replay.html> for the replay or <http://127.0.0.1:8000/> for Lap Lab.

The launcher temporarily sets the password in the process environment, checks the quality migration and starts PHP with **only `public/` served**. Keep the terminal open; stop PHP with **Ctrl+C**. PHP itself stays outside this repository. Live Server does not execute PHP.

## Connection settings

| Variable | Default |
|---|---|
| `F1_DB_HOST` | `localhost` |
| `F1_DB_PORT` | `5432` |
| `F1_DB_NAME` | `f1_telemetry` |
| `F1_DB_USER` | `postgres` |
| `F1_DB_PASSWORD` | Entered at launch; no committed password |

Set needed non-password overrides in the same terminal before launch. Configuration is read from process environment variables; there is **no `.env` loader**. Pass `-Port 8001` to use another HTTP port and adjust the browser address accordingly.

## Daily startup and update

Stop an existing PHP server before restarting it. In the project terminal:

```powershell
git status --short
git pull --ff-only
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-dev.ps1
```

After frontend updates, press **Ctrl+F5** in the browser. `git log -1 --oneline` shows your installed commit. This documentation update requires no database import. The launcher applies the existing safe quality migration as needed.

## Preserve local edits when updating

If Git says local changes would be overwritten, the pull was **aborted**. A browser refresh cannot load code Git has not downloaded.

The owner previously had learning edits in three Lap Lab files. For that exact case, preserve them, then update:

```powershell
git stash push -m "Saved local learning edits" -- public/assets/app.js public/assets/style.css public/index.html
git pull --ff-only
git log -1 --oneline
git stash list
```

The edits remain in the stash. Restore them deliberately when resuming exercises; applying an older page/style over the redesigned page can cause conflicts. If Git lists different files or diverging branches, inspect its output before choosing a recovery action. A hard reset or discarding edits is not the routine update procedure.

## Troubleshooting

| Symptom | Check |
|---|---|
| PHP executable not found | Actual `-PhpFolder`; `php.exe` and `php.ini` exist |
| `pdo_pgsql` cannot load | Loaded `php.ini`, correct extension directory and matching extension files |
| PHP/JSON errors in browser | Use the running PHP server, not a file URL or Live Server |
| Database error | PostgreSQL running; correct database/user/password; complete import succeeded |
| Address already in use | Stop the old server or choose another `-Port` |
| Update seems absent | Pull succeeded; latest commit; correct project/server; Ctrl+F5 |
| Field maps fail | Use the on-page retry; Hamilton-only fallback remains available |

This is a local development setup, not a public-hosting or Internet-facing database configuration.
