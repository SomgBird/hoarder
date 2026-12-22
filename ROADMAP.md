# Hoarder alpha roadmap

Alpha makes the completed collection-and-pages workflow useful for everyday collecting: protect the collection, identify editions, find and reuse content, and keep track of wanted items. A collector must be able to move the collection to another installation using one backup file and reopen its original links, records and photos.

Revised 2026-12-21 on `hoarder-alpha-0.1` at `78ca2bf`. Pre-alpha shipped as `0.10.0-pre-alpha`. See the [archived roadmap](docs/history/PRE_ALPHA_ROADMAP.md) and [release evidence](docs/releases/0.10/README.md). Alpha 0.1 is in progress. [PLAN.md](PLAN.md) holds the active task and the [agent workflow](docs/development/WORKFLOW.md) explains execution.

**Owner requirements** include carrying forward the backlog, grouping it into five or six releases and bringing important functions forward. Render barcodes below Languages on item pages. Offer full, media-only and database-only backups as a single file per export and let the collector choose a file to restore. Prioritize wanted tracking and move barcode scanning to a later release.

## Release sequence

The proposed order puts wanted tracking immediately after backup so collectors can save searches and pick up where they left off. Barcode display and printing can use stored values in 0.2. Scanning and duplicate hints share the same matching rules, so both move to 0.5.

| Release | Collector outcome | Builds on | Status |
| --- | --- | --- | --- |
| Alpha 0.1 | Download a full, media-only or DB-only backup and restore a selected file | Existing storage and shared media | In progress · active in [PLAN](PLAN.md) |
| Alpha 0.2 | Track wanted items, save searches, use a shopping list and print item barcodes | Stable item identities, backups and stored codes | Proposed |
| Alpha 0.3 | Reopen saved shelves and find pages referencing an item | Existing filters and authored links | Proposed |
| Alpha 0.4 | Insert independent copies of a block template and apply shared page themes | Existing blocks, layouts and themes | Proposed |
| Alpha 0.5 | Scan a code, check for duplicates and add a copy or a distinct edition | Stored codes and existing copies | Proposed |
| Alpha 0.6 | Get started in English or Russian and reopen the complete workflow after upgrade and restore | Stable workflows and Help from 0.1–0.5 | Proposed |

Expand one release at a time. Within each release, verify each collector action and its reopen checks. Keep VERSION at the last verified release until closing the next one. The proposed first alpha version is `0.1.0-alpha`. Detailed behavior below is proposed unless listed as an owner requirement.

## Alpha 0.1 — Backup and restore

Download one file for the selected scope, select it later in the app, review its contents and restore it. Full restore into an empty installation reopens the same illustrated collection at the same addresses.

Existing support: SQLite, managed media, stable item/copy/block identities, shared-image cleanup and upgrade tests. The working tree adds configurable storage, coordinated snapshots and staged restore. See [verification notes](docs/releases/alpha-0.1/README.md) for remaining release checks. See the [project review](docs/development/PROJECT_REVIEW.md) and [backup specification](docs/specs/BACKUP_RESTORE.md).

- [x] Add a discoverable **Backup and restore** screen with **Full collection**, **Media only**, **Database only**, download feedback, restore file selection and Help.
- [x] Export one versioned ZIP with a manifest. Full includes all persistent catalog/page data and managed media; media-only includes media; DB-only contains a consistent SQLite snapshot. No sidecar is required.
- [x] Preview archive scope, creation time, compatibility, file counts and replacement effects before confirmation. Cancel changes nothing.
- [x] Restore the components present: full replaces DB and media; DB-only replaces DB and retains media; media-only replaces media and retains DB. Report missing/mismatched media before partial restore. Help explains these replacement rules.
- [x] Validate before mutation, coordinate writes, stage replacements and support recovery after failures/interruption. Retain a recoverable checkpoint before destructive application. [All three scopes verified on macOS](docs/releases/alpha-0.1/README.md#restore-checkpoint-verification).
- [x] Preserve IDs, reserved numbers, links, captions, layouts, themes and media bytes. Refresh stale app data after success.
- [x] Cover all scopes on fresh/populated fixtures, cancellation, corrupt/unsupported files, partial mismatches, concurrent writes, interrupted restore and insufficient disk space on macOS.
- [ ] Verify interrupted restores and locked database recovery and retry [on Windows](docs/releases/alpha-0.1/README.md#still-open-for-release).
- [x] **Release demo** — Export all three modes from a pre-alpha exhibit, restore full to an empty installation and exercise DB-only and media-only against a changed disposable collection. Restart and compare records, links and media hashes. See the [upgraded exhibit results](docs/releases/alpha-0.1/README.md#exhibit-transfer-and-recovery).

Full-backup boundary includes server collection (DB + managed media). Browser wallpaper, desktop appearance and table columns live in local storage and are excluded; state this explicitly in the UI. Per-item layouts/themes are in the DB and included. Scheduled/cloud backups, encryption, incremental backups and collection merging are outside this release.

## Alpha 0.2 — Wanted tracking, shopping and barcode printing

### Wanted list and shopping

Keep wanted items and saved marketplace searches available between shopping sessions.

- [ ] Add/remove existing catalog items from a persistent wanted list independently of ownership.
- [ ] Save multiple named search links, including Avito/eBay URLs. Open one or the full set from an explicit user action; provide a fallback for blocked popup windows.
- [ ] Save **Mark checked** time and display **Last checked**. Define timezone display and unset ordering in the active card.
- [ ] Implement Tracker/Shopping List routes, empty states, item links, narrow layouts and finishing a search.
- [ ] **Reopen check:** add two wanted items/search sets, mark one checked, restart, open a search and remove one entry. Include all new data in backups. Scraping, automatic purchases and price tracking are outside scope.

### Barcode display and printing

Reopen the item to see barcode graphics and readable values below Languages. Print supported symbols without the surrounding app windows.

The `barcodes` section already follows `languages` in the default layout but renders text only. Extend it and the shared editor preview; do not add a seventh required section or reset saved layouts.

- [ ] Render supported stored codes locally with value/type text, leading zeroes, explicit type mapping, validation, readable contrast and spacing.
- [ ] Keep Barcodes directly below Languages in the default sidebar. Show Barcodes even if Languages is empty. Honor customized placement; this is the proposed interpretation of the placement request.
- [ ] Proposed initial symbols: valid EAN-13, EAN-8, UPC-A and ISBN-13 mapped to EAN-13. Verify the renderer's documentation before implementation. ISBN-10, ISSN, UPC-E, Other, unknown or invalid values retain text with an explanation when unsupported. Do not silently invent an encoding or rewrite data.
- [ ] Provide print output with readable text, spacing and no clipping. Check 1200 px/390 px, keyboard, built-in themes and print preview. Validate representative output with an independent decoder where available; record physical printing/scanning limits if unverified.
- [ ] **Reopen check:** save multiple codes, reopen, compare preview/Explorer, print, edit one and reopen. Old items and customized layouts retain data/order.

## Alpha 0.3 — Saved shelves and incoming links

Reopen a named collection view and discover articles/exhibits referencing an item.

- [ ] Persist named category/ownership/sort combinations; proposed extension includes existing search/date filters. Rename/edit/delete a shelf without changing items; results reflect current data.
- [ ] Add **Referenced by** links from articles and custom exhibits, deduplicating repeated links from one page. Decide inclusion of item-layout links in the active card after inspecting shared storage.
- [ ] Keep incoming links live through rename/retarget/deletion; preserve legacy layouts and useful empty states.
- [ ] **Reopen check:** save a shelf, add a matching item, reopen; follow an incoming link and return. Full backup/restore retains shelves and links.

## Alpha 0.4 — Reusable block templates and page themes

Reuse a page design across the collection. Each inserted block has its own content, while pages assigned to the same named theme share appearance changes.

### Block templates

Insert a saved “Condition report” on two items or pages and edit each report independently.

- [ ] Create/name/edit/remove templates from supported authored blocks. Define image ownership and allocate new block IDs on insertion.
- [ ] Proposed semantics: copy structure and initial content; later template/instance edits do not rewrite other pages.
- [ ] Reuse block editing, galleries, preview, Save/Cancel and keyboard ordering. Keep images while templates or inserted content reference them.
- [ ] **Reopen check:** edit one report, reopen both, delete the template and verify saved reports/images. Cover templates in backups and upgrades.

### Named page themes

Create a named theme, apply it to several pages and reopen their saved appearance.

- [ ] Expose bounded appearance controls using existing tokens, without arbitrary executable content/CSS.
- [ ] Proposed scope: items and custom exhibits first. Define preview/assignment/cancellation and fallback to built-in themes before changing schemas.
- [ ] Proposed semantics: named-theme edits update assigned pages. Choose a deletion policy in the active card before implementation: require a replacement or preserve a snapshot.
- [ ] **Reopen check:** apply/edit one theme on two pages, reload both, verify fallback/readability and backup/restore.

## Alpha 0.5 — Barcode scanning and duplicate hints

Scan or enter a code, find an existing edition and add a copy, or deliberately create another edition.

- [ ] Implement Barcode Scanner using text/paste and keyboard scanner input first; camera capture is deferred.
- [ ] Share a documented normalization policy across lookup and duplicate hints; preserve stored strings/leading zeroes and do not conflate identifier types without explicit conversion rules.
- [ ] Handle zero/one/multiple matches. A duplicate is a hint, not a uniqueness constraint.
- [ ] Offer Open item / Add copy / Continue as distinct edition while cataloging; preserve drafts and retry identities.
- [ ] **Reopen check:** look up an item, add a copy, restart and find both; a deliberately distinct edition remains separate.

## Alpha 0.6 — Language, starting guidance and alpha acceptance

Choose English or Russian and complete a cataloging flow with matching labels, validation and Help after reopening. After upgrade and restore, the same collection, links and photos remain usable.

### Language and starting guidance

- [ ] Persist application language separately from item title/display language; provide untranslated-content fallback without modifying collection data.
- [ ] Translate one full create/edit/reopen item flow and Help, shared navigation and relevant validation. Define its exact coverage in PLAN; do not claim whole-app translation.
- [ ] Expand About with shipped features, entry points, version and alpha limitations.
- [ ] **Reopen check:** complete the flow in each language, reload Settings and reopen the same item with original metadata/titles.

### Alpha acceptance

Complete these checks before closing 0.6. They cover all six releases.

- [ ] Build the pre-alpha game/book/copies/article/franchise/exhibit workflow on a fresh fixture, then exercise barcodes, shelves, incoming links, templates, themes and shopping.
- [ ] Upgrade a populated pre-alpha fixture; compare fields, IDs, retired-number reservations, media hashes and legacy layouts.
- [ ] Export all three modes. Restore full to a second empty data directory; verify partial scopes on separate fixtures, including failure/recovery paths.
- [ ] Restart backend/browser and follow original item/article/franchise/exhibit addresses. Alpha records survive backup/restore.
- [ ] Check keyboard, unsaved drafts, Help, translation scope, 1200 px/390 px and barcode print output.
- [ ] Run backend/frontend tests, lint, build and API-type check; record commands, revision, warnings and walkthrough evidence.
- [ ] Update About/Help, VERSION, roadmap and handoff together. Do not mark an unchecked required outcome complete to meet a date.

## Backlog traceability and deferred work

Every unchecked entry from the [pre-alpha later backlog](docs/history/PRE_ALPHA_ROADMAP.md#later-backlog) has a destination:

| Original entry | Alpha destination / disposition |
| --- | --- |
| Reusable block templates | 0.4 |
| Named reusable page themes | 0.4 |
| Wanted list; named marketplace searches; Last checked; Shopping List | 0.2; all four retained |
| Referenced by; saved shelves | 0.3 |
| Duplicate hint; Barcode Scanner | 0.5 |
| Barcode generation/printing | 0.2; expanded with below-Languages placement |
| Portable backup | 0.1; expanded to three modes and selected-file restore |
| Persistent English/Russian choice and one translated flow | 0.6 |
| Expanded About | 0.6 |
| Distinct Explorer home/error styling | Already complete; retain in regression checks |
| Right-side banner prototype | Deferred after alpha: optional layout experiment; check narrow content readability when resumed |

Previously disabled Explorer/Collection Manager controls remain visible until deliberately scoped. Cloud sync, multi-user access, marketplace automation, camera scanning, bulk import and scheduled/encrypted backups need separate outcomes after alpha.
