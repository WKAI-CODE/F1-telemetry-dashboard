# Developer tests and validation

Node.js is optional for these logic tests. From the repository root:

```powershell
node --test tests/replay-*.test.mjs
```

Current suite: **65 passing tests**. It uses Node's built-in runner; no npm dependencies. An individual `.test.mjs` file can be run while studying its module. [The file guide lists every suite and its purpose](../docs/file-guide.md#tests-and-fixtures).

Compact [fixtures](fixtures/README.md) and packaged snapshots supply inputs; fixtures do not add runtime telemetry.

## Integration evidence

- [Replay results](../docs/replay-test-results.json): accumulated API, source-row, layout, motion, failure/retry and browser checks.
- [Lap Lab validation](../docs/one-lap-testing.md) and [earlier results](../docs/one-lap-test-results.json).
- [Database validation](../database/TESTING.md), [results](../database/test_results.json) and [local validation SQL](../database/validate_import.sql).

The full browser/PHP/PostgreSQL harness ran in the connected isolated review workspace and is not packaged as a one-command repository browser suite. Reproducible commands committed here are the Node logic tests and import/validation tools.

Automated integration used Linux PHP 8.4.27, PostgreSQL 17.12 and Chromium 156. The owner separately confirmed updated local Windows/PHP 8.6 playback. Passing checks cover tested scenarios; they do not certify exact telemetry, surveyed geometry, every browser or absence of all bugs.
