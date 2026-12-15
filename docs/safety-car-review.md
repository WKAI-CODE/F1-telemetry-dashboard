# Safety-car position changes: review

## Finding

A position gain during SC/VSC is not by itself evidence of a prohibited on-track overtake. The replay reads timing ranks, rather than simulating passing. Pit visits, cars with a problem and race-control-authorised unlapping can change the order or let cars pass physically. The source feeds update asynchronously and are not sufficient to adjudicate every passing incident. We therefore retain recorded ranks and expose their context, rather than freezing all positions or inventing a give-back.

The rules explanation was cross-checked against FIA 2026 Sporting Regulations Section B, B5.12.2c, B5.13.2c and B5.13.4c: https://www.fia.com/system/files/documents/fia_2026_f1_regulations_-_section_b_sporting_-_iss_06_-_2026-04-28.pdf. These set out pit-related/problem-car exceptions, authorised unlapping and the control-line condition after the SC enters the pit entry. This project is a visual replay, not an official legality decision.

## Cases checked in this dataset

All times are seconds from the imported UTC replay origin. Pit windows below are derived from captured API exit dates and lane durations; their quality is documented in data/README.md.

| Replay time | Recorded change / message | Supporting context |
|---|---|---|
| 1288.866 (21:28.866) | Hamilton P17 → P15 under SC | Norris pit window 1264.225–1295.015 and Leclerc 1269.333–1297.984 both cover this update. Their recorded ranks change to P16/P17 at the same timestamp. |
| 5179.844 (86:19.844) | Hamilton P6 → P5 under SC | Piastri is in the derived pit window 5175.100–5202.500 and changes to P6 at the same timestamp. |
| 5759.186 (95:59.186) | Hamilton P5 → P4 under SC | Russell changes P4 → P5, then falls through the field. His captured coordinates become stationary around 5753 seconds and stay stationary; the final result marks DNF. This supports a stopped-car explanation without inventing an exact retirement timestamp. |
| 5435.886 (90:35.886) | Race control authorises cars 55, 5 and 11 to unlap | A physical pass by one of these cars during the permitted procedure does not establish an illegal gain of race position. The tower displays the recorded instruction after its timestamp. |

## Presentation changes

- Full-field map and pit badges make pit cycles visible; timing order remains independent of map geometry.
- The tower footer explains SC/VSC pit context or authorised unlapping, and preserves a duplicate-rank warning in its tooltip when needed.
- STOPPED means approximate coordinates remain within 10 source units for at least eight seconds; it does not pre-announce DNF.
- SC IN THIS LAP remains a recorded return phase; its text explains that passing resumes at the control line after the SC enters the pits.
- The approximate map cannot establish exact lateral placement, passing order or legality. OpenF1 location definitions: https://openf1.org/docs/#location.

The automated checks exercise the pit coincidences, unchanged source ranks, no premature unlapping message, closed SC/VSC bands, exact clock matching and all retained location samples.


## Later display refinement

The map now prominently labels SC/VSC and highlights the circuit amber. DNF-confirmed drivers are removed at documented terminal-stop estimates, rather than left stationary on the map indefinitely. In particular Russell becomes DNF at estimated replay time 5761.147; this helps explain why cars can pass him. STOPPED remains distinct for temporary waits. The exact retirement clock is still unavailable; the confirmed result and estimated removal time are separate facts.
