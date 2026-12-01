# Hoarder alpha roadmap

Alpha makes the completed collection-and-pages workflow useful for everyday collecting: protect the collection, identify editions, find and reuse content, and keep track of wanted items. A collector must be able to move the collection to another installation using one backup file and reopen its original links, records and photos.

Planning baseline: 2026-12-01, `hoarder-alpha-0.1` at `9b69c09`. Pre-alpha shipped as `0.10.0-pre-alpha`; see the [archived roadmap](docs/history/PRE_ALPHA_ROADMAP.md) and [release evidence](docs/releases/0.10/README.md). This planning update implements no alpha functionality. [PLAN.md](PLAN.md) holds the active task; the [agent workflow](docs/development/WORKFLOW.md) explains execution.

**Owner requirements:** carry forward the backlog; render barcodes below Languages on item pages; offer full, media-only and database-only backups as a single archive/file, and restore a file chosen by the user. **Proposed:** release order, UX and detailed behavior below. These are actionable planning defaults, not claims of owner approval or completed work. Record changes and reasons during implementation; ask only about consequential ambiguity that cannot be resolved from the requirements.

## Release sequence

| Release | Collector outcome | Dependency | Status |
| --- | --- | --- | --- |
| Alpha 0.1 | Download a full, media-only or DB-only backup and restore a selected file through the app | Existing storage/media lifecycle | Planned; active card in PLAN |
| Alpha 0.2 | Read and print barcode symbols beneath Languages | Existing barcode values/layouts | Proposed |
| Alpha 0.3 | Look up scanned codes and avoid accidental duplicate editions | Barcode normalization policy; existing copies | Proposed |
| Alpha 0.4 | Reopen saved shelves and find pages referencing an item | Existing filtering/authored links | Proposed |
| Alpha 0.5 | Insert a reusable block template with independent content | Existing blocks/layouts | Proposed |
| Alpha 0.6 | Apply a named reusable page theme | Existing per-item themes | Proposed |
| Alpha 0.7 | Maintain wanted items, marketplace links and a shopping list | Item identities; backups cover new data | Proposed |
| Alpha 0.8 | Complete a cataloging flow in English or Russian and find starting guidance | Stable workflows/Help | Proposed |
| Alpha 0.9 | Complete the connected alpha workflow after upgrade and restore | 0.1–0.8 | Proposed exit gate |

These are scope labels, not dates. Keep VERSION at the last verified release until closing the next one; proposed first alpha version: `0.1.0-alpha`. Expand one active release at a time. Completion requires its collector outcome and reopen checks.

## Alpha 0.1 — Backup and restore

**Outcome:** download one file for the selected scope, select it later in the app, review its contents and restore it. Full restore into an empty installation reopens the same illustrated collection at the same addresses.

Existing support: SQLite, managed media, stable item/copy/block identities, shared-image cleanup and upgrade tests. First gap: isolated configurable storage and coordinated database/media access during export and restore. See the [project review](docs/development/PROJECT_REVIEW.md) and [backup specification](docs/specs/BACKUP_RESTORE.md).

- [ ] Add a discoverable **Backup and restore** screen with **Full collection**, **Media only**, **Database only**, download feedback, restore file selection and Help.
- [ ] Export one versioned ZIP with a manifest. Full includes all persistent catalog/page data and managed media; media-only includes media; DB-only contains a consistent SQLite snapshot. No sidecar is required.
- [ ] Preview archive scope, creation time, compatibility, file counts and replacement effects before confirmation. Cancel changes nothing.
- [ ] Restore the components present: full replaces DB and media; DB-only replaces DB and retains media; media-only replaces media and retains DB. Report missing/mismatched media before partial restore. These replacement rules are proposed and must appear in Help.
- [ ] Validate before mutation, coordinate writes, stage replacements and support recovery after failures/interruption. Retain a recoverable checkpoint before destructive application.
- [ ] Preserve IDs, reserved numbers, links, captions, layouts, themes and media bytes. Refresh stale app data after success.
- [ ] Cover all scopes on fresh/populated fixtures, cancellation, corrupt/unsupported files, partial mismatches, concurrent writes, interrupted restore and insufficient disk space.
- [ ] **Release demo:** export three modes from a pre-alpha exhibit fixture; restore full to an empty installation; separately exercise DB-only and media-only against a changed disposable collection. Restart and compare records, links and media hashes. Include an upgraded pre-alpha fixture.

Proposed full-backup boundary: server collection (DB + managed media). Browser wallpaper, desktop appearance and table columns live in local storage and are excluded; state this explicitly in the UI. Per-item layouts/themes are in the DB and included. Scheduled/cloud backups, encryption, incremental backups and collection merging are outside this release.

## Alpha 0.2 — Barcode rendering and printing

**Outcome:** open an item and see barcode graphics and readable values below Languages; print supported symbols without the surrounding app windows.

The `barcodes` section already follows `languages` in the default layout but renders text only. Extend it and the shared editor preview; do not add a seventh required section or reset saved layouts.

- [ ] Render supported stored codes locally with value/type text, leading zeroes, explicit type mapping, validation, readable contrast and spacing.
- [ ] Keep Barcodes directly below Languages in the default sidebar. Show Barcodes even if Languages is empty. Honor customized placement; this is the proposed interpretation of the placement request.
- [ ] Proposed initial symbols: valid EAN-13, EAN-8, UPC-A and ISBN-13 mapped to EAN-13. Verify the renderer's documentation before implementation. ISBN-10, ISSN, UPC-E, Other, unknown or invalid values retain text with an explanation when unsupported. Do not silently invent an encoding or rewrite data.
- [ ] Provide print output with readable text, spacing and no clipping. Check 1200 px/390 px, keyboard, built-in themes and print preview. Validate representative output with an independent decoder where available; record physical printing/scanning limits if unverified.
- [ ] **Reopen check:** save multiple codes, reopen, compare preview/Explorer, print, edit one and reopen. Old items and customized layouts retain data/order.

## Alpha 0.3 — Barcode lookup and duplicate hints

**Outcome:** scan or enter a code, find an existing edition and add a copy, or deliberately create another edition.

- [ ] Implement Barcode Scanner using text/paste and keyboard scanner input first; camera capture is deferred.
- [ ] Share a documented normalization policy across lookup and duplicate hints; preserve stored strings/leading zeroes and do not conflate identifier types without explicit conversion rules.
- [ ] Handle zero/one/multiple matches. A duplicate is a hint, not a uniqueness constraint.
- [ ] Offer Open item / Add copy / Continue as distinct edition while cataloging; preserve drafts and retry identities.
- [ ] **Reopen check:** look up an item, add a copy, restart and find both; a deliberately distinct edition remains separate.

## Alpha 0.4 — Saved shelves and incoming links

**Outcome:** reopen a named collection view and discover articles/exhibits referencing an item.

- [ ] Persist named category/ownership/sort combinations; proposed extension includes existing search/date filters. Rename/edit/delete a shelf without changing items; results reflect current data.
- [ ] Add **Referenced by** links from articles and custom exhibits, deduplicating repeated links from one page. Decide inclusion of item-layout links in the active card after inspecting shared storage.
- [ ] Keep incoming links live through rename/retarget/deletion; preserve legacy layouts and useful empty states.
- [ ] **Reopen check:** save a shelf, add a matching item, reopen; follow an incoming link and return. Full backup/restore retains shelves and links.

## Alpha 0.5 — Reusable block templates

**Outcome:** insert a saved “Condition report” on two items/pages and give each its own content.

- [ ] Create/name/edit/remove templates from supported authored blocks. Define image ownership and allocate new block IDs on insertion.
- [ ] Proposed semantics: copy structure and initial content; later template/instance edits do not rewrite other pages.
- [ ] Reuse block editing, galleries, preview, Save/Cancel and keyboard ordering. Keep images while templates or inserted content reference them.
- [ ] **Reopen check:** edit one report, reopen both, delete the template and verify saved reports/images. Cover templates in backups and upgrades.

## Alpha 0.6 — Reusable page themes

**Outcome:** create a named theme, apply it to several pages and reopen their saved appearance.

- [ ] Expose bounded appearance controls using existing tokens, without arbitrary executable content/CSS.
- [ ] Proposed scope: items and custom exhibits first. Define preview/assignment/cancellation and fallback to built-in themes before changing schemas.
- [ ] Proposed semantics: named-theme edits update assigned pages. Choose a deletion policy in the active card before implementation: require a replacement or preserve a snapshot.
- [ ] **Reopen check:** apply/edit one theme on two pages, reload both, verify fallback/readability and backup/restore.

## Alpha 0.7 — Wanted list and shopping

**Outcome:** keep wanted items and saved marketplace searches available between shopping sessions.

- [ ] Add/remove existing catalog items from a persistent wanted list independently of ownership.
- [ ] Save multiple named search links, including Avito/eBay URLs. Open one or the full set from an explicit user action; provide a fallback for blocked popup windows.
- [ ] Save **Mark checked** time and display **Last checked**. Define timezone display and unset ordering in the active card.
- [ ] Implement Tracker/Shopping List routes, empty states, item links, narrow layouts and finishing a search.
- [ ] **Reopen check:** add two wanted items/search sets, mark one checked, restart, open a search and remove one entry. Include all new data in backups. Scraping, automatic purchases and price tracking are outside scope.

## Alpha 0.8 — Language and starting guidance

**Outcome:** choose English or Russian and complete a cataloging flow with matching labels, validation and Help after reopening.

- [ ] Persist application language separately from item title/display language; provide untranslated-content fallback without modifying collection data.
- [ ] Translate one full create/edit/reopen item flow and Help, shared navigation and relevant validation. Define its exact coverage in PLAN; do not claim whole-app translation.
- [ ] Expand About with shipped features, entry points, version and alpha limitations.
- [ ] **Reopen check:** complete the flow in each language, reload Settings and reopen the same item with original metadata/titles.

## Alpha 0.9 — Alpha acceptance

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
| Reusable block templates | 0.5 |
| Named reusable page themes | 0.6 |
| Wanted list; named marketplace searches; Last checked; Shopping List | 0.7; all four retained |
| Referenced by; saved shelves | 0.4 |
| Duplicate hint; Barcode Scanner | 0.3 |
| Barcode generation/printing | 0.2; expanded with below-Languages placement |
| Portable backup | 0.1; expanded to three modes and selected-file restore |
| Persistent English/Russian choice and one translated flow | 0.8 |
| Expanded About | 0.8 |
| Distinct Explorer home/error styling | Already complete; retain in regression checks |
| Right-side banner prototype | Deferred after alpha: optional layout experiment; check narrow content readability when resumed |

Previously disabled Explorer/Collection Manager controls remain visible until deliberately scoped. Cloud sync, multi-user access, marketplace automation, camera scanning, bulk import and scheduled/encrypted backups need separate outcomes after alpha.
