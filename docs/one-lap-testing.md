# One-lap data-flow validation

Validated in an isolated Linux test environment with PHP 8.4.27, the PostgreSQL PDO extension, native PostgreSQL 17.12 and headless Chromium 156. The original full import script was loaded without changing its database-name guard. The user's own database was not accessed or modified by these checks.

## Backend and data

- Fetch all 55 laps through the actual HTTP/PHP/PDO/PostgreSQL path.
- Compare every returned telemetry row (24,017) and location row (24,404) with the reviewed CSV snapshot, including numeric values, booleans, NULLs and UTC dates.
- Match lap times, lap-end positions, tyre compounds and reported ages for every lap.
- Preserve 43 unavailable throttle readings and 70 unavailable brake readings, with raw values separate.
- Return HTTP 400 for invalid, out-of-range, fractional, array and SQL-like lap inputs; return 405 for unsupported methods and 404 for a missing imported lap.
- Return a generic 500 for an incorrect database password without exposing credentials, SQL exception details or filesystem paths.
- Confirm that private project files are not served from the public web root and that read-only transactions reject an attempted write in the isolated fixture.

## Browser

- Default lap 31 displays 1:48.868, P5 and Soft tyres.
- Submitting lap 32 displays 2:00.477, P7, Medium tyres fitted used, and reported age 4.
- Lap 2's missing sector 3 stays labelled calculated; lap 1's first sector stays labelled provider-only.
- Filtering unavailable controls displays dashes instead of raw 104 values.
- A failed load hides the previous result rather than presenting stale data.
- Desktop and narrow mobile layouts were checked; no uncaught page errors or page-wide horizontal overflow occurred in the tested mobile viewport.

The owner subsequently confirmed local Windows/PHP 8.6 operation; this does not extend the automated Linux checks above to an automated Windows run. Startup instructions remain in [the guide](one-lap-check.md). This document covers the separate lap inspector; animated-replay checks are recorded in replay-test-results.json. Test results are recorded in `one-lap-test-results.json`.

## Lap Lab redesign validation — 16 December 2026

The redesigned frontend keeps the same API. Browser checks cover recorded lap 31/32 values, eight-row pagination and unavailable filtering, three chart channels with gaps, provider-only/calculated split badges, selected-lap replay links, rapid requests with abort/stale-response protection and failed-load recovery. The page fits without page-wide overflow at 1920×1080, 1440×900, 1366×768, 1024×768, 768×1024, 390×844 and 360×800. No uncaught JavaScript errors occurred. No new runtime dependencies or database import are required.
