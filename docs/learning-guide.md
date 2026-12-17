# Learn the code through Sector 44

Start with Lap Lab, which uses fewer files, then move into the animated dashboard. The [file guide](file-guide.md) describes every file.

| Step | Topic | Start here | What to understand |
|---|---|---|---|
| 1 | HTML | [index.html](../public/index.html) | Headings, sections, labels, inputs, buttons and IDs |
| 2 | CSS | [style.css](../public/assets/style.css) | Classes, colours, font sizes, spacing and responsive layout |
| 3 | JavaScript | [app.js](../public/assets/app.js) | Variables, functions, arrays, objects, events and page updates |
| 4 | Fetch/JSON | `loadLap()` in [app.js](../public/assets/app.js) | Request data and read the returned object |
| 5 | PHP endpoint | [lap.php](../public/api/lap.php) | Validate input and return JSON/status codes |
| 6 | SQL through PHP | [lap-data.php](../src/lap-data.php), [database.php](../src/database.php) | PDO, prepared SELECT queries, types and NULLs |
| 7 | Database design | [schema.sql](../database/schema.sql) | Tables, keys, relations, checks and view |
| 8 | Replay rules | [replay-core.mjs](../public/assets/replay-core.mjs) | Look up state at a time without changing the source data |
| 9 | Replay interface | [replay.html](../public/replay.html), [replay.mjs](../public/assets/replay.mjs) | One clock updates map, readings and controls |
| 10 | Smaller modules | [Public file guide](../public/README.md) | Timing, flags, movement, loading and simulation roles |

## How a lap reaches the screen

The user chooses a lap in HTML. JavaScript requests `api/lap.php?lap=31`. PHP validates it, reads PostgreSQL through the helpers and returns JSON. JavaScript fills cards/chart/table; CSS controls their appearance.

The full replay uses `api/replay.php` and additional `api/field-map.php` snapshots. Playback then advances in the browser, rather than asking PHP for every animation frame.

## How to practise

- Explain a small function's input, output and purpose in your own words.
- Change one visible detail, predict the result, reload and compare.
- Keep experiments on a learning branch or save edits before updating.
- Ask AI for an explanation and a small exercise before a full replacement file.
- Later, run the focused test for a replay rule you change.

Begin with HTML/CSS. Geometry, workers and migrations can wait until the simpler data flow makes sense.
