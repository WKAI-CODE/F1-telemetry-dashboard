# Sepang / Lewis Hamilton: data research and planning update

> **Historical research — 3 December 2026.** This preserves the pre-build findings and references to an earlier, larger research pack. Statements below about an undecided start or a future implementation describe that stage. For the completed v1.0, use [current scope](project-plan.md), [data reference](../data/README.md) and [credits](credits.md).

Research date: 3 December 2026, revised after the data-handling review. The selected first-version driver is **Lewis Hamilton (#44), Ferrari**, replacing Max Verstappen as the main replay subject. The circuit, race and visual direction remain Sepang, the 4 October 2026 Bahrain Grand Prix in Malaysia, a full race, one car dot, design B, recorded race strategy and a labelled simulated battery. The start date remains undecided. This deliverable contains data research, not a dashboard implementation or final project plan.

## Data issues: reviewed handling

| Issue | Reviewed treatment | Status |
|---|---|---|
| Invalid throttle/brake | Retain raw 104; normalized value is null; display unavailable | Handling ready; physical readings not recovered |
| Missing lap 2 sector 3 | Recorded field stays null; 145.264-second remainder kept separately | Calculated fallback ready |
| Incorrect raw tyre boundaries | Use reviewed Soft 1-31, Medium 32-43, Soft 44-55 | Corrected in reviewed exports |
| Roughly 20-second lap-clock discrepancy | Exclude exported sesT/lST/lSD from absolute telemetry joins; use a shared UTC clock and checked sector events | Practical replay approach cross-checked; exact root cause unconfirmed |
| Small timing uncertainty | Keep lap boundaries approximate and official lap durations separate; do not stretch telemetry | Explicit limitation, not an exact timing repair |
| Exact tyre-fitting instant | Show compound change at recorded pit exit as a display convention | Approximate switch, not a measured fitting timestamp |
| Battery | Future labelled simulation; no actual values claimed | Model remains a planning choice |

The data pack now includes data_handling_policy.json, replay_lap_windows_reviewed.csv, sector_events_reviewed.csv, timing_alignment_checks.csv and pit_visits_reviewed.csv. No missing physical sensor readings have been reconstructed.

## Verified race details

- OpenF1 meeting 1308; race session 11731; driver number 44.
- Started P2; finished P3 after 55 laps, 4.919 seconds behind the winner.
- Official race elapsed time: 1:47:19.727 (6439.727 seconds).
- Personal fastest lap: lap 53, 1:38.610.
- Pit-entry laps: 31 and 43. The official summary lists 17:33:24 and 17:54:26 Malaysia time, with lane durations of 27.802 and 28.053 seconds. Lane duration is not stationary service time. OpenF1's separate standstill values are 2.3 and 2.5 seconds; these remain provider readings.

Sources: [F1 results](https://www.formula1.com/en/results/2026/races/1308/bahrain/race-result), [starting grid](https://www.formula1.com/en/results/2026/races/1308/bahrain/starting-grid), [pit summary](https://www.formula1.com/en/results/2026/races/1308/bahrain/pit-stop-summary), [fastest laps](https://www.formula1.com/en/results/2026/races/1308/bahrain/fastest-laps).

## Tyres: a more complete timeline

| Stint | Race laps | Compound | When fitted | Reported tyre life at lap end |
|---|---|---|---|---|
| 1 | 1-31 | Soft | New | 1-31 laps |
| 2 | 32-43 | Medium | Used | 4-15 laps |
| 3 | 44-55 | Soft | Used | 4-15 laps |

The TracingInsights/FastF1 export supplies tyre-life fields for every lap, unlike the missing-life stint in Max's data. Both used sets start this stint with three previous laps of use, calculated from a reported life of four at the end of each first stint lap. These are reported lap-age counts, not measured wear or remaining grip. Per-second tyre wear is not available.

Pirelli's report and original pit-stop infographic support the compound sequence, stint boundaries and new/used conditions. OpenF1 also reports prior-age values 0, 3 and 3, but its first two stint boundaries are incorrect: the raw response says Soft only on lap 1 and Medium on laps 2-43. That conflicts with the official pit summary, Pirelli and the separate extraction. Use the reviewed table above, while retaining the unmodified OpenF1 response for traceability.

Sources: [Pirelli report](https://press.pirelli.com/sepang-debuts-the-intermediates-and-crowns-verstappen/), [original pit-stop infographic](https://content.presspage.com/uploads/2363/fa648611-1484-4754-9b2a-30129e9af641/16-bh26-pitstop-en.jpg?10000), [Hamilton lap records](https://github.com/TracingInsights/2026/blob/main/Bahrain%20Grand%20Prix/Race/HAM/laptimes.json).

## Position changes useful for the replay

Selected lap-end milestones, checked against FIA's lap chart:

| Point | Position |
|---|---|
| Grid and lap 1 end | P2 |
| Lap 3 end | P16 |
| Laps 6-8 end | P18 |
| Lap 15 end | P10 |
| Lap 22 end | P5 |
| Lap 32 end, after the first stop | P7 |
| Lap 44 end, after the second stop | P6 |
| Lap 50 end | P4 |
| Laps 53-55 end | P3 |

These positions support a changing position label alongside the single car dot. They do not provide exact overtake locations or prove every position gain was an on-track pass. OpenF1 supplies 47 position-state messages, including the initial P2 before the race; 46 updates are within the approximate race interval. Preserve the initial state instead of discarding it when filtering. Rapid changes and corrections in the event feed should not be counted as overtakes.

Source: [FIA Race Lap Chart](https://www.fia.com/sites/default/files/2026_16_brn_f1_r0_timing_racelapchart_v01.pdf), with the per-lap export and OpenF1 position records in the package.

## Telemetry and coordinate audit

The OpenF1-defined race window is 08:33:00.114 through 10:20:20.261 UTC. It contains 24,017 car samples and 24,404 location samples. Both have samples in all 55 laps. The largest observed timestamp gaps are 1.399 seconds and 1.340 seconds respectively. Counts and continuity do not establish that every recorded value is accurate. Coordinates support approximate progress, not a certified racing line or exact pit-box location.

The car data contains 43 throttle samples and 70 brake samples with invalid value 104, across 70 unique rows (about 0.29% of the race car samples). There are 21 contiguous invalid-row groups. The largest has 13 rows on lap 1, from 08:33:30.715 through 08:33:33.796 UTC. The exact rows and groups are exported. Invalid control values are blank in normalized columns and unchanged in raw columns; no guessed repair is applied. Other channels during these periods also deserve caution where values appear frozen. Hamilton has more flagged controls than Max, despite the more complete tyre-life fields.

There are 1,087 optional interval/gap records, with five missing interval values and seven missing leader-gap values. These are not necessary to the first-version scope. The 2026 DRS channel is null throughout; it must not be converted into a measured Active Aero state. Actual battery state is absent and remains simulated by design; no battery numbers are fabricated in the data package.

Sources: the retained [OpenF1 car data](https://api.openf1.org/v1/car_data?session_key=11731&driver_number=44), [locations](https://api.openf1.org/v1/location?session_key=11731&driver_number=44), [positions](https://api.openf1.org/v1/position?session_key=11731&driver_number=44) and [API definitions](https://openf1.org/docs/).

## Remaining timing gaps

Hamilton's lap 2 sector 3 is missing in OpenF1, TracingInsights and the FIA sector sheet (page 17). The other values are lap duration 235.572 seconds, sector 1 38.270 and sector 2 52.038. A calculated remainder is **145.264 seconds (2:25.264)**. Keep it in a separate calculated column; the official source cell remains blank. Do not reuse Max's 146.297-second remainder.

Opening-lap sector 1 is 42.595 seconds in OpenF1 but blank in the FIA sheet and the separate extraction. OpenF1's first-lap duration is 157.191 seconds, versus 156.754 in the other extraction and FIA History Chart. These values remain explicitly source-labelled.

Sources: [FIA sector sheet, page 17](https://www.fia.com/sites/default/files/2026_16_brn_f1_r0_timing_racesectoranalysis_v01.pdf), [FIA History Chart, page 1](https://www.fia.com/sites/default/files/2026_16_brn_f1_r0_timing_racehistorychart_v01.pdf), [FIA Lap Analysis, page 6](https://www.fia.com/sites/default/files/2026_16_brn_f1_r0_timing_racelapanalysis_v01.pdf).

One useful consistency check passes: adding the 55 lap durations from the separate export gives exactly 6439.727 seconds, matching the official race elapsed time. The package includes calculated cumulative lap boundaries based on those durations. This checks the relative lap-duration totals. That file is a reference only and must not be used as the absolute telemetry clock.

The exported lap-start dates disagree: lap 2 is 08:35:37.305 UTC in OpenF1 and 08:35:17.589 UTC in TracingInsights (difference 19.716 seconds). A deeper audit locates the large discrepancy inside the separate lap export: s3T minus sesT is 19.652 seconds on 51 of the 54 laps with a sector-3 timestamp. The other three also differ by roughly 20 seconds. The exact processing step responsible is unconfirmed; this is not evidence for a universal time-zone or race-start correction.

Using the retained t0_date (06:06:59.415 UTC) plus the sector timestamp gives a much better comparison. For example, lap 1 sector end is 08:35:37.306 UTC, within 0.001 seconds of OpenF1's next-lap date. Across all 54 available sector-3 ends, differences from OpenF1's approximate next-lap boundaries are at most 0.517 seconds. On normal road laps the corresponding map samples cluster around the same start/finish area, whereas exported sesT maps to an earlier position elsewhere on the track. Coordinates are approximate feed units, not surveyed physical positions; this is a consistency check, not millisecond certification.

Pit events offer a second consistency check: converting pin/pout with the same t0_date gives pit exits of 09:33:53.051 and 09:54:54.833 UTC. OpenF1 pit-event dates differ by -0.001 and +0.093 seconds respectively. These are pit-exit checks, not tyre-fitting times. Official pit-lane durations and provider-derived entry/exit spans remain separate because their definitions and precision can differ.

The reviewed replay approach therefore uses one absolute UTC clock for car samples, coordinates, sector events and pit events. OpenF1 date_start supplies approximate lap boundaries; official lap-time durations are shown separately. Exclude sesT, lST and lSD from absolute joins for this session. The first sector of lap 1 uses an explicitly calculated approximate event time from OpenF1; the missing sector-3 event on lap 2 falls back to the next OpenF1 lap boundary, labelled approximate. No telemetry samples are shifted, stretched or reset per lap. Small source differences, including the FIA printed opening crossing versus the feed, remain unresolved at exact-timestamp precision.

FastF1 documents that t0_date relates session times to UTC, that lap-end Time and Sector3SessionTime should normally agree, and that calculated lap timestamps are not verified to millisecond precision. OpenF1 explicitly describes date_start and coordinates as approximate. These definitions support the handling policy; the observed discrepancies and spatial comparison are our calculations from the retained files.

Sources: [FastF1 time explanation](https://github.com/theOehrly/Fast-F1/blob/main/docs/data_reference/time_explanation.rst), [FastF1 timing fields](https://github.com/theOehrly/Fast-F1/blob/main/docs/api_reference/timing_data.rst), [TracingInsights field definitions](https://github.com/TracingInsights/2026/blob/main/DATA_REFERENCE.md), [OpenF1 documentation](https://openf1.org/docs/).

## Outcome for the project

Hamilton is the selected replay driver. The data supports planning a full-race one-car dashboard, two recorded pit stops, visible compound changes and a changing race-position label. The large clock mismatch has a cross-checked practical workaround for approximate replay. Missing controls remain unavailable, the missing split remains calculated, and exact timestamp accuracy is not claimed. Tyre life is reported for every lap, but should be labelled as reported age rather than physical wear. A future implementation still needs a visual playback check; none has been built or tested here.

Saved files are a research report and a data pack. No dashboard, animation, battery model, PHP backend or final project schedule has been built. The earlier Max research can remain a reference for a later driver addition.
