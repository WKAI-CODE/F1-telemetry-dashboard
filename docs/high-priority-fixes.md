# High-priority motion repairs and Lap Lab

> **Development review record.** This preserves findings and follow-up decisions from successive builds. The completed version and current limits are summarized in [v1.0 scope](project-plan.md); later fixes supersede earlier open items.

16 December 2026. Follow-up to the review of commit `0b1f6e7a9f74dae672acb0a91acd8860dad08c7b`.

## Pit-route bursts

The previous calibrated pit path replayed cumulative coordinate distance. Noise and fixed garage/queue anchors could compress too much drawn travel into a short time. A join can be position-continuous while still producing a steep speed burst.

`replay-motion.mjs` now fits a continuous travel profile between route endpoints and every retained service/queue plateau. Speed ramps smoothly into/out of each stop. Unmarked repeated coordinates do not create phantom stops; only the identified service/queue plateaux are treated as stops. Source timing, garage order, observed waits and original arrays remain unchanged. Full-visit tests check speed rather than only tiny endpoint jumps. During long source gaps the last displayed point holds, then becomes unavailable; the profile does not invent progress through missing observations.

The race pit route remains schematic. Its display-speed guard is 440 map-equivalent km/h, calculated using the circuit's overall scale. This bound prevents extreme visual bursts; it is **not** a real pit-lane speed measurement or an assertion that the schematic lane has surveyed proportions. Retaining exact source wait times and assigned schematic boxes can still exaggerate local map speed. Recorded Hamilton speed readings are never altered to match the drawing.

The full-field quarter-second sweep previously flagged 164 intervals above 450 map-equivalent km/h across seven drivers, concentrated around pit routes. The new sweep flags **zero**, with no short disappear/reappear episodes in the sampled racing timelines. Contiguous flagged intervals were not separate incidents. The maximum is a diagnostic of the animation, not physical sensor data.

## One cooldown speed model

The old instrument-only 80 km/h clamp is removed. Road distance and its analytic speed share an eight-second pit-entry slowdown. Pit distance comes from the same limiter-speed profile shown by the instruments, followed by a smooth four-second maximum braking ramp to rest. Other finishers retain their independent finish boundaries and road pace variation.

Each team's pit-return duration now follows its drawn parking distance, about **10.7–42.0 seconds** across the finishers, rather than being forced into 10–22 seconds. Hamilton's road return is 121 seconds and pit return about 32.98 seconds. These durations remain simulation choices on schematic geometry.

| Hamilton cooldown elapsed | Dot speed on the simulation's map scale | Displayed speed |
|---|---:|---:|
| 117.0 s | 115.46 km/h | 115 km/h |
| 120.9 s | 80.03 km/h | 80 km/h |
| 121.1 s | 80 km/h | 80 km/h |
| 123.0 s | 80 km/h | 80 km/h |
| Parked | 0 km/h | 0 km/h |

The integer gauge is sampled every 0.25 replay seconds; between samples a small display hold is expected. Gear/RPM/controls and battery recovery derive from this same simulated speed. The illustrative battery still recovers partially, about 15% to 37% here, and holds when parked. Final race results, 55 race laps, recorded tyre age and recorded telemetry remain unchanged.

## Data check becomes Lap Lab

`public/index.html`, `public/assets/style.css` and `public/assets/app.js` now form a separate race-style data explorer:

- Lap selector with start, pit, new-stint and finish shortcuts.
- Hamilton lap overview, reported duration, lap-end position and tyre record.
- Recorded Speed, RPM and Throttle charts; missing readings and gaps over 1.5 seconds break the line.
- Per-sector results with RECORDED, PROVIDER ONLY, CALCULATED or UNAVAILABLE quality badges.
- Calculated peak readings and complete-control counts, with their sample basis clear.
- Eight-row pagination through all telemetry, including the unavailable-controls filter.
- Source JSON, approximate UTC boundaries and a link to replay the inspected lap.
- Responsive layout and clear loading/error states with stale-response protection.

The PHP API and database schema/import are unchanged. No new libraries, database import or runtime dependencies are needed. Lap Lab contains no simulated battery or cooldown values.

## Validation

- **56 portable logic tests passed**, including continuous motion, all additional pit visits, retained stops/queues, source-gap behavior and cooldown map/instrument consistency.
- The replay browser suite passed playback, seeking, racing/finish/cooldown, tyre switches, missing controls, field loading/retry, expanded timing and desktop/mobile layout checks.
- Lap Lab browser checks passed values for laps 31/32, chart switching/missing breaks, sample pagination/filtering, provider/calculated splits, selected-lap replay links, rapid request cancellation and failed-load recovery.
- Lap Lab had no page-wide overflow at 1920×1080, 1440×900, 1366×768, 1024×768, 768×1024, 390×844 and 360×800. No uncaught JavaScript errors occurred in the normal browser suites.
- All 48,421 Hamilton telemetry/location rows and 150,368 additional retained map points still match their captured source data.
- Tested with Linux PHP 8.4.27, PostgreSQL 17.12 and Chromium 156. Windows/PHP 8.6 still needs a local launch check.

## Other review items

This update addressed the two high-priority motion findings and the requested Data check redesign. The five remaining findings have since been resolved, including the safe database constraint migration; see [final-bug-fixes.md](final-bug-fixes.md).
