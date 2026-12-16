# Database validation

The import was validated in an isolated PGlite environment using its PostgreSQL 19.0 engine (PGlite 0.6.3). PGlite is only a preparation-time validation tool; it is not a project runtime dependency. No command connected to or changed the user's computer/database during this validation.

Checks performed:

- Execute the complete schema and dataset import, including foreign keys, indexes, view and validation block.
- Execute the import a second time; all reviewed row counts remain unchanged.
- Compare every imported telemetry row (24,017) and location row (24,404), including raw values, NULLs, booleans, numeric values and UTC timestamps, against the source CSVs. Equivalent timestamp spellings with/without zero fractional digits were normalized for comparison.
- Reject a normalized throttle value of 104 marked recorded.
- Reject an event referencing a missing driver and reject deleting a lap referenced by samples.
- Force a validation failure late in a fresh import, roll back, and confirm that no project schema remains.
- Check that the production database-name guard rejects the wrong database.
- Verify the ZIP and deterministic reconstruction from its included source files.

PGlite's test database has a fixed internal database name. The production guard was tested for rejection separately, then only the marked database-name guard was removed in the embedded-engine harness to run the import. All data, schema, transaction and validation SQL remained unchanged. The user's actual PostgreSQL installation is still the final import target; its version has not been inferred from the libpq client-library version.

`test_results.json` records the engine version and successful checks. `validate_import.sql` repeats the dataset invariants in pgAdmin after local import.

## Final quality-constraint validation — 16 December 2026

Native PostgreSQL 17.12 and PHP 8.4.27 tests additionally reproduced the legacy NULL loophole and verified the new migration, CLI startup helper, fresh import and repeat import. Recorded-raw NULL/mismatch edits are rejected; legitimate unavailable readings still allow NULLs. Repeated migration is safe and recorded-row fingerprints are unchanged. A corrupted legacy fixture failed atomically without automatic repair. Wrong-database and connection failures were handled safely. The current ZIP reproduces byte-for-byte from its included source. See final_quality_validation in test_results.json and the final bug-fix guide.
