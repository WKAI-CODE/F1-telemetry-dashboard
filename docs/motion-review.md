# Full-field motion review

Reviewed all 22 prepared location streams on the shared replay clock. The displayed circuit and pit route remain schematic; this review detects animation anomalies, not certified real-world speed.

## Lawson’s opening-lap jumps

Lawson (#30) repeatedly reports (-7201, -8347), far outside the reference-lap bounds (x: -5126 to 6425; y: -5507 to 3872). It occurs through 44.701 seconds and again from 348.422 through 392.823 seconds. Usable readings resume at 45.840 and 393.822 seconds. Projecting these points onto the circuit previously made the dot sweep between distant track segments, with implied movements of thousands of km/h.

The display now rejects points more than 10% of map extent from both the circuit and pit route. It returns unavailable through invalid spans and does not bridge them. No replacement trajectory is invented. A driver can therefore disappear briefly without being retired; DNF still requires a confirmed result and the separate documented terminal-stop estimate.

The opening-grid correction also previously risked blending a full circuit when the first projected point was near the end of the closed line. It now uses the shortest signed circular distance. Invalid or late opening coordinates do not receive a delayed grid sweep.

## Smoothing and audit

Valid on-track progress is unwrapped around start/finish and fitted locally over ±1.1 seconds, with correction bounded to 2.5% of map extent. Separate spans prevent fitting across missing readings, large gaps or pit travel. Pit join anchors, pre-movement positions and stationary plateaux are preserved. Raw source arrays and timestamps remain unchanged.

The audit compared each adjacent prepared on-track pair no more than 1.5 seconds apart, converting circuit distance to an implied speed using the 5543 m circuit length. After correction, Lawson has no intervals over the diagnostic 450 km/h threshold. Across all 22 drivers, one interval remains: Hülkenberg, 57.181–58.081 seconds, approximately 458 km/h implied. This remaining coordinate/timestamp jitter is not displayed as measured speed. There are no thousand-km/h sweeps in the audited valid pairs. Pit travel and unavailable spans are excluded from that diagnostic. It does not establish exact GPS accuracy or prove every displayed pass happened on track.

Regression tests cover Lawson’s invalid periods, valid recovery, opening alignment, raw sample immutability, all-driver pit joins, retirement/rewind and continuous simulated returns for the 19 finishers.
