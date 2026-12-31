# Current plan and handoff

Alpha 0.1 is the last verified release. [VERSION](VERSION) already reads `0.2.0-alpha` on this branch. See the [release evidence](docs/releases/alpha-0.1/README.md), [backup specification](docs/specs/BACKUP_RESTORE.md) and [pre-alpha history](docs/history/PRE_ALPHA_PLAN.md). Follow the [agent workflow](docs/development/WORKFLOW.md) and [alpha roadmap](ROADMAP.md).

## Active task — Alpha 0.2 catalog foundation

- **Status** — In progress. [Tracker and schema 2](docs/releases/alpha-0.2/TRACKER.md) are implemented on this branch. The [release](ROADMAP.md#alpha-02--wanted-tracking-catalog-upgrade-shopping-and-barcode-printing) remains in progress.
- **Owner requirements** — Include [editor and read-only Explorer item page updates](ROADMAP.md#catalog-upgrade) in the Alpha 0.2 database upgrade. Cover media and platform combinations, including Game Boy Advance cartridges and consoles. Keep wanted tracking ahead of scanning. Shopping and barcode printing stay in 0.2.
- **Owner requirement** — Simplify Edition for all item types, preserve Copy Editor behavior and document the approach for future fields.
- **Collector action** — Enter common details first, expand specialist groups when needed and see which groups contain data.
- **After reopening** — Edition reopens with type-specific defaults and counts. Explorer and Layout preview show populated digital groups. Copies retain their linked parts.
- **Existing support** — The [GBA collection](docs/releases/alpha-0.2/INVENTORY.md#catalog-upgrade-and-backup-verification) and [digital release details](docs/specs/CATALOG_DATABASE.md#digital-game-release) survive restart and restore.
- **First missing piece** — Record the acquired entitlement and expiry on one digital game copy.
- **Proposed scope** — Continue copy-specific digital evidence in the [game checklist](docs/specs/ALPHA_0_2.md#game-checklist) using the [catalog field ownership rules](docs/specs/CATALOG_DATABASE.md#field-ownership).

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
25. Added [GBA save memory reports](docs/releases/alpha-0.2/INVENTORY.md#gba-save-memory-reports) in Copy Editor and Copies using the existing file report records.
26. Verified [catalog upgrade and backup recovery](docs/releases/alpha-0.2/INVENTORY.md#catalog-upgrade-and-backup-verification) for historical producers, all backup scopes and the current GBA collection.
27. Added [disc family and region](docs/releases/alpha-0.2/INVENTORY.md#expected-game-disc-details) per expected game disc. Verified the saved order and details in Explorer and Layout preview.
28. Added [intended builds and download requirements](docs/releases/alpha-0.2/INVENTORY.md#expected-disc-builds-and-downloads) for expected game discs.
29. Added [catalog IDs](docs/releases/alpha-0.2/INVENTORY.md#expected-disc-catalog-ids) for expected game discs in Page Editor and the shared read-only Info views.
30. Added [required accessories](docs/releases/alpha-0.2/INVENTORY.md#expected-disc-accessories) per expected game disc.
31. Added the [digital game storefront and public IDs](docs/releases/alpha-0.2/INVENTORY.md#digital-game-storefront-and-ids) to Page Editor and the read-only Info views.
32. Added [digital game release type](docs/releases/alpha-0.2/INVENTORY.md#digital-game-release-type) to Page Editor and the read-only Info views.
33. Added [advertised digital version and build](docs/releases/alpha-0.2/INVENTORY.md#advertised-digital-version-and-build) to the same views.
34. Added [advertised digital operating system and architecture](docs/releases/alpha-0.2/INVENTORY.md#advertised-digital-operating-system-and-architecture) to the same views.
35. Added [advertised digital download size](docs/releases/alpha-0.2/INVENTORY.md#advertised-digital-download-size) to the same views.
36. Completed the [digital release access, distribution and requirements](docs/releases/alpha-0.2/INVENTORY.md#digital-release-access-distribution-and-requirements) fields in Page Editor and both read-only views.
37. Reworked [Edition for all nine item types](docs/releases/alpha-0.2/INVENTORY.md#compact-edition-form) and updated Help, Info and the form review checklist.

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
- [x] Record the reported save memory type and source for one cartridge and reopen both after retry, restart and full restore. Preserve its chip markings, header and the other copy's unknown save memory type.
- [x] Preserve old item and copy addresses, submissions, searches, links, layouts, media and unknowns across upgrade, interruption and all backup scopes for the GBA catalog foundation.
- [x] For inventory, exercise Save, Cancel, retry, keyboard, Help and both 1200 px and 390 px layouts. Record applicable automated checks.
- [x] Save different families and regions on two expected game discs, reorder them and reopen both read-only Info views. Preserve part IDs and copy inventory through retry, restart and full restore. Check keyboard, Help and Cancel at desktop and narrow widths.
- [x] Reopen intended builds and preserve Required, Not required and Unknown independently through edits, retry, restart and full restore. Reopen earlier disc records with new facts unknown.
- [x] Reorder expected discs with different catalog IDs. Edit or clear an ID independently of Printed code, and preserve the saved values through retry, restart and full restore.
- [x] Record required accessories on one disc and “None” on another. Reorder, retry and reopen after restart and full restore. Clear an accessory requirement without affecting catalog IDs, download status or copy inventory.
- [x] Save a digital game storefront and separate public product and package IDs. Edit or clear each field independently and reopen saved values after a format change, restart and full restore.
- [x] Classify a digital game as Base game, DLC or Bundle. Clear its classification independently of the storefront and public IDs. Reopen older editions as Unknown and preserve classified editions through restart and full restore.
- [x] Record an advertised version and build, clear each independently, and preserve the published spelling through retry, restart and full restore. Reopen earlier records with both fields unknown.
- [x] Record advertised operating system and architecture, clear each independently, and reopen both after retry, restart and full restore. Preserve the existing version and build.
- [x] Reopen the advertised download size with its published wording through retry, restart and full restore. Clear the size independently and reopen earlier editions with size unknown.
- [x] Reopen the complete digital release through retry, restart and full restore, including a mixed access offer and separate network and offline conditions. Keep a published zero byte count distinct from unknown and clear each field independently.
- [x] Verify three shared fields and five extra for Digital games, custom values, collapsed edits, format switches, Cancel, retry and linked Copy Editor inventory after restart.

## Decisions and invariants

- Preserve React95 and read-only Explorer item pages. Use Page Editor and Copy Editor for edits.
- Preserve reserved item and copy numbers, retry identities, block IDs and collection addresses. Copies imply ownership. Otherwise preserve the stored ownership flag, including unset. Keep shared images while any supported owner references them.
- Keep the six built-in layout sections exactly once with saved order and theme. Render barcodes within their existing section. Retain the owner's disabled-control visibility decision.
- Browser preferences stay local. Collection-owned layouts, themes and wanted data belong in collection backups.
- See [pre-alpha decisions](docs/history/PRE_ALPHA_PLAN.md#decisions-to-carry-forward) for rationale.

## Session handoff

| Field | Checkpoint |
| --- | --- |
| Date, branch, revision | 2026-12-31 on `hoarder-alpha-0.2` based on `21abd8e`. The commit containing this handoff includes the Edition UI, tests, Help, roadmap and documentation. |
| Outcome | All nine item types have compact defaults. All 17 digital fields have shared hints. Optional groups retain drafts, and Copy Editor keeps linked inventory. |
| Checks | [Compact Edition form](docs/releases/alpha-0.2/INVENTORY.md#compact-edition-form) covers 216 frontend tests, lint, build, Chrome and restart. Backend suite and restore were not rerun. |
| Decision | Keep exact dates on General and release wording on Edition. Use [type-specific defaults](docs/specs/CATALOG_DATABASE.md#edition-form) and review [new fields](docs/development/CODING_GUIDELINES.md#keeping-catalog-forms-compact) before expanding forms. |
| Open issues | Live walkthroughs for disc catalog IDs and disc accessories remain open, along with the release-wide alternate-theme review. Closing the restore tab can lose its pending token. See [navigation and manual create retry findings](docs/development/CODE_REVIEW.md#remaining-findings). |
| Next action | Add acquired digital entitlement and expiry to Copy Editor and the read-only Copies views. |
