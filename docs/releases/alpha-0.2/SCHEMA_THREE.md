# Schema 3 migration

2026-12-28 · `hoarder-alpha-0.2` · base `aa75429` plus local [Tracker fixtures](SCHEMA_TWO.md) and migration changes. Alpha 0.2 remains in progress.

## Collector impact

Download a full backup with the old app before opening an existing collection. Both startup and the seed CLI now upgrade through each applicable version. The [recovery copy](../../../backend/README.md#upgrading-a-collection) stays outside routine cleanup. New full and database exports require a schema 3 reader. ZIP format and media-only behavior are unchanged.

A schema 1 restore has an empty wanted list. A schema 2 restore keeps the backup’s wanted entries, saved searches and check times. The upgrade adds the hardware type and leaves all new facts unknown. A matching lowercase `hardware` keeps its number and description. An ambiguous name stops conversion. No owned units or platform links are inferred.

The [catalog tables](../../../backend/app/db/models/catalog.py) and [revision 1 storage profiles](../../../backend/app/db/schemas/catalog.py) are implemented. Each detail is a single observation with up to 64 KiB of UTF-8 JSON. Editor and API support for these fields, including creating hardware, remains open. The populated schema 3 checks below use synthetic SQL rows.

## Migration and restore checks

- [Migration tests](../../../backend/tests/test_catalog_upgrade.py) interrupted the second step after a verified 1 → 2 conversion. The live schema 1 bytes stayed unchanged. A successful retry retained a byte-identical original checkpoint. Ambiguous hardware names, schema drift and invalid searches failed before installation.
- Replayed the [original archives](SCHEMA_TWO.md#reproduce-the-capture) from `aa75429` and [Alpha 0.1 producer](TRACKER.md#upgrade-fixtures) from `b4610cb` against disposable TestClient roots. Full and database-only previews reported 2 → 3 and 1 → 3 respectively. Both schema 1 restores reopened with empty tracking. JSON and multipart retries retained copies 1 and 2. The next allocation was 4.
- For schema 2, cancellation preserved live bytes and duplicate confirmation succeeded. Compared every populated fixture table on two reopens, allowing exactly one new hardware type. All nine catalog tables remained empty. Four searches retained IDs and UTC values including two unchecked searches. Full restored both photos byte for byte. Database-only reported and retained two missing photos. Checked old multipart edit replay, mismatched retries and retired number 3.
- Ran `python -m app.db.seed` twice per disposable absolute `HOARDER_DATA_DIR` from `backend/` for fresh, extracted schema 1 and extracted schema 2 full collections. Each reopened on 3 with one hardware reference. Search counts remained 0, 0 and 4.
- The schema 3 full round trip retained the service observation for the second cartridge. Deleting that copy removed its inventory, observation and unused source while preserving the edition component and other copies. Separate checks cover shared sources, foreign owner combinations, malformed records and GBA header fields.

## Interface and automated checks

Used loopback Uvicorn, Vite and a temporary headless Chrome profile with disposable storage. Enter activated Preview and Cancel for both original full archives. At 1200 px the schema 1 preview warned about empty tracking. At 390 px the schema 2 preview explained that searches and check times return. Document widths were 1200 and 373 px. Followed the contextual Help link and verified the schema guidance. These were DOM checks in the default theme.

From `backend/` on Python 3.14.7, `python -m unittest discover -s tests` with a disposable data root passed 116 tests and skipped the Windows-only file sharing test on macOS. Starlette warned about the TestClient HTTP dependency. Local links, fragments and `git diff --check` passed.

From `frontend/` on Node 24.21.0, `npm test` passed 168 tests. `npm run lint`, `npm run build` and `npm run check:types` with the backend interpreter passed. Vite warned about the 583 kB main chunk. No OpenAPI changes or generated file edits.

Windows locked-file behavior, alternate themes and the complete collector walkthrough remain open. No owner data, publication or VERSION change.
