# Motion, timing and finish review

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

An additional captured `location` tail retains 239 exact source points for later finishers; the other 21 drivers now total 150,368 points. No original retained point was removed. Each of the 19 finishers keeps its recorded path until its own finish, then eases into its separate simulated return. Road motion lasts 98–126 seconds depending on the driver’s deterministic profile, with smooth local pace variation; pit travel lasts 10–22 seconds and exact parking spacing is schematic, with team order taken from the FIA garage allocation. DNF cars have no return. Telemetry is not invented after finish.

## Tests

Tests exercise all 22 timing streams, every shared short-gap interior, Lawson’s stationary/restart and join continuity, pit marker scaling, retirement stages/rewind, no future sectors/laps, interval-neighbour checks, and independent finishing. Browser tests check timing modal/mode, weather relocation, rolling sector reset, Perez racing after Hamilton’s finish, all-19 parking, viewport fit, pits and retry. All 44 portable logic checks and the integration run pass; original Hamilton CSV rows remain unchanged.

Pit visit geometry now aligns observed stationary plateaux to each team’s assigned box; times, lane joins and source coordinates stay unchanged. All 71 additional visits retain continuous joins under this mapping.


## Opening playback, cooldown identity and result comparison

The reviewed stream starts with individual pit departures (roughly 3–59 seconds), not all cars accelerating together. The default viewing point and Restart now use the later grid launch at 390.083 seconds, derived from Hamilton’s final sustained stationary period in lap 2 and first following positive-speed sample. Earlier opening data remains available on the full timeline and an Earlier opening button. Real pit-service stops are preserved. Initial field preparation completes before Play is enabled, so loading does not introduce cars during the launch.

Car-specific cooldown profiles vary both overall duration and cruise pace with bounded smooth modulation. Distance always increases and entry/parking joins remain continuous. The profile is seeded from driver number, making rewind deterministic. A later, faster car can pass another in the simulated map without changing recorded final ranks. Blue phase styling replaces the race-lap counter during cooldown; final race splits stay labelled as such. Grid/current/final position differences come only from recorded starting positions and timing/classification. The outlined Ferrari garage square is removed, with the ordered team ticks retained.
