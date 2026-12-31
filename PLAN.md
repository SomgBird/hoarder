# Current plan and handoff

Alpha 0.1 is the last verified release. [VERSION](VERSION) already reads `0.2.0-alpha` on this branch. See the [release evidence](docs/releases/alpha-0.1/README.md), [backup specification](docs/specs/BACKUP_RESTORE.md) and [pre-alpha history](docs/history/PRE_ALPHA_PLAN.md). Follow the [agent workflow](docs/development/WORKFLOW.md) and [alpha roadmap](ROADMAP.md).

## Active task — Alpha 0.2 catalog foundation

- **Status** — In progress. [Tracker and schema 2](docs/releases/alpha-0.2/TRACKER.md) are implemented on this branch. The [release](ROADMAP.md#alpha-02--wanted-tracking-catalog-upgrade-shopping-and-barcode-printing) remains in progress.
- **Owner requirements** — Include [editor and read-only Explorer item page updates](ROADMAP.md#catalog-upgrade) in the Alpha 0.2 database upgrade. Cover media and platform combinations, including Game Boy Advance cartridges and consoles. Keep wanted tracking ahead of scanning. Shopping and barcode printing stay in 0.2.
- **Collector action** — Describe one [GBA edition](docs/specs/ALPHA_0_2.md#worked-example--game-boy-advance), compare loose and boxed copies with expected contents and record a compatible handheld.
- **After reopening** — Explorer shows the edition, expected contents, distinct inventories and compatible model at their original addresses. Each copy keeps its physical grade, completeness, service history and dated tests. The edition’s wanted searches and check times survive restart and restore.
- **Existing support** — [Item and copy routes](backend/app/routers/items.py), [Tracker](frontend/src/pages/Tracker/Tracker.tsx), [staged upgrades](backend/app/backup/upgrade.py) and [versioned archive validation](backend/app/backup/database.py). Existing games have a primary platform and format.
- **First missing piece** — Copy Editor records cartridge observations with row photos. Structured save memory technology reported for one cartridge remains to be added.
- **Proposed scope** — Follow the [schema 3 model](docs/specs/CATALOG_DATABASE.md#relational-model) and [example records](docs/specs/CATALOG_DATABASE.md#example-records). Prove the GBA case before adding the [remaining media forms](docs/specs/ALPHA_0_2.md#format-implementation-checklist), Shopping List or printing.

## Implementation slices

1. Implemented edition and expected component schemas, item CRUD and generated types. See [API tests](backend/tests/test_editions.py).
2. Implemented per-copy inventory for JSON and multipart saves. See [inventory tests](backend/tests/test_inventory.py).
3. Implemented hardware models and platform support in the API, Page Editor, Explorer and saved layout preview. See [hardware tests](backend/tests/test_hardware.py).
4. Implemented the [Edition tab](frontend/src/pages/PageEditor/PageEditorWorkspace/EditionEditor.tsx) and shared Info rows for Explorer and [Layout preview](frontend/src/pages/PageEditor/ItemLayoutEditor.tsx).
5. Connected [Copy Editor](frontend/src/pages/CopyEditor/CopyForm.tsx) and [Copies](frontend/src/components/OwnedCopies/OwnedCopies.tsx) to the inventory API.
6. Reopened the edition, two copies and handheld after restart and full restore. See [inventory evidence](docs/releases/alpha-0.2/INVENTORY.md).
7. Implemented dated service events for a copy or inventory line. [API tests](backend/tests/test_service_events.py) cover multiple repairs, retry, restart and full restore.
8. Implemented the Copy Editor Service tab and read-only service history. [Verified in Chrome](docs/releases/alpha-0.2/INVENTORY.md#dated-service-history-walkthrough).
9. Simplified service facts and separated physical condition from completeness. [Schema 4](docs/specs/CATALOG_DATABASE.md#copy-condition-and-completeness) preserves previous grades and repairs.
10. Implemented dated test results on a copy or inventory line alongside service history. See [verification](docs/releases/alpha-0.2/INVENTORY.md#dated-test-results).
11. Implemented [private hardware serials](docs/releases/alpha-0.2/INVENTORY.md#private-hardware-serials) in Copy Editor and both copy write paths.
12. Implemented [installed firmware](docs/releases/alpha-0.2/INVENTORY.md#installed-firmware) in Copy Editor, copy details, Explorer and Layout preview.
13. Added [firmware review](docs/releases/alpha-0.2/INVENTORY.md#firmware-review) in Copy Editor and retained evidence in the read-only views.
14. Implemented [GBA cartridge headers](docs/releases/alpha-0.2/INVENTORY.md#gba-cartridge-headers) in Copy Editor, copy details, Explorer and Layout preview.
15. Added [physical case stamps](docs/releases/alpha-0.2/INVENTORY.md#gba-case-stamps) to GBA cartridge inventory lines and read-only views.
16. Added [observed PCB revisions](docs/releases/alpha-0.2/INVENTORY.md#gba-pcb-revisions) to GBA cartridge inventory lines and read-only views.
17. Added [board panel positions](docs/releases/alpha-0.2/INVENTORY.md#gba-panel-positions) to cartridge inventory and read-only views.
18. Added [ROM and flash markings](docs/releases/alpha-0.2/INVENTORY.md#gba-chip-markings) to GBA cartridge inventory and read-only views.
19. Expanded the [Harbor Routes demo](docs/releases/alpha-0.2/INVENTORY.md#expanded-demo-collection) with inspected cartridges and three Tideglass readers.
20. Added [RTC markings](docs/releases/alpha-0.2/INVENTORY.md#gba-real-time-clock-markings) to GBA cartridge inventory and read-only views.
21. Added [battery cell markings](docs/releases/alpha-0.2/INVENTORY.md#gba-battery-cell-markings) to GBA cartridge inventory and read-only views.
22. Added [printed codes on expected parts](docs/releases/alpha-0.2/INVENTORY.md#printed-codes-on-expected-parts) in Page Editor and Info.
23. Added [front-label product codes](docs/releases/alpha-0.2/INVENTORY.md#gba-front-label-product-codes) on observed cartridges and a mismatch message in Copies.
24. Added [inventory row photos](docs/releases/alpha-0.2/INVENTORY.md#inventory-row-photos) for expected parts and extras in Copy Editor.

## Acceptance checks

- [x] Freeze the ordered schema 2 definitions and verify both original backup modes, two tracked items, timestamps, photo edits and copy retries after reopening.
- [x] Upgrade to schema 3 with new facts unknown. Reopen schema 1 and 2 full and database backups.
- [x] Save and reorder expected contents through the item API. Preserve IDs, omitted fields and references on retry, restart and full restore.
- [x] Save distinct inventories through both copy APIs. Reopen and restore them with photos, preserve legacy retries and reject cross-item and cross-copy references.
- [x] In Page Editor, set the edition label and expected cartridge, box and manual. Reorder, retry a blocked removal and reopen the saved contents in Explorer and preview.
- [x] In Copy Editor, record loose and boxed inventories. Preserve unknown values.
- [x] After editing the shared label, restart and restore. Verify the read-only Explorer item page and Page Editor preview agree on the updated edition and both inventories. Only the boxed copy has an extra insert and battery service note.
- [x] Save two structured service events on the boxed cartridge through the API. Preserve both through retries, restart and full restore.
- [x] Record and reopen the boxed cartridge's service history in the app. Exercise Save, Cancel, retry, keyboard, Help and desktop and narrow layouts.
- [x] Save Good condition and Incomplete completeness on the same copy. Reopen both after retry, restart and restore alongside the revised service fields.
- [x] Open and restore schema 3. Move the legacy Incomplete grade to completeness, preserve the condition notes and retain earlier service facts.
- [x] Save a failed and a passing cartridge test alongside a repair. Preserve both tests through retry, restart and full restore. Verify Explorer, Layout preview, Help, keyboard and 1200 px and 390 px layouts.
- [x] Reopen the compatible model and its separate unit without changing game ownership after full restore.
- [x] Record private serials on units and keep them out of lists, searches and browser print.
- [x] Save different installed firmware versions on two units of one model and reopen both after restart and restore.
- [x] Review two conflicting firmware observations and reopen the chosen version with both sources preserved.
- [x] Record a GBA header code and revision on one cartridge and reopen them after restart and restore without changing another copy.
- [x] Reopen a physical case stamp on one cartridge separately from its software revision after restart and full restore.
- [x] Record an observed PCB revision on one cartridge and reopen it alongside its stamp and header after restart and full restore.
- [x] Record a panel position on one board and reopen it independently of the PCB revision after restart and full restore.
- [x] Reopen separate ROM and flash markings on one cartridge after restart and full restore. Keep the other cartridge unchanged.
- [x] Reopen a real-time clock chip marking on one cartridge independently of ROM and flash after restart and full restore.
- [x] Record a battery cell marking on one cartridge and reopen it independently of the RTC marking after restart and full restore.
- [x] Save printed codes for expected cartridge, box and manual. Reorder the parts and reopen their codes in Info after restart and full restore. Preserve the owned cartridge’s software header.
- [x] Record a different product code on one GBA cartridge and reopen it after restart and full restore. Keep the shared expected code, case stamp, software header and other copy intact.
- [x] Upload photos on an expected part and an extra, confirm both thumbnails open Image Viewer, and reopen the same row links after restart and full restore.
- [ ] Preserve old item and copy addresses, submissions, searches, links, layouts, media and unknowns across upgrade, interruption and all backup scopes.
- [x] For inventory, exercise Save, Cancel, retry, keyboard, Help and both 1200 px and 390 px layouts. Record applicable automated checks.

## Decisions and invariants

- Preserve React95 and read-only Explorer item pages. Use Page Editor and Copy Editor for edits.
- Preserve reserved item and copy numbers, retry identities, block IDs and collection addresses. Copies imply ownership. Otherwise preserve the stored ownership flag, including unset. Keep shared images while any supported owner references them.
- Keep the six built-in layout sections exactly once with saved order and theme. Render barcodes within their existing section. Retain the owner's disabled-control visibility decision.
- Browser preferences stay local. Collection-owned layouts, themes and wanted data belong in collection backups.
- See [pre-alpha decisions](docs/history/PRE_ALPHA_PLAN.md#decisions-to-carry-forward) for rationale.

## Session handoff

| Field | Checkpoint |
| --- | --- |
| Date, branch, revision | 2026-12-31 on `hoarder-alpha-0.2`. The commit containing this handoff, “Attach photos to inventory rows and recover interim schema”, follows `1a42948`. |
| Outcome | Upload photos on a Copy Editor inventory row, including an extra. Click its thumbnails to open Image Viewer in Copy Editor, Explorer or Layout preview. The owner’s collection starts after converting the interim field-photo layout. |
| Checks | 154 backend passes and one Windows symlink skip after the startup fix. Earlier row-photo checks had 198 frontend passes, lint, build, generated types and Chrome at 1200 and 390 px. The owner’s collection is serving requests on port 8000. See [inventory row photo verification](docs/releases/alpha-0.2/INVENTORY.md#inventory-row-photos). |
| Decision | Link a copy photo to its row in schema 5. Clearing a row retains its saved photos as general copy photos. Startup accepts the exact interim field-photo layout through staged conversion and a recovery checkpoint. |
| Open issues | Windows locked-file verification and alternate-theme review outside Tracker remain open for 0.2. Closing the restore tab can lose its pending token. See [navigation and manual create retry findings](docs/development/CODE_REVIEW.md#remaining-findings). |
| Next action | Proposed next step is to record save memory technology reported for an individual GBA cartridge, using its own evidence alongside the chip markings and header. |
