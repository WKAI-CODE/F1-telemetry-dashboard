# Launch and data-preparation tools

| File | When used | Job |
|---|---|---|
| [start-dev.ps1](start-dev.ps1) | Windows startup | Password prompt, migration and loopback PHP server with public-only web root |
| [dev-router.php](dev-router.php) | Launcher loads it | Serve existing public files; real 404s for unknown paths |
| [migrate-database.php](migrate-database.php) | Automatic startup check | CLI-only, repeatable quality-constraint validation; no automatic row repair |
| [build_database_import.py](build_database_import.py) | Optional regeneration | Rebuild SQL/manifest/ZIP from reviewed included sources; no network/database connection |
| [build-field-map.py](build-field-map.py) | Optional developer recapture | Fetch/cache OpenF1 data and build snapshots; outputs need review before replacement |

Normal playback needs PHP/PostgreSQL, not Python. [Setup](../docs/setup.md). Builders are deliberate dataset-maintenance tools, not startup requirements. The import builder expects the extracted `source` directory; generated output is ignored because the reproducible ZIP is tracked. See [database](../database/README.md) and [data](../data/README.md).
