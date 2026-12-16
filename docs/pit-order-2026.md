# Sepang 2026 pit-team allocation

Reviewed 16 December 2026 against the primary [FIA Document 7](https://www.fia.com/system/files/decision-document/2026_bahrain_grand_prix_in_malaysia_-_competition_notes_-_circuit_map_pit_lane_drawing_emergency_exits_map_and_red_zone.pdf), issued 01 October 2026 at 18:43. Page 3 is “PIT LANE – 2026 BAHRAIN GRAND PRIX IN MALAYSIA”, V1 – 01/10/2026. The PDF was retrieved from the FIA API host; its SHA256 and both URLs are stored in data/pit-order-11731.json.

The garage allocation strip is numbered 33 at its left through 1 at its right. Its FAST LANE chevrons point right, so the display orders the team groups with those chevrons as below. The large circuit/pit outline and the lower allocation strip have different presentation orientations; screen-left on the dashboard is not a garage-order definition.

| Team, following allocation-strip chevrons | Garage group |
|---|---|
| Cadillac | 31–33 |
| Alpine | 29–31 |
| Audi | 26–28 |
| Haas | 24–26 |
| Aston Martin | 21–23 |
| Racing Bulls | 19–21 |
| Williams | 16–18 |
| Ferrari | 14–16 |
| Red Bull | 11–13 |
| Mercedes | 9–11 |
| McLaren | 6–8 |

Some numbered garages are split between adjacent teams: 31 Cadillac/Alpine, 26 Haas/Audi, 21 Aston Martin/Racing Bulls, 16 Ferrari/Williams and 11 Red Bull/Mercedes. These shared allocations do not mean the teams share the same pit-stop working position. FOM/FIA allocations 1–5 are not team pit boxes.

The dashboard puts these groups at ordered fractions along its existing schematic lane, with small coloured box markers. An observed service plateau inside a visit is aligned to the assigned team box, preserving timestamps and monotone travel before/after it. The lap-2 long exit waits are separate queue anchors near lane exit, not service stops; any shorter observed service plateau still uses its assigned box. Visits without such a plateau do not receive an invented stop. Both cars of a team use that box. During the labelled post-race simulation, two small offsets keep teammates’ parked markers distinguishable.

Garage order/numbers come from the drawing. Exact normalized spacing, the inferred service plateau, teammate offsets and final return paths are calculated or simulated display choices, not surveyed box GPS or recorded parking locations. Reviewed Hamilton pit bounds and approximate other-driver windows remain unchanged. Source snapshots/database samples are not rewritten.
