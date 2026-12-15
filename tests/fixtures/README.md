# Sepang display geometry fixture

`sepang-map.json` is a compact subset of the existing reviewed session 11731 import: every third location from reference lap 10 (x/y only), the two recorded pit windows with nearby location samples, and the final location. It retains the source coordinate system and replay clock. It is for developer tests, not an additional runtime feed.

The tests check schematic pit-route separation and non-crossing, per-visit joins, immutable input data and the explicitly simulated cooldown/park animation. Full-sample/API/browser validation is reported in `docs/replay-test-results.json`.

The Sepang placement test specifically requires the pit straight to lie on the paddock side of the main straight, with an outside-T15 entry and no racing-line crossings. Placement reference: circuit-details slide 03 and pit entry/exit slide 06 in https://www.sepangcircuit.com/media/wysiwyg/pdf/Daily_Safety_Briefing.pdf.
