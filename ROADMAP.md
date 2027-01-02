# Hoarder alpha roadmap

**Next up** — [Alpha 0.2 item editions](PLAN.md) · [Detailed release guide](docs/specs/ALPHA_0_2.md) · [Database and migration](docs/specs/CATALOG_DATABASE.md)

## Release sequence

| Release | Collector outcome | Status |
| --- | --- | --- |
| [0.1](#alpha-01--backup-and-restore) | Move a collection to another installation using one backup file | [Verified](docs/releases/alpha-0.1/README.md) |
| [0.2](#alpha-02--wanted-tracking-catalog-upgrade-shopping-and-barcode-printing) | Track wanted editions, compare copies, shop and print barcodes | In progress |
| [0.3](#alpha-03--notification-center) | Review reminders and mute them for individual items | Proposed |
| [0.4](#alpha-04--saved-shelves-incoming-links-block-templates-and-page-themes) | Save shelves, follow incoming links and reuse page designs | Proposed |
| [0.5](#alpha-05--barcode-scanning-and-duplicate-hints) | Scan a code and choose between a new copy and a distinct edition | Proposed |
| [0.6](#alpha-06--language-starting-guidance-and-alpha-acceptance) | Catalog in English or Russian and verify the complete workflow | Proposed |

**Repository review · 2027-01-01 · `b87c028`** — Alpha 0.1 remains the last verified release. The [Alpha 0.2 guide](docs/specs/ALPHA_0_2.md) separates working features from remaining catalog and release checks. Later releases have some prerequisites in place.

| Release | What exists today | What is still proposed |
| --- | --- | --- |
| 0.3 | Saved check times, wanted status and release dates | Notification Center, schedules, mute controls and reminder state |
| 0.4 | Collection filters, outgoing links, editable blocks and built-in page themes | Saved shelves, incoming-link views, reusable block templates and named shared themes |
| 0.5 | Barcode entry, display and printing | Scanner lookup and duplicate decisions. [Barcode Scanner](frontend/src/config/navigation.tsx) is a placeholder. |
| 0.6 | Multilingual item titles, Help and a [versioned About window](frontend/src/pages/About/About.tsx) | English/Russian interface selection, translated workflow, expanded guidance and final acceptance |

The owner prioritized wanted tracking before scanning and a dedicated Notification Center with per-item controls. Check off each outcome after verifying it survives reopening. Follow the [release workflow](docs/development/WORKFLOW.md) and update [VERSION](VERSION) only for verified releases.

## Alpha 0.1 — Backup and restore

[Backup specification](docs/specs/BACKUP_RESTORE.md) · [Release evidence](docs/releases/alpha-0.1/README.md) · [Project review](docs/development/PROJECT_REVIEW.md)

- [x] Export a full, media-only or database-only backup as one versioned ZIP with a manifest.
- [x] Include collection layouts and themes. Explain which browser preferences stay local.
- [x] Select a backup in the app, preview its effects and confirm or cancel.
- [x] Report missing or conflicting media and replace only the selected components.
- [x] Preserve addresses, reserved numbers, links, captions, layouts and photos. Refresh the app after restore.
- [x] Coordinate writes and keep a verified [recovery checkpoint](docs/releases/alpha-0.1/README.md#restore-checkpoint-verification).
- [x] Test empty and populated collections, invalid archives, concurrent edits and low disk space.
- [x] Verify interrupted restores on macOS and [locked-file recovery on Windows](docs/releases/alpha-0.1/README.md#windows-recovery).
- [x] [Transfer a pre-alpha exhibit](docs/releases/alpha-0.1/README.md#exhibit-transfer-and-recovery) and compare records and media hashes after restart.

## Alpha 0.2 — Wanted tracking, catalog upgrade, shopping and barcode printing

[Detailed release guide](docs/specs/ALPHA_0_2.md) · [Database model](docs/specs/CATALOG_DATABASE.md#relational-model) · [Migration and recovery](docs/specs/CATALOG_DATABASE.md#migration-and-recovery)

### Wanted list and shopping

[Tracker and schema 2 verification](docs/releases/alpha-0.2/TRACKER.md)

- [x] Add and remove wanted items independently of ownership.
- [x] Save named searches in Tracker and update **Last checked** for each search.
- [x] Filter wanted items and collapse compact search lists inside the [scrollable Tracker window](docs/releases/alpha-0.2/TRACKER.md#long-wanted-lists).
- [x] [Open one search or a group from Shopping List](docs/releases/alpha-0.2/TRACKER.md#shopping-list), with a fallback for blocked popups.

### Catalog upgrade

Store shared facts once in Page Editor. Use Copy Editor for what the collector owns, observes or does to one copy. [Field rules and examples](docs/specs/CATALOG_DATABASE.md#field-ownership) apply across formats. For each new catalog field, review [form size, grouping and copy safety](docs/development/CODING_GUIDELINES.md#keeping-catalog-forms-compact) before exposing it by default.

| Subject | Target scope including proposed fields |
| --- | --- |
| Item | Shared titles, description, classification, credits, item images and layout |
| Selected edition or model | Edition, market, printing, packaging, run size, retail codes, platform support, advertised specifications and requirements |
| Expected part of the release | Part code, role, medium, expected quantity, optional status and shipped revision of each volume, disc, cartridge or accessory |
| Owned copy | Unit serial or numbered exemplar, acquisition date, source, price and currency, storage location, entitlement and expiry, physical condition, completeness and service history |
| Part in one copy | Count seen, missing or substituted parts, extras, markings, actual revision, measurements, damage, repairs and test results |

- [x] Upgrade existing collections to schema 2 and restore Alpha 0.1 backups without changing item or copy numbers.
- [x] Upgrade to [schema 3](docs/releases/alpha-0.2/SCHEMA_THREE.md) with new facts unknown. Keep existing item fields, copy histories and wanted searches intact.
- [x] Show three primary [edition details](docs/specs/CATALOG_DATABASE.md#edition-form) per item type and five more for digital games. Keep specialist details and expected parts accessible in [counted groups](docs/releases/alpha-0.2/INVENTORY.md#compact-edition-form).
- [x] Edit [shared edition fields and ordered expected parts](docs/specs/ALPHA_0_2.md#shared-fields-and-copy-inventory) in Page Editor while retaining copy inventories.
- [x] Keep [multiple editions under one item](docs/specs/CATALOG_DATABASE.md#multiple-item-editions). Choose a release in Page Editor, Copy Editor and Explorer. Keep copies and expected contents separate.
- [ ] Finish [format-specific edition and copy fields](docs/specs/ALPHA_0_2.md#format-implementation-checklist), including books, journals, film, tabletop, collectibles and hardware specifications.
- [ ] Add general acquisition, purchase and storage fields beyond the digital game acquisition date.
- [x] Record the [expected cartridge family](docs/specs/CATALOG_DATABASE.md#expected-cartridge-family) of each game cartridge or game card and reopen it beside the matching part.
- [x] Record the [advertised cartridge territory code](docs/specs/CATALOG_DATABASE.md#expected-cartridge-territory-code) independently of the cartridge family and printed code.
- [x] Record the [cartridge’s expected product code, printed revision, board, save technology, clock, sensors and link features](docs/specs/CATALOG_DATABASE.md#expected-cartridge-specifications) and compare those details with copy observations.
- [x] Record [disc family and region](docs/releases/alpha-0.2/INVENTORY.md#expected-game-disc-details) for each expected game disc. Reopen the saved details and order in Explorer and Layout preview.
- [x] Record the [intended build and download requirement](docs/releases/alpha-0.2/INVENTORY.md#expected-disc-builds-and-downloads) on each expected game disc. Preserve an explicit Not required separately from Unknown.
- [x] Record a [catalog ID](docs/releases/alpha-0.2/INVENTORY.md#expected-disc-catalog-ids) per expected game disc. Keep each ID with its disc during reorder and allow edits independently of the printed code.
- [x] Record [required accessories](docs/releases/alpha-0.2/INVENTORY.md#expected-disc-accessories) for each expected game disc. Reopen the requirement after reordering, restart and full restore.
- [x] Save the [storefront and public product and package IDs](docs/releases/alpha-0.2/INVENTORY.md#digital-game-storefront-and-ids) for a digital game edition and reopen them after restart and full restore.
- [x] [Classify a digital game edition](docs/releases/alpha-0.2/INVENTORY.md#digital-game-release-type) as a base game, DLC or bundle. Keep older editions unclassified.
- [x] Save the [advertised version and build](docs/releases/alpha-0.2/INVENTORY.md#advertised-digital-version-and-build) independently and reopen them after restart and full restore.
- [x] Save the [advertised operating system and architecture](docs/releases/alpha-0.2/INVENTORY.md#advertised-digital-operating-system-and-architecture) for a digital game edition and reopen both after restart and full restore.
- [x] Save the [advertised download size](docs/releases/alpha-0.2/INVENTORY.md#advertised-digital-download-size) for a digital game edition and reopen its published wording after restart and full restore.
- [x] Save the [digital game’s advertised access, distribution and requirements](docs/releases/alpha-0.2/INVENTORY.md#digital-release-access-distribution-and-requirements) and reopen the complete release in Explorer and Layout preview.
- [x] Save a game copy’s [acquired entitlement and expiry](docs/specs/CATALOG_DATABASE.md#digital-game-copy-access). Reopen them in Copy Editor, Explorer and Layout preview.
- [x] Save and reopen the [digital game copy’s installation and access evidence](docs/specs/CATALOG_DATABASE.md#digital-game-copy-evidence), including applied updates, dated offline checks and a local report or file digest.
- [x] Save and reopen the [observed pressing of a game disc](docs/specs/CATALOG_DATABASE.md#observed-game-disc-pressing) in Copy Editor, Explorer and Layout preview.
- [x] Record a game disc’s [readable volume ID and on-disc build](docs/releases/alpha-0.2/INVENTORY.md#readable-game-disc-contents) on its inventory row and reopen both after restart and full restore.
- [x] Record the [track layout read from a game disc](docs/specs/CATALOG_DATABASE.md#observed-game-disc-track-layout) and reopen it on that disc’s inventory row.
- [x] In **Copy Editor**, compare one copy with the expected parts. Record counts, substitutions, extras and part notes. Distinguish unchecked contents from confirmed missing parts.
- [x] Attach [photos to individual inventory rows](docs/releases/alpha-0.2/INVENTORY.md#inventory-row-photos) in **Copy Editor**. Show thumbnails in the inventory list, Explorer and Layout preview. Open them in Image Viewer and preserve their row links through backups.
- [x] Record a [save memory report](docs/releases/alpha-0.2/INVENTORY.md#gba-save-memory-reports) for one observed GBA cartridge and show the reported type and source in Copies.
- [x] Record service in Copy Editor with date, part or whole copy, pre-service condition, work performed, results and notes. Show the [saved service history](docs/releases/alpha-0.2/INVENTORY.md#simplified-service-and-completeness) in Copies and preserve entries through retries, restart and full restore.
- [x] Save [physical condition and completeness](docs/specs/CATALOG_DATABASE.md#copy-condition-and-completeness) independently. On upgrade to schema 4, carry the old Incomplete grade into completeness and preserve existing service records.
- [x] Record [dated test results](docs/releases/alpha-0.2/INVENTORY.md#dated-test-results) on copies and parts and show them in Copies.
- [x] On the **read-only Explorer item page** and in **Page Editor preview**, show shared details and expected parts in **Info** and each copy’s inventory and notes in **Copies**. Preserve saved section order and themes.
- [x] [Reopen all 90 named game platform and format pairs](docs/releases/alpha-0.2/INVENTORY.md#game-platform-and-format-choices) plus custom and unset values. Preserve copy readings when either choice changes.
- [x] Record console and accessory compatibility on the model and [private serials](docs/releases/alpha-0.2/INVENTORY.md#private-hardware-serials) and repairs on each unit.
- [x] Record [installed firmware](docs/releases/alpha-0.2/INVENTORY.md#installed-firmware) on each unit separately from shared model specifications.
- [x] Resolve conflicting installed versions through [firmware review](docs/releases/alpha-0.2/INVENTORY.md#firmware-review) and retain all sources.
- [ ] Keep conflicting observations and their sources available for review across other catalog fields.

### Barcode display and printing

- [x] [Show barcodes below Languages by default](docs/releases/alpha-0.2/BARCODES.md#barcode-display) and respect saved layouts.
- [x] [Print selected codes with readable values and text-only fallbacks](docs/releases/alpha-0.2/BARCODES.md#barcode-printing).

### Release checks

- [x] Reopen two wanted items, two copies of a [GBA cartridge](docs/specs/ALPHA_0_2.md#worked-example--game-boy-advance) and a compatible handheld after restart.
- [x] [Edit the shared edition once](docs/releases/alpha-0.2/INVENTORY.md) in Page Editor and add an extra insert and battery service note to the boxed copy in Copy Editor. After restart and restore, reopen the original Explorer item link and compare it with the preview. Both copies share the updated edition and only the boxed copy shows the insert and service.
- [x] Verify all three backup scopes, older archives and interrupted upgrades against the [storage cases in the test matrix](docs/releases/alpha-0.2/INVENTORY.md#catalog-upgrade-and-backup-verification).
- [x] Complete live [disc catalog ID and accessory checks](docs/releases/alpha-0.2/INVENTORY.md#window-redesign) after keyboard reorder and restart.
- [ ] Finish the release-wide editor, Explorer, keyboard, Help, desktop, narrow-screen and alternate-theme review. [Print PDFs were verified](docs/releases/alpha-0.2/BARCODES.md#barcode-printing). Physical printer and scanner checks remain open.

## Alpha 0.3 — Notification Center

### Proposed reminders

- [ ] Make in-app reminders opt-in for new and upgraded collections. Set categories, intervals and lead times in Settings.
- [ ] Start full backup reminders when enabled. Reset the interval only after confirming the file was saved.
- [ ] Open never-checked or overdue searches in Tracker. Restart the interval on **Mark checked**.
- [ ] Show upcoming wanted releases and recalculate when dates or wanted status change.
- [ ] Schedule one-time or recurring reminders for an item or copy.

### Proposed controls and behavior

- [ ] Check reminders at startup and while running. Exclude muted and snoozed reminders from the unread count.
- [ ] Open the relevant screen without losing drafts. Keep Explorer item pages read-only.
- [ ] Mute one category or all reminders for an item and its copies from Settings or a notification.
- [ ] List exceptions in Settings. Preserve them across category changes and leave wanted searches intact.
- [ ] Apply disabled categories globally. Give collection-wide backup reminders their own switch.
- [ ] Support **Mark read**, **Snooze** and completion. Resolve obsolete reminders and skip missed occurrences on unmute.
- [ ] Preserve settings, reminders, exceptions, read state and snoozes across restart and restore. Media-only restore leaves them unchanged.
- [ ] Mute searches for one of two wanted items. Toggle the category and restart. Expect one search and both releases.
- [ ] Restore a full backup with one item muted entirely. Unmute it and verify both items appear once.
- [ ] Test snoozes, recurring reminders, deleted targets, cancelled backups, keyboard access, Help and narrow layouts.

## Alpha 0.4 — Saved shelves, incoming links, block templates and page themes

### Saved shelves and incoming links

- [ ] Save, rename, edit and delete category, ownership and sort presets without changing items.
- [ ] Decide whether to include search and date filters, and whether item layouts count as incoming links.
- [ ] Show each referring article or exhibit once under **Referenced by**. Update links after changes or deletion.
- [ ] Preserve older layouts and show useful empty states for shelves and incoming links.
- [ ] Add a matching item, reopen its shelf and follow a link back. Verify both after full restore.

### Block templates

- [ ] Create, edit and remove named templates using the existing block editor, galleries and keyboard controls.
- [ ] Preview, save or cancel insertion. Give each inserted block a new ID and independent content.
- [ ] Keep shared images while any template or inserted block uses them.
- [ ] Insert “Condition report” twice, edit one copy and delete the template. Reopen both after upgrade and restore.

### Named page themes

- [ ] Preview and apply one named theme to multiple items or exhibits using existing tokens. Exclude arbitrary CSS and scripts.
- [ ] Update assigned pages when the theme changes. Support cancellation and a readable built-in fallback.
- [ ] Decide whether deleting a theme requires a replacement or keeps a snapshot.
- [ ] Reopen two themed pages and compare their appearance after restore.

## Alpha 0.5 — Barcode scanning and duplicate hints

- [ ] Accept typed, pasted and keyboard-scanner input.
- [ ] Document shared lookup and duplicate rules. Preserve leading zeros, original values and identifier types.
- [ ] Handle zero, one or multiple matches without blocking distinct editions.
- [ ] Offer **Open item**, **Add copy** and **Continue as distinct edition**. Preserve drafts and retry identities.
- [ ] Scan again after restart and verify copies and separate editions remain distinguishable.

## Alpha 0.6 — Language, starting guidance and alpha acceptance

### Language and starting guidance

- [ ] Save English or Russian independently of item titles and display language.
- [ ] Translate navigation, validation, Help and one complete create, edit and reopen workflow.
- [ ] Provide a fallback for untranslated content and document translation coverage in PLAN.
- [ ] Update About with features, entry points, version and limitations.
- [ ] Reopen Settings and the same item in each language without changing catalog data.

### Alpha acceptance

- [ ] Build a fresh collection with games, books, copies, articles, franchises and exhibits.
- [ ] Exercise shopping, barcodes, shelves, incoming links, templates and themes.
- [ ] Verify notification settings, exceptions, snoozes and targets after upgrade and restore.
- [ ] Upgrade a populated pre-alpha collection. Compare fields, IDs, retired numbers, media hashes and layouts.
- [ ] Export all three backup scopes. Test full transfer, partial restores and recovery on disposable collections.
- [ ] Restart the backend and browser. Follow the original collection addresses and check photos.
- [ ] Verify keyboard access, drafts, Help, translations, 1200 px and 390 px layouts, and printed barcodes.
- [ ] Record backend and frontend tests, lint, build, API type checks, warnings and walkthrough results.
- [ ] Update About, Help, VERSION, roadmap and handoff once every required check passes.

## Backlog traceability and deferred work

| [Pre-alpha backlog](docs/history/PRE_ALPHA_ROADMAP.md#later-backlog) | Destination |
| --- | --- |
| Portable backup | 0.1 |
| Wanted list, named searches, last checked, Shopping List and barcode printing | 0.2 |
| Saved shelves, incoming links, block templates and named themes | 0.4 |
| Duplicate hints and barcode scanning | 0.5 |
| English and Russian, one translated workflow and expanded About | 0.6 |
| Distinct Explorer home and error styling | Complete. Retain regression coverage. |
| Right-side banner prototype | After alpha. Check narrow layouts before adoption. |

Keep disabled Explorer and Collection Manager controls visible. Defer cloud sync, multi-user access, marketplace automation, camera scanning, bulk import, scheduled or encrypted backups, background notifications, maintenance reports and collection milestones.

[Pre-alpha roadmap](docs/history/PRE_ALPHA_ROADMAP.md) · [Pre-alpha release evidence](docs/releases/0.10/README.md)
