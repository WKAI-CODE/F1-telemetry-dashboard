# Credits and project description

## Project roles

| Contributor | Contribution |
|---|---|
| **WKAI-CODE — owner** | Original idea, feature selection, design direction, local setup/testing, feedback, v1.0 acceptance and ongoing learning |
| **ChatGPT — AI assistance** | Generated most code; assisted with research, explanations, documentation, debugging and test preparation/execution in the connected workspace |

This does not claim the owner independently wrote all the code. The next learning phase is to understand it and make small changes independently. AI output still needs review; source and display limitations are documented separately.

## Source data

The selected event combines OpenF1 records with reviewed supporting timing/race sources. Included metadata preserves source URLs, captured hashes, UTC origin and handling rules where available.

- [Data reference](../data/README.md): field maps, flags, timing, weather and display conventions.
- [Import guide](../database/README.md): Hamilton records and included provenance files.
- [Historical research](data-review.md): F1, FIA, Pirelli, TracingInsights/FastF1 references and timing discrepancies.
- [Pit-team interpretation](pit-order-2026.md) and [start context](opening-start-context.md).

Recorded/reported values, estimates, unavailable channels and simulations are distinct. Battery, synchronized opening-map motion and cooldown are educational simulations, not recovered physical sensor data. Source material retains its original rights/terms; the project does not claim ownership of it.

## Artwork and affiliation

The Ferrari-red number-44 car was generated/edited with ChatGPT's image-generation capability. It is a stylised UI illustration, not an official drawing or verified specific Ferrari chassis. [Details and prompt](car-art.md).

F1, FIA, Ferrari, team and driver names identify the subject matter. No official affiliation or endorsement is claimed. No repository-wide licence has been selected; this documentation update grants no new rights over third-party data or artwork.

## GitHub About description

> AI-assisted F1 replay dashboard with 22-driver maps, Hamilton telemetry, PHP/PostgreSQL and clearly labelled educational simulations.

Suggested topics: `f1`, `telemetry`, `data-visualization`, `javascript`, `php`, `postgresql`, `student-project`, `ai-assisted`.

About is repository metadata, separate from the README. A release/tag, visibility change or hosted demo is also separate from the completed v1.0 milestone.
