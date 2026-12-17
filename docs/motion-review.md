# Motion, timing and finish review

> **Development review record.** This preserves findings and follow-up decisions from successive builds. The completed version and current limits are summarized in [v1.0 scope](project-plan.md); later fixes supersede earlier open items.

## Lawson opening trace

Raw Lawson coordinates repeatedly contain (-7201, -8347), outside the reference bounds. His later lap-2 trace also runs beyond the starting grid before dropping out from about 348–393 seconds. Simply rejecting those coordinates removed the extreme sweep but did not repair the approach to the grid.

A separately captured opening `car_data` response supplies recorded speed. It shows zero speed initially, departure around 27 seconds, a later stop around 347 seconds, and restart after 390 seconds. Lawson can therefore still be lining up after Hamilton has stopped, but the map should not show him continuing past the stationary grid and snapping back.

`opening-motion-30.json` stores the captured speed profile with source URL/hash. The initial 0–52 seconds and later 290–400 seconds are display corrections: integrate recorded speed, scale metres to the schematic circuit, anchor to Lawson’s illustrative grid position and blend into usable locations over six seconds at the joins. During the stop, the marker stays fixed; the restart follows increasing recorded speed. These are calculated paths, not recovered GPS. Raw samples, original timestamps and timing ranks are unchanged.

## Brief blinking

Every additional retained driver stream contains 34 gaps greater than 1.5 seconds, up to 1.98 seconds. The old map freshness limit was 1.5 seconds, causing valid dots to briefly disappear just before the next retained sample. The map now allows 2.5 seconds for valid along-track interpolation. The stricter telemetry limit remains 1.5 seconds. Larger missing spans briefly hold a dim/dashed last-known marker (at most ten seconds), then become unavailable; missing paths are not invented. Invalid points cannot be interpolated through.

The existing bounded ±1.1-second local fit reduces coordinate/timestamp jitter and preserves pit joins and stationary spans. A generic map still has approximate source uncertainty; apparent visual passing is not a certified overtake.

## Retirement stages

Final DNF confirmation remains required. The map freezes the terminal-stop position, waits for an eight-second confirmation and an active recorded SC/VSC, then shrinks/fades for six replay seconds before removal/DNF. It can use an already-active caution. No matching caution means no invented removal. Temporary stops do not trigger retirement. The updated confirmation/fade/removal timestamps are listed in data/README.md; the fade is illustrative recovery, not an observed crane action. Rewind restores the earlier state.

## Each driver finishes separately

The earlier global Hamilton cutoff made every car slow down at 6440.147 seconds, even though some were still racing. The new timing snapshot derives each finisher’s boundary from that driver’s final-lap date_start plus lap_duration. For example: Verstappen 6435.360, Hamilton 6440.147, Perez 6464.588 seconds. These are approximate UTC boundaries, not certified transponder times. Hamilton keeps his reviewed database time.

An additional captured `location` tail retains 239 exact source points for later finishers; the other 21 drivers now total 150,368 points. No original retained point was removed. Each of the 19 finishers keeps its recorded path until its own finish, then eases into its separate simulated return. Road motion lasts 98–126 seconds depending on the driver’s deterministic profile, with smooth local pace variation; pit travel follows a shared 80 km/h simulation and takes about 10.7–42.0 seconds and exact parking spacing is schematic, with team order taken from the FIA garage allocation. DNF cars have no return. Recorded telemetry ends at the finish. Hamilton’s post-race instrument values are generated separately and explicitly labelled SIMULATED TELEMETRY; they never enter recorded arrays.

## Tests

Tests exercise all 22 timing streams, every shared short-gap interior, Lawson’s stationary/restart and join continuity, pit marker scaling, retirement stages/rewind, no future sectors/laps, interval-neighbour checks, and independent finishing. Browser tests check timing modal/mode, weather relocation, rolling sector reset, Perez racing after Hamilton’s finish, all-19 parking, viewport fit, pits and retry. All 61 portable logic checks and the integration run pass; original Hamilton CSV rows remain unchanged.

Pit visit geometry aligns observed service plateaux to each team’s assigned box, with the specific lap-2 exit-queue waits handled separately below; times, lane joins and source coordinates stay unchanged. All 71 additional visits retain continuous joins under this mapping.


## Opening playback, cooldown identity and result comparison

The source starts with individual departures around 3–59 s. The initial synchronized map illustration now lets all 22 dots launch on a shared 5.522 s signal, rather than just changing the default viewing point. It holds each illustrative grid anchor until that signal, applies a smooth acceleration ramp and monotonically eases each driver’s display-only location clock back to recorded time by 120 s. The source clock and every reading/rank/timing array remain unchanged. The later restart at 390.083 s stays available using Grid launch. Default/Restart is 0:00, with initial field preparation completed before Play.

The opening banner and tooltips explicitly say simulated/synchronized map. This presentation intentionally differs from the archived staggered departures. It supplies no new measured telemetry or official race-start timestamp.

Car-specific cooldown profiles vary both overall duration and cruise pace with bounded smooth modulation. Distance always increases and entry/parking joins remain continuous. The profile is seeded from driver number, making rewind deterministic. A later, faster car can pass another in the simulated map without changing recorded final ranks. Blue phase styling replaces the race-lap counter during cooldown; final race splits stay labelled as such. Grid/current/final position differences come only from recorded starting positions and timing/classification. The outlined Ferrari garage square is removed, with the ordered team ticks retained.


## Lap-2 pit-exit waits

The previous pit mapping chose the longest stationary period as a team-box stop. In the lap-2 visits held across the restart, that incorrectly placed the long exit-light wait at the garage. The source locations show a short service plateau followed by a much longer pause for four cars; Pérez has only one observed long pause in the retained points.

| Driver | Short service plateau (replay seconds) | Exit-queue wait |
|---|---|---|
| Piastri #81 | 335.122–337.722 | 357.702–403.762 |
| Bortoleto #5 | 352.383–355.042 | 367.442–403.762 |
| Stroll #18 | 364.882–366.563 | 376.982–404.522 |
| Hülkenberg #27 | 367.442–369.382 | 377.842–404.522 |
| Pérez #11 | No separate service plateau observed | 391.783–405.483 |

The queue is ordered by source pit-exit times: Piastri, Bortoleto, Stroll, Hülkenberg, Pérez. Display fractions 0.965, 0.951, 0.937, 0.923 and 0.909 put them near lane exit, beyond the garage markers. These are schematic positions, not surveyed queue coordinates. Recorded stop/wait durations and lane entry/exit times stay intact. The tower shows PIT EXIT during the pause and OUT PIT after lane exit. Continuous, monotone piecewise distance mapping preserves approach, hold and release; service and queue plateaux are separate anchors. Regular pit visits retain their team-box mapping.

## High-priority follow-up

The audit found brief excessive motion within pit windows despite position-continuous endpoint joins. `replay-motion.mjs` replaces cumulative raw-noise playback with smooth distance profiles pinned to the recorded service/queue plateaux and route endpoints. Cosine speed ramps ease between fixed anchors; all 71 additional visits and Hamilton’s visits retain their source windows. The race map remains schematic, not a physical pit-speed estimate.

Cooldown now shares one map-distance/speed law with its instruments, including the final eight road seconds of slowing, an 80 km/h pit limit and a four-second stopping ramp. The previous independent gauge-only cap is removed. A full-field quarter-second audit has zero remaining >450 map-equivalent km/h intervals; the recorded arrays are unchanged. Details and remaining lower-priority review items are in [high-priority-fixes.md](high-priority-fixes.md).
