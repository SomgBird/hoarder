# Current plan and handoff

Alpha 0.1 is the last verified release. [VERSION](VERSION) already reads `0.2.0-alpha` on this branch. See the [release evidence](docs/releases/alpha-0.1/README.md), [backup specification](docs/specs/BACKUP_RESTORE.md) and [pre-alpha history](docs/history/PRE_ALPHA_PLAN.md). Follow the [agent workflow](docs/development/WORKFLOW.md) and [alpha roadmap](ROADMAP.md).

## Active task — Alpha 0.2 catalog foundation

- **Status** — In progress. [Tracker and schema 2](docs/releases/alpha-0.2/TRACKER.md) are implemented on this branch. The [release](ROADMAP.md#alpha-02--wanted-tracking-catalog-upgrade-shopping-and-barcode-printing) remains in progress.
- **Owner requirements** — Include [editor and read-only Explorer item page updates](ROADMAP.md#catalog-upgrade) in the Alpha 0.2 database upgrade. Cover media and platform combinations, including Game Boy Advance cartridges and consoles. Keep wanted tracking ahead of scanning. Shopping and barcode printing stay in 0.2.
- **Collector action** — Describe one [GBA edition](docs/specs/ALPHA_0_2.md#worked-example--game-boy-advance), compare loose and boxed copies with expected contents and record a compatible handheld.
- **After reopening** — Explorer shows the edition, expected contents, distinct inventories and compatible model at their original addresses. The edition’s wanted searches and check times survive restart and restore.
- **Existing support** — [Item and copy routes](backend/app/routers/items.py), [Tracker](frontend/src/pages/Tracker/Tracker.tsx), [staged upgrades](backend/app/backup/upgrade.py) and [versioned archive validation](backend/app/backup/database.py). Existing games have a primary platform and format.
- **First missing piece** — The [schema 3 tables and migration](docs/releases/alpha-0.2/SCHEMA_THREE.md) are in place. The item API cannot yet save or read edition labels and expected components.
- **Proposed scope** — Follow the [schema 3 model](docs/specs/CATALOG_DATABASE.md#relational-model) and [example records](docs/specs/CATALOG_DATABASE.md#example-records). Prove the GBA case before adding the remaining media forms, Shopping List or printing.

## Implementation slices

1. Add edition and expected component schemas, item CRUD and generated types. Preserve UUIDs on retry and reorder. Omitted fields retain saved values.
2. Implement per-copy inventory and compatible hardware through CRUD, API and generated types.
3. Connect Page Editor and Copy Editor to the new fields. Update the [item view](frontend/src/components/Explorer/explorer_pages/ItemPage/ItemView.tsx) shared by Explorer and [Page Editor preview](frontend/src/pages/PageEditor/ItemLayoutEditor.tsx).
4. Reopen the edition, two copies and handheld after restart and restore. Record the checks alongside the [Tracker evidence](docs/releases/alpha-0.2/TRACKER.md).

## Acceptance checks

- [x] Freeze the ordered schema 2 definitions and verify both original backup modes, two tracked items, timestamps, photo edits and copy retries after reopening.
- [x] Upgrade to schema 3 with new facts unknown. Reopen schema 1 and 2 full and database backups.
- [ ] In Page Editor, set the edition label and expected cartridge, box and manual. In Copy Editor, record loose and boxed inventories. Preserve unknown values.
- [ ] After editing the shared label, restart and restore. Verify the read-only Explorer item page and Page Editor preview agree on the updated edition and both inventories. Only the boxed copy has an extra insert and battery service.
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
| Date, branch, revision | 2026-12-28 on `hoarder-alpha-0.2`, schema 3 migration commit based on `aa75429`. |
| Outcome/tree | This commit includes [schema 2 fixtures](docs/releases/alpha-0.2/SCHEMA_TWO.md), [schema 3 migration](docs/releases/alpha-0.2/SCHEMA_THREE.md), archive validation, copy source cleanup, preview, Help, regressions and docs. No publication, VERSION change or owner collection access. |
| Decisions | Keep ZIPs outside Git. Only seed a hardware type in the 2 → 3 step. Preserve existing IDs and descriptions. Leave new facts unknown. Keep [Tracker behavior](docs/releases/alpha-0.2/TRACKER.md) and [recovery copies](backend/README.md#upgrading-a-collection). |
| Checks and evidence | See [migration and restore checks](docs/releases/alpha-0.2/SCHEMA_THREE.md#migration-and-restore-checks) for both historical producers, restart and CLI. Backend passed 116 tests with one Windows skip. Local links and `git diff --check` passed. Frontend passed 168 tests, lint, build, generated types comparison and Chrome preview checks at 1200 and 390 px. |
| Planning follow-up | Made editor, preview and Explorer requirements explicit in ROADMAP and PLAN. Preserved the uncommitted API work. Local links, fragments and `git diff --check` passed. No product tests rerun. |
| Open issues | Windows locked-file verification and alternate-theme review outside Tracker remain open for 0.2. Closing the restore tab can lose its pending token. See [navigation and manual create retry findings](docs/development/CODE_REVIEW.md#remaining-findings). |
| Next action | Implement [edition and expected component writes](docs/specs/CATALOG_DATABASE.md#editing-and-api-contract) and reads through the item API, including retry, reorder and referenced component protection. |
