# Browser pages and endpoints

Only this directory is served by the local server. Runtime paths are preserved.

| File/group | Role |
|---|---|
| [replay.html](replay.html) | Main race dashboard structure, controls and dialogs |
| [index.html](index.html) | Lap Lab / Data check, the default page |
| [assets/replay.mjs](assets/replay.mjs) | Clock, UI events, rendering and orchestration |
| [assets/replay.css](assets/replay.css) | Base replay styles and visual tokens |
| [assets/replay-layout.css](assets/replay-layout.css) | Responsive layout, tower, weather, banners and dock; loaded after base styles |
| [assets/app.js](assets/app.js) / [style.css](assets/style.css) | Lap Lab requests/charts/filtering and styling |
| [assets/images/ferrari-panel-44.webp](assets/images/ferrari-panel-44.webp) | Generated runtime illustration; [credit](../docs/car-art.md) |
| [api/lap.php](api/lap.php) | GET one validated lap as JSON, e.g. `?lap=31` |
| [api/replay.php](api/replay.php) | GET full Hamilton replay with matching shared snapshots |
| [api/field-map.php](api/field-map.php) | GET a whitelisted other-driver snapshot, e.g. `?driver=30` |

The focused `replay-*.mjs` files separate timing, race-control, map/motion, field loading, context, start explanations and simulation rules. [Every module is described in the file guide](../docs/file-guide.md#browser-files).

Endpoints read data; they do not save user edits. PHP helpers and import files stay outside this web root. No JavaScript build step is required. [Learning guide](../docs/learning-guide.md).
