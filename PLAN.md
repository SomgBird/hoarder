# Current plan and handoff

Alpha 0.1 is the last verified release. [VERSION](VERSION) already reads `0.2.0-alpha` on this branch. See the [release evidence](docs/releases/alpha-0.1/README.md), [backup specification](docs/specs/BACKUP_RESTORE.md) and [pre-alpha history](docs/history/PRE_ALPHA_PLAN.md). Follow the [agent workflow](docs/development/WORKFLOW.md) and [alpha roadmap](ROADMAP.md).

## Active task — Alpha 0.2 catalog foundation

- **Status** — Planned. [Tracker and schema 2](docs/releases/alpha-0.2/TRACKER.md) are implemented on this branch. The [release](ROADMAP.md#alpha-02--wanted-tracking-catalog-upgrade-shopping-and-barcode-printing) remains in progress.
- **Owner requirements** — Cover media and platform combinations, including Game Boy Advance cartridges and consoles. Keep wanted tracking ahead of scanning. Shopping and barcode printing stay in 0.2.
- **Collector action** — Describe one [GBA edition](docs/specs/ALPHA_0_2.md#worked-example--game-boy-advance), compare loose and boxed copies with expected contents and record a compatible handheld.
- **After reopening** — Explorer shows the edition, expected contents, distinct inventories and compatible model at their original addresses. The edition’s wanted searches and check times survive restart and restore.
- **Existing support** — [Item and copy routes](backend/app/routers/items.py), [Tracker](frontend/src/pages/Tracker/Tracker.tsx), [staged upgrades](backend/app/backup/upgrade.py) and [versioned archive validation](backend/app/backup/database.py). Existing games have a primary platform and format.
- **First missing piece** — Preserve the exact schema 2 template and disposable full and database backups with wanted entries before changing SQLModel metadata.
- **Proposed scope** — Follow the [schema 3 model](docs/specs/CATALOG_DATABASE.md#relational-model) and [example records](docs/specs/CATALOG_DATABASE.md#example-records). Prove the GBA case before adding the remaining media forms, Shopping List or printing.

## Implementation slices

1. Freeze schema 2. Extend the [migration path](docs/specs/CATALOG_DATABASE.md#migration-and-recovery) for schema 3. Preserve both schema 1 and 2 archive support and pin copy retry encodings.
2. Implement edition components, per-copy inventory and compatible hardware through CRUD, API and generated types. Connect Page Editor, Copy Editor, shared preview and read-only Explorer.
3. Reopen the edition, two copies and handheld after restart and restore. Record the checks alongside the [Tracker evidence](docs/releases/alpha-0.2/TRACKER.md).

## Acceptance checks

- [ ] Compare a loose cartridge and a boxed set against one edition with cartridge, box and manual. Preserve unknown values. Edit the shared edition label and verify both copies see it after restore. Only the boxed copy has an extra insert and battery service.
- [ ] Reopen the compatible model and its separate unit without changing game ownership. Keep private serials out of lists.
- [ ] Preserve old item and copy addresses, submissions, searches, links, layouts, media and unknowns across upgrade, interruption and all backup scopes.
- [ ] Exercise Save, Cancel, retry, keyboard, Help and both 1200 px and 390 px layouts. Record applicable automated checks.

## Decisions and invariants

- Preserve React95 and read-only Explorer item pages. Use Page Editor and Copy Editor for edits.
- Preserve reserved item and copy numbers, retry identities, block IDs and collection addresses. Copies imply ownership. Otherwise preserve the stored ownership flag, including unset. Keep shared images while any supported owner references them.
- Keep the six built-in layout sections exactly once with saved order and theme. Render barcodes within their existing section. Retain the owner's disabled-control visibility decision.
- Browser preferences stay local. Collection-owned layouts, themes and wanted data belong in collection backups.
- See [pre-alpha decisions](docs/history/PRE_ALPHA_PLAN.md#decisions-to-carry-forward) for rationale.

## Session handoff

| Field | Checkpoint |
| --- | --- |
| Date, branch, revision | 2026-12-28 on `hoarder-alpha-0.2` at `954974c`. |
| Outcome/tree | The [field ownership plan](docs/specs/CATALOG_DATABASE.md#field-ownership) is committed. Uncommitted Tracker changes add internal scrolling, wanted filtering and compact collapsible search lists, with Help, tests and documentation. Filtering and folding reset on reopening. No publication, VERSION change or owner collection access. |
| Decisions | HTTP(S) destinations without login details. Normalize SQLite Tracker times to UTC at the column boundary for both launcher and test environments. Display local time. Never checked sorts first within each item. Destination changes require review and reset the check. Upgrade copies persist under [collection storage](backend/README.md#upgrading-a-collection). |
| Checks and evidence | Tracker UI passed 165 frontend tests, lint, build, [browser checks](docs/releases/alpha-0.2/TRACKER.md#long-wanted-lists), local links and `git diff --check`. Backend suite skipped for UI changes. See historical [Tracker verification](docs/releases/alpha-0.2/TRACKER.md) for the suites, original archives, copy replay, disposable browser restart and [launcher timezone fix](docs/releases/alpha-0.2/TRACKER.md#launcher-timezone-regression). |
| Open issues | Windows locked-file verification and alternate-theme review outside Tracker remain open for 0.2. Closing the restore tab can lose its pending token. See [navigation and manual create retry findings](docs/development/CODE_REVIEW.md#remaining-findings). |
| Next action | Capture the schema 2 template and both DB-bearing archives with two tracked items before editing models. |
