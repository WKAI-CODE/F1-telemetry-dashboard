# PHP data helpers

These files run on the server, outside `public/`. Endpoint files in `public/api/` load them.

| File | Responsibility |
|---|---|
| [database.php](database.php) | Opens PDO PostgreSQL using environment settings; contains no project password |
| [lap-data.php](lap-data.php) | One-lap read-only queries and number/boolean/NULL conversion |
| [replay-data.php](replay-data.php) | Full Hamilton queries; attaches snapshots only when session and exact UTC origin match |

Version one deliberately uses internal `race_id=1` and `driver_id=1`; source session IDs are separate. This is not an arbitrary-race API. Configuration comes from process environment variables, not a `.env` loader. [Setup](../docs/setup.md).
