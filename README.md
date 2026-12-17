# Sector 44 · F1 Telemetry Replay Dashboard

An **AI-assisted student project** for exploring an F1 race through moving driver markers, race timing and car readings.

**Status:** v1.0 complete · **Main telemetry:** Lewis Hamilton · **Circuit:** Sepang · **Runtime:** local PHP + PostgreSQL

## Authorship and AI credit

Created and directed by **[WKAI-CODE](https://github.com/WKAI-CODE)**. I developed the idea, chose features, tested the dashboard and guided its design and behaviour through feedback. **ChatGPT generated most of the implementation code** and assisted with research, debugging and documentation. My next goal is to understand the code and make changes independently.

This is a learning and visualization project, with no claimed official F1, FIA or Ferrari affiliation. [Full credits and data attribution](docs/credits.md).

## What v1.0 does

- Replays the selected 55-lap race with **22 driver markers**, race positions, intervals and grid-to-current/final position changes.
- Shows Hamilton's recorded **speed, RPM, gear, throttle and binary brake**, plus reported tyre compound and age.
- Displays rolling sector times, pit activity, track-status messages and weather observations.
- Explains the lap-2 grid wait and standing start; the lap-3 acknowledgement clears shortly after the field resumes.
- Provides play/pause, a timeline, lap/pit jumps, expanded timing and **1× / 2× / 3× / 5× / 10× / 20×** playback.
- Includes clearly labelled **simulated battery behaviour, synchronized opening-map motion and post-race cooldowns**.
- Includes **Lap Lab**, a separate page for one-lap charts, quality labels, source JSON, filtering and pagination.

Detailed telemetry is Hamilton-only. Other drivers have timing and map data; they are not selectable telemetry cars in v1.0.

## Dashboard walkthrough

### Race replay and Hamilton telemetry

Follow the field on the Sepang map alongside Hamilton's speed, RPM, gear, pedals and reported tyre set. Race positions, weather and playback controls stay visible in the same dashboard.

![Sector 44 dashboard with driver positions, the Sepang circuit map and Hamilton's telemetry](docs/images/dashboard-overview.webp)

<details>
<summary><strong>Safety Car view</strong> — track status and pit activity</summary>

The amber circuit and Safety Car banner make the caution period easy to recognise. The position tower also shows pit activity and retirements.

![Safety Car period with an amber circuit, caution banner and pit-status labels](docs/images/safety-car.webp)

</details>

<details>
<summary><strong>Expanded timing</strong> — intervals and lap comparisons</summary>

Compare starting-grid changes, completed lap times, gaps to the car ahead and leader, and differences for the same completed lap. Hamilton's row is highlighted; unavailable values appear as a dash.

![Expanded timing table showing all 22 drivers, position changes, intervals, lap comparisons and status](docs/images/expanded-timing.webp)

</details>

These screenshots show the local v1.0 replay. The map is approximate and the battery is simulated; the data categories below explain these limits.

## What the data means

| Label | Examples | Interpretation |
|---|---|---|
| Recorded / reported | Speed, RPM, gears, controls, timing ranks, pit records, weather and tyre lap age | Captured readings or reported results; not a guarantee that every sample is correct |
| Approximate / calculated | Map alignment, pit geometry, replay boundaries and retirement/removal display | Display estimates, not certified GPS or exact marshal-action timing |
| Calculated split | Missing lap-2 sector 3 remainder | Separate from the unavailable recorded split |
| Simulated | Battery, synchronized first-opening map and cooldown motion/instruments | Educational animation, not measured Ferrari ERS or post-race telemetry |
| Unavailable | Missing controls, actual battery state and wing/engine-health measurements | Missing readings stay unavailable; unsupported systems are omitted |

Tyre age is **reported usage, not wear percentage**. Map order is not proof of an overtake. Cooldown passing never changes final classification. [Data meanings and sources](data/README.md).

## Run locally

| Page | Local address after starting PHP |
|---|---|
| Race replay | <http://127.0.0.1:8000/replay.html> |
| Lap Lab / Data check | <http://127.0.0.1:8000/> |

**First setup:** configure PHP with `pdo_pgsql`, run PostgreSQL and import the included dataset using the [setup guide](docs/setup.md). pgAdmin is the management client, not the database server itself.

**Existing Windows installation:** from the repository's PowerShell terminal:

```powershell
git pull --ff-only
powershell -NoProfile -ExecutionPolicy Bypass -File .\tools\start-dev.ps1
```

Enter the database password locally. Keep the terminal open; stop PHP with **Ctrl+C**. For another PHP folder, pass `-PhpFolder "C:\your-php-folder"`. The launcher also checks the database quality constraints. This documentation update needs no data re-import.

If Git blocks an update, follow [preserve local edits](docs/setup.md#preserve-local-edits-when-updating). After frontend updates, refresh with **Ctrl+F5**. Use PHP rather than VS Code Live Server for these pages.

## Technology and repository layout

| Part | Technology | Location |
|---|---|---|
| Pages and appearance | HTML, CSS | [public/](public/README.md) |
| Replay, charts and interaction | JavaScript, ES modules, Canvas | [public/assets/](public/README.md) |
| Read-only JSON endpoints | PHP + PDO | [public/api/](public/README.md), [src/](src/README.md) |
| Imported Hamilton records | PostgreSQL | [database/](database/README.md) |
| Additional packaged snapshots | JSON | [data/](data/README.md) |
| Launch and data preparation | PowerShell, PHP, Python | [tools/](tools/README.md) |
| Optional logic tests | Node.js built-in test runner | [tests/](tests/README.md) |

Python and Node.js are **not required to run the dashboard**. There is no npm build, framework installation or live OpenF1 request during normal playback. Runtime file locations are preserved; [the file guide](docs/file-guide.md) explains every tracked file.

## Start reading here

- **Run it:** [setup](docs/setup.md), [database import](database/README.md), [replay controls](docs/replay-panel.md).
- **Understand it:** [file guide](docs/file-guide.md), [learning route](docs/learning-guide.md), [Lap Lab](docs/one-lap-check.md).
- **Check the evidence:** [validation report](docs/replay-test-results.json), [review index](docs/README.md), [data provenance](data/README.md).
- **Understand the project:** [v1.0 scope](docs/project-plan.md), [changelog](CHANGELOG.md), [AI/data/art credits](docs/credits.md).

## Validation and limits

The current logic suite has **65 passing tests**:

```powershell
node --test tests/replay-*.test.mjs
```

Integration checks used Linux PHP 8.4.27, PostgreSQL 17.12 and Chromium 156; all 24,017 Hamilton car samples and 24,404 location samples were compared with the included CSVs. Targeted browser checks cover the latest brief restart acknowledgement. The owner separately confirmed the updated project locally on Windows/PHP 8.6. An automated Windows test run is not claimed. [Coverage and limitations](tests/README.md).

The selected event is a packaged snapshot, not a live feed. Approximate geometry, source gaps and display conventions remain documented limits. Multi-driver detailed telemetry, custom strategy simulation and a hosted public demo are outside v1.0.
