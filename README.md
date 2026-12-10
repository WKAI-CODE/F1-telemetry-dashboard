# F1 Telemetry Replay Dashboard

A learning project using Python, PHP, PostgreSQL, HTML, CSS and JavaScript.

## Current milestone

The local PHP/PostgreSQL connection and private GitHub repository are working. Next: create the dedicated project database and import the reviewed Hamilton dataset. No browser dashboard has been built yet.

- [Database setup and import](database/README.md)
- [Database schema](database/schema.sql)
- [Validation queries](database/validate_import.sql)
- [Project plan and selected features](docs/project-plan.md)
- [Data review and limitations](docs/data-review.md)

Start with the database guide. The import package loads all reviewed rows in bulk, preserves quality labels and does not contain database passwords.
