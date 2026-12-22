# Hoarder alpha roadmap

Alpha makes the completed collection-and-pages workflow useful for everyday collecting: protect the collection, identify editions, find and reuse content, and keep track of wanted items. A collector must be able to move the collection to another installation using one backup file and reopen its original links, records and photos.

Revised 2026-12-22 on `hoarder-alpha-0.1` at `2fd0096`. Pre-alpha shipped as `0.10.0-pre-alpha`. See the [archived roadmap](docs/history/PRE_ALPHA_ROADMAP.md) and [release evidence](docs/releases/0.10/README.md). Alpha 0.1 is in progress. [PLAN.md](PLAN.md) holds the active task and the [agent workflow](docs/development/WORKFLOW.md) explains execution.

**Owner requirements** include carrying forward the backlog, grouping it into five or six releases and bringing important functions forward. Render barcodes below Languages on item pages. Offer full, media-only and database-only backups as a single file per export and let the collector choose a file to restore. Prioritize wanted tracking and move barcode scanning to a later release.

## Release sequence

Wanted tracking follows backup so collectors can save searches and pick up where they left off. The proposed [Notification Center](#alpha-03--notification-center) release then uses those searches and their check times. Grouping shelves and incoming links with page tools in 0.4 keeps six releases. Scanning and duplicate hints share matching rules in 0.5.

| Release | Collector outcome | Builds on | Status |
| --- | --- | --- | --- |
| Alpha 0.1 | Download a full, media-only or DB-only backup and restore a selected file | Existing storage and shared media | In progress · active in [PLAN](PLAN.md) |
| Alpha 0.2 | Track wanted items, save searches, use a shopping list and print item barcodes | Stable item identities, backups and stored codes | Proposed |
| Alpha 0.3 | Review due reminders in Notification Center and choose which items and categories can notify you | Backups, wanted searches, release dates and stable item/copy numbers | Proposed |
| Alpha 0.4 | Reopen saved shelves, follow incoming links, reuse blocks and apply shared page themes | Filters, authored links, blocks, layouts and themes | Proposed |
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

## Alpha 0.3 — Notification Center

**Owner requirements** — Give Notification Center a dedicated release. Let collectors turn off unwanted notifications for individual items while keeping them active for others.

**Existing support** — Hoarder stores item release dates and stable item and copy numbers. [Backup and restore](frontend/src/pages/Backup/Backup.tsx) reports download requests. Alpha 0.2 will supply wanted searches and **Last checked**. The first missing piece is a way to save reminder settings and item exceptions with the collection.

### Proposed reminders

| Category | When it appears | Action |
| --- | --- | --- |
| Full backup | The chosen interval passes since enabling reminders or last confirming a full backup | Open **Backup and restore**. Only confirmation that the file was saved resets the interval. |
| Wanted searches | A saved search has never been checked or its interval has elapsed since **Last checked** | Open the due searches in **Tracker**. **Mark checked** starts the next interval. |
| Upcoming releases | A wanted item with a known release date reaches the chosen lead time or release day | Open the item. Recalculate when its date or wanted status changes. |
| Personal reminders | A one-time or recurring reminder set on an item or copy comes due | Open the target, snooze or complete the occurrence. |

### Proposed controls and behavior

- [ ] In **Settings → Notifications**, let collectors turn each category on or off, choose intervals and set release lead time. Keep automatic reminders opt-in on fresh and upgraded collections.
- [ ] From a notification or Settings, choose **Mute this category for this item** or **Mute all for this item**. Include the item's copies. Show exceptions in Settings so collectors can find and undo a mute even when the list is empty. Keep Explorer item pages read-only.
- [ ] A disabled category suppresses it everywhere. Re-enabling it preserves item exceptions. Muting an item leaves its searches, wanted status and reminders intact. Collection-wide backup reminders have their own switch.
- [ ] Show a React95 Notification Center with an unread count. Check on opening Hoarder and while it is running. Exclude muted and snoozed entries before grouping and counting. Open the relevant screen without discarding unsaved edits.
- [ ] **Mark read** clears the unread indicator. **Snooze** hides an occurrence until the chosen time. Resolve finished or obsolete entries automatically. On unmute, show only what is still due, without replaying missed occurrences.
- [ ] Save settings, item exceptions, personal reminders, read state and snoozes in the collection database. Preserve them through restart and full or database-only restore. Media-only restore leaves them unchanged.
- [ ] **Reopen check** — Enable search and release reminders for two wanted items with due searches and upcoming releases. Mute only searches for the first. Toggle search reminders off and on, restart and verify one due search and both releases.
- [ ] **Restore check** — Mute the first item entirely, export a full backup and restore it to an empty installation. Verify only the second item contributes to counts. Clear all exceptions for the first item in Settings and confirm both items appear without duplicates.
- [ ] Verify a snoozed copy reminder across restart, completion of a recurring reminder, deletion of its target and a cancelled backup download. Check keyboard access, Help and desktop/narrow layouts.

This release covers in-app reminders. Background delivery, marketplace monitoring, maintenance reports and collection milestones are deferred.

## Alpha 0.4 — Saved shelves, incoming links, block templates and page themes

### Saved shelves and incoming links

Reopen a named collection view and discover articles/exhibits referencing an item.

- [ ] Persist named category/ownership/sort combinations; proposed extension includes existing search/date filters. Rename/edit/delete a shelf without changing items; results reflect current data.
- [ ] Add **Referenced by** links from articles and custom exhibits, deduplicating repeated links from one page. Decide inclusion of item-layout links in the active card after inspecting shared storage.
- [ ] Keep incoming links live through rename/retarget/deletion; preserve legacy layouts and useful empty states.
- [ ] **Reopen check:** save a shelf, add a matching item, reopen; follow an incoming link and return. Full backup/restore retains shelves and links.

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
- [ ] Reopen Notification Center after upgrade and full restore. Verify category settings, item exceptions, snoozes and links to the correct items and copies.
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
| Referenced by; saved shelves | 0.4 |
| Duplicate hint; Barcode Scanner | 0.5 |
| Barcode generation/printing | 0.2; expanded with below-Languages placement |
| Portable backup | 0.1; expanded to three modes and selected-file restore |
| Persistent English/Russian choice and one translated flow | 0.6 |
| Expanded About | 0.6 |
| Distinct Explorer home/error styling | Already complete; retain in regression checks |
| Right-side banner prototype | Deferred after alpha: optional layout experiment; check narrow content readability when resumed |

Previously disabled Explorer/Collection Manager controls remain visible until deliberately scoped. Cloud sync, multi-user access, marketplace automation, camera scanning, bulk import and scheduled/encrypted backups need separate outcomes after alpha.
