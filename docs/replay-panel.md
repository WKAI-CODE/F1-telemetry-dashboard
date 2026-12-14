# Race replay panel

## Run it on your Windows computer

Use the project terminal in VS Code. If the old server is running, stop it with Ctrl+C first.

```powershell
git pull --ff-only
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-dev.ps1
```

Enter the PostgreSQL password in the local prompt, then open:

http://127.0.0.1:8000/replay.html

The existing `f1_telemetry` import is sufficient; do not re-import or install anything new. Keep the terminal running. If your server uses a different port, use that port in the browser address. If Git reports a conflict, keep your work and resolve it before continuing; do not discard your learning edits.

The replay is a separate page. Your original HTML/CSS exercises remain in `public/index.html` and `public/assets/style.css`. The **Data check** link returns to that page. You can open a selected lap directly, for example `/replay.html?lap=31`.

## What to try

- Press Play. The single car dot, speed, RPM, gear, throttle and brake follow the shared imported race clock. Space toggles playback when focus is outside a control.
- Select 1x, 5x, 10x or 20x. Changing speed preserves the current replay position.
- Drag the full-race timeline, jump to a lap, or restart from the beginning. Seeking while playing continues from the new point.
- Click either pit button to jump to five seconds before that pit entry. The **IN PIT LANE** indicator appears during the visit. The tyre compound changes at pit exit.
- Jump to lap 2 to see the calculated sector 3 remainder label; lap 1 sector 1 is provider-only.
- Resize the window: the side-by-side desktop map and car panel stack on narrower screens.

Playback pauses when the browser tab becomes hidden. At race end it stops; Play then restarts the race. The race data loads once into memory (about 2.9 MB of JSON for the current import), so seeking needs no further database requests.

## Readings and limitations

Speed, RPM, gear and controls are recorded feed samples, held for at most 1.5 seconds. A missing throttle/brake value stays unavailable and appears as an em dash. Neutral gear zero displays as N. No future telemetry sample is displayed early. There can be a brief wait for the first sample at race start.

The map outline is derived from a complete racing lap (lap 10); sector colours use that lap's approximate sector events. The moving dot follows full-race approximate feed coordinates, including pit visits. Nearby locations are linearly interpolated for visual motion; long gaps are not bridged. This is neither surveyed GPS nor certified timing. The short red trail shows recent positions. Source X/Y orientation is preserved, with Y flipped for canvas display.

The three sector cards are the selected lap's archived results, including splits later in that lap. They are explicitly labelled **REPORTED LAP RESULTS**, rather than presented as splits already completed in the replay. Official lap durations are not used to stretch or rescale the sample clock. Position uses recorded position events, not the future position at lap end.

Tyre colour denotes the reported compound. Age is reported lap-end usage, with the referenced lap shown; it is not measured wear or continuously measured age. All four tyre rings share the reported set compound. Used sets retain their reported previous usage. At a stop, the old compound remains until recorded pit exit: this is a display convention, not a measurement of the fitting instant. The strategy strip separately shows lap-based stint records. Pit lane and stationary times are different measurements.

The car is an original visual schematic. The RPM lights are a generic 0–15,000 RPM display, not manufacturer shift instructions. Front/rear wing state and engine health are unavailable and are not invented.

## Battery illustration

The visible **SIMULATED** label always accompanies the battery panel. Its invented rules are:

- Start at 60%.
- Add 1.8 percentage points per second when the recorded brake is on.
- Subtract 0.65 percentage points per second when brake is off, throttle is at least 90%, and speed exceeds 80 km/h.
- Otherwise hold; clamp the value to 0–100%.
- Freeze across feed gaps longer than 1.5 seconds. Missing controls do not create charging/deployment inputs.

The model is precomputed from race start. Moving backwards and forwards gives the same value at the same timestamp. Charging/deployment indicators animate during playback, respecting reduced-motion preferences. These parameters are adjustable design choices, not measured ERS capacity, efficiency, deployment or charging behaviour.

## Files to learn later

| File | Purpose |
|---|---|
| `public/replay.html` | Race panel structure and car schematic. |
| `public/assets/replay.css` | Race-style appearance and responsive layout. |
| `public/assets/replay-core.mjs` | Sample lookup, interpolation, tyres, timing and deterministic battery rules. |
| `public/assets/replay.mjs` | Playback controls, browser updates and canvas drawing. |
| `public/api/replay.php` | Read-only JSON endpoint with generic failure responses. |
| `src/replay-data.php` | Reads one consistent PostgreSQL snapshot using the existing connection helper. |
| `tests/replay-core.test.mjs` | Timing and data-handling checks; optional Node.js is for these developer tests only. |

The browser uses JavaScript modules (`.mjs`) and must load through PHP's HTTP server, not by double-clicking the HTML file. No framework, build step, external font service or paid API is required at runtime. Data comes from your local database.

## Validation

See [replay-test-results.json](replay-test-results.json). The implementation was checked on Linux with PHP 8.4.27, PostgreSQL 17.12 and Chromium 156 using the existing import. All 24,017 telemetry rows and 24,404 location rows were compared against the packaged source CSV. Browser checks cover playback, pause, restart, seeking to the finish, lap/pit jumps, tyre transitions, missing controls, deterministic battery seeking, error/retry and layouts from 390–1440px.

Run the portable logic tests with `node --test tests/replay-core.test.mjs` if Node.js is available. Node.js is not required to run the dashboard. Your Windows PHP 8.6 setup still needs a local check of the new replay page; earlier screenshots confirmed the separate one-lap page worked.
