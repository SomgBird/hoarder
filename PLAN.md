# Current plan and handoff

Alpha 0.1 is the last verified release. [VERSION](VERSION) already reads `0.2.0-alpha` on this branch. See the [release evidence](docs/releases/alpha-0.1/README.md), [backup specification](docs/specs/BACKUP_RESTORE.md) and [pre-alpha history](docs/history/PRE_ALPHA_PLAN.md). Follow the [agent workflow](docs/development/WORKFLOW.md) and [alpha roadmap](ROADMAP.md).

## Active task — Alpha 0.2 catalog foundation

- **Status** — In progress. [Tracker and schema 2](docs/releases/alpha-0.2/TRACKER.md) are implemented on this branch. The [release](ROADMAP.md#alpha-02--wanted-tracking-catalog-upgrade-shopping-and-barcode-printing) remains in progress.
- **Owner requirements** — Include [editor and read-only Explorer item page updates](ROADMAP.md#catalog-upgrade) in the Alpha 0.2 database upgrade. Cover media and platform combinations, including Game Boy Advance cartridges and consoles. Keep wanted tracking ahead of scanning. Shopping and barcode printing stay in 0.2.
- **Collector action** — Describe one [GBA edition](docs/specs/ALPHA_0_2.md#worked-example--game-boy-advance), compare loose and boxed copies with expected contents and record a compatible handheld.
- **After reopening** — Explorer shows the edition, expected contents, distinct inventories and compatible model at their original addresses. The edition’s wanted searches and check times survive restart and restore.
- **Existing support** — [Item and copy routes](backend/app/routers/items.py), [Tracker](frontend/src/pages/Tracker/Tracker.tsx), [staged upgrades](backend/app/backup/upgrade.py) and [versioned archive validation](backend/app/backup/database.py). Existing games have a primary platform and format.
- **First missing piece** — The [copy API](docs/specs/CATALOG_DATABASE.md#copy-inventory-api) records inventory against expected components. Copy Editor and the shared Copies section still lack inventory controls and display.
- **Proposed scope** — Follow the [schema 3 model](docs/specs/CATALOG_DATABASE.md#relational-model) and [example records](docs/specs/CATALOG_DATABASE.md#example-records). Prove the GBA case before adding the [remaining media forms](docs/specs/ALPHA_0_2.md#format-implementation-checklist), Shopping List or printing.

## Implementation slices

1. Implemented edition and expected component schemas, item CRUD and generated types. See [API tests](backend/tests/test_editions.py).
2. Implemented per-copy inventory for JSON and multipart saves. See [inventory tests](backend/tests/test_inventory.py).
3. Implemented hardware models and platform support in the API, Page Editor, Explorer and saved layout preview. See [hardware tests](backend/tests/test_hardware.py).
4. Implemented the [Edition tab](frontend/src/pages/PageEditor/PageEditorWorkspace/EditionEditor.tsx) and shared Info rows for Explorer and [Layout preview](frontend/src/pages/PageEditor/ItemLayoutEditor.tsx).
5. Connect [Copy Editor](frontend/src/pages/CopyEditor/CopyForm.tsx) and [Copies](frontend/src/components/OwnedCopies/OwnedCopies.tsx) to the inventory API.
6. Reopen the edition, two copies and handheld after restart and restore. Record the checks alongside the [Tracker evidence](docs/releases/alpha-0.2/TRACKER.md).

## Acceptance checks

- [x] Freeze the ordered schema 2 definitions and verify both original backup modes, two tracked items, timestamps, photo edits and copy retries after reopening.
- [x] Upgrade to schema 3 with new facts unknown. Reopen schema 1 and 2 full and database backups.
- [x] Save and reorder expected contents through the item API. Preserve IDs, omitted fields and references on retry, restart and full restore.
- [x] Save distinct inventories through both copy APIs. Reopen and restore them with photos, preserve legacy retries and reject cross-item and cross-copy references.
- [x] In Page Editor, set the edition label and expected cartridge, box and manual. Reorder, retry a blocked removal and reopen the saved contents in Explorer and preview.
- [ ] In Copy Editor, record loose and boxed inventories. Preserve unknown values.
- [ ] After editing the shared label, restart and restore. Verify the read-only Explorer item page and Page Editor preview agree on the updated edition and both inventories. Only the boxed copy has an extra insert and battery service.
- [x] Reopen the compatible model and its separate unit without changing game ownership after full restore.
- [ ] Record private serials on units and keep them out of lists.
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
| Date, branch, revision | 2026-12-28 on `hoarder-alpha-0.2`, based on `bf990ef`. This checkpoint includes the edition, inventory and hardware APIs, generated types, tests and docs. |
| Documentation checkpoint | Added the format checklist to ALPHA_0_2.md and linked it from ROADMAP.md and PLAN.md. Local links, fragments, 23 format and collectible rows and `git diff --check` passed. Product tests were not rerun. |
| Prior implementation | Added clearer catalog labels, [React95 tooltips](frontend/src/components/CatalogLabel/CatalogLabel.tsx), [explanations](frontend/src/config/catalogHints.ts), Help and [editor tests](frontend/tests/editor-controls.test.mjs). Included with the catalog work in `bf990ef`. No VERSION, publication or owner collection changes. |
| Decisions | Dotted labels show hints on hover or keyboard focus. Escape dismisses them. Preserve existing API fields and values. Keep exact release date and primary platform on General, printed date on Edition and compatibility on Catalog. |
| Prior checks | Frontend `npm test` passed 176. `npm run lint`, `npm run build` (chunk size warning), local links and `git diff --check` passed. Backend and generated types unchanged this step. Prior backend suite passed 130 with one Windows skip. |
| Browser | Disposable Chrome in Brick at 1200 px and Modern Dark at 390 px. Verified game and adapter hints, hover, keyboard focus, Escape, visible panel bounds, optional part label, Layout preview and Explorer. Saved and compared unchanged item details. Earlier Edition walkthrough covered Cancel, blocked removal, retry, restart and preserved copy references. |
| Open issues | Windows locked-file verification and alternate-theme review outside Tracker remain open for 0.2. Closing the restore tab can lose its pending token. See [navigation and manual create retry findings](docs/development/CODE_REVIEW.md#remaining-findings). |
| Next action | Connect [per-copy inventory](docs/specs/CATALOG_DATABASE.md#copy-inventory-api) to Copy Editor and the shared Copies section. Compare loose and boxed copies, keep unchecked parts distinct from missing ones and preserve photo retries. |
