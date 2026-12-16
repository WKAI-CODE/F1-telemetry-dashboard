# Why the field stops on lap 2

The lap-2 wait is grid formation for a **standing start after the wet opening laps behind the Safety Car**. The earlier software-related aborted attempt happened before this replay's 16:33 MYT origin. It is not the reason assigned to this later grid wait.

The explanation is supported by the [official Formula 1 race report](https://www.formula1.com/en/latest/article/verstappen-wins-rain-hit-bahrain-gp-in-malaysia-over-antonelli-as-russell-retires-late-on.6qfpIHPch8mIVj2YgfHdCp) and [FIA race report](https://www.fia.com/news/f1-verstappen-wins-dramatic-bahrain-grand-prix-malaysia-ahead-antonelli-and-hamilton). The report describes the second attempt at 16:33, wet opening laps, pit starters and a subsequent standing start at the end of lap 2.

## On-screen explanation

| Replay time | Label | Boundary evidence |
|---|---|---|
| 3:36.886–5:31.202 | LAP 2 · FORMING THE GRID | Recorded STANDING START message at 08:36:37 UTC |
| 5:31.202–6:30.083 | LAP 2 · WAITING FOR START | Hamilton's sustained, fresh zero-speed samples |
| 6:30.083–6:32.859 | STANDING START · CARS MOVING | First positive Hamilton speed sample after the grid wait |
| 6:32.859–6:52.233 | LAP 3 · RACING UNDERWAY | Brief acknowledgement, ending three seconds after the last opening pit starter exits |

Ranges include their start and exclude their end. These boundaries explain the replay; the observed launch is **not a certified lights-out time**, and Hamilton's zero-speed period is not proof of an identical stop time for every car. His timing lap remains lap 2 for the short launch-to-line interval. Pit starters wait at pit exit.

`public/assets/replay-start-context.mjs` builds this event-specific context only when session 11731, the standing-start message, a fresh sustained stop and the lap boundaries are present. The renderer displays an amber grid-wait banner, then a green launch/racing banner. The top status heading becomes RACE CONTEXT. Existing active yellow, SC, VSC or red warnings take precedence. The lap-3 acknowledgement clears shortly after the field resumes, restoring the raw race-status display rather than staying for the whole lap. Its expiry uses the latest available lap-3 crossing or lap-2 pit release, plus three replay seconds; it stays visible for at least eight replay seconds after Hamilton's lap-3 crossing and never extends beyond his lap 3. When optional field details are absent, the eight-second duration is used. This is a UI display duration, not an additional race-control event.

The clock keeps advancing while cars wait. Pause, speed changes and backward seeking use the same deterministic boundaries. No recorded source rows, positions, pit visits, flags, telemetry, map paths or lap times are changed. Missing messages do not produce a guessed explanation. Data notes links to the race report and describes this distinction.

## Validation and update

The logic suite covers exact phase boundaries, absent messages, another session, stale/moving telemetry, data immutability and the distinction between launch and timing lap 3. Native browser checks cover all phases, expiry, reverse seeking, a running clock during the stop, real-warning precedence, missing race-control data, full labels at three desktop sizes and mobile overflow. Existing playback, field fallback and Lap Lab browser suites also pass.

Run `git pull --ff-only`, then refresh the replay page with **Ctrl+F5**. No database import or new dependency is required for these labels.
