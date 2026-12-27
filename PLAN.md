# Current plan and handoff

Alpha 0.1 is the last verified release. [VERSION](VERSION) already reads `0.2.0-alpha` on this branch. See the [release evidence](docs/releases/alpha-0.1/README.md), [backup specification](docs/specs/BACKUP_RESTORE.md) and [pre-alpha history](docs/history/PRE_ALPHA_PLAN.md). Follow the [agent workflow](docs/development/WORKFLOW.md) and [alpha roadmap](ROADMAP.md).

## Active task — Alpha 0.2 wanted tracking

- **Status:** Planned.
- **Owner requirements** — Prioritize wanted tracking ahead of scanning. Keep a persistent wanted list and named marketplace searches with a check time. [Alpha 0.2](ROADMAP.md#alpha-02--wanted-tracking-catalog-upgrade-shopping-and-barcode-printing) also covers the database upgrade for media, platform combinations and consoles, shopping and barcode printing.
- **Collector action:** Add two existing items to the wanted list, save named searches, open one search and mark it checked. Remove a wanted entry when it is no longer needed.
- **After reopening:** Tracker shows the same wanted items, search names and destinations, and last-checked times. Existing ownership and copies are unchanged. Full and database-only backups carry the tracking data.
- **Existing support:** Stable [item identities and CRUD](backend/app/routers/items.py), collection-backed [SQLite snapshots and restore](backend/app/backup/service.py), and [navigation](frontend/src/config/navigation.tsx) with Tracker and Shopping List labels.
- **First missing piece** — Preserve the schema 1 template and disposable restore fixtures before changing SQLModel metadata. The [current backup validator](backend/app/backup/database.py) recognizes only the current schema.
- **Proposed scope** — Build [schema 2 and Tracker](docs/specs/CATALOG_DATABASE.md#schema-2--wanted-entries) first. Then use [schema 3](docs/specs/CATALOG_DATABASE.md#relational-model) for the [GBA and console walkthrough](docs/specs/ALPHA_0_2.md#worked-example--game-boy-advance) and other catalog details. Shopping List, bulk opening and printing stay in 0.2. Marketplace automation, scanning and [Notification Center](ROADMAP.md#alpha-03--notification-center) come later.

## Implementation slices

1. Follow the [migration and recovery proposal](docs/specs/CATALOG_DATABASE.md#migration-and-recovery). Cover startup, CLI, preview, confirmation and rollback with v1 fixtures. Implement wanted entries and saved searches in schema 2, then CRUD, routers and generated types. Keep old copy retries valid.
2. Connect Tracker using generated API types. Provide add/remove, named search editing, opening and **Mark checked**, with empty states, retry, contextual Help and keyboard access. Proposed defaults are HTTP(S) links, a timestamp per saved search, UTC persistence and local display. Show **Never checked** for unset times and sort those first when ordering by oldest check.
3. Reopen two wanted items with multiple searches after a restart and on a restored disposable collection. Verify keyboard use at 1200 px and 390 px before expanding the remaining 0.2 slices.

## Acceptance checks

- [ ] Two existing items can be added and removed independently of ownership. Repeat requests preserve one entry per item.
- [ ] Multiple named searches can be saved, edited and opened. Marking one checked records its time and leaves the other search untouched.
- [ ] Restart preserves wanted data and item addresses. Full and database-only restore preserve tracking fields. An Alpha 0.1 archive restores with an empty wanted list.
- [ ] Cancelling or interrupting a staged upgrade leaves the original collection recoverable. Reject tampered inputs. Media-only restore leaves the DB untouched. Replay an old copy submission without allocating a second number.
- [ ] Keyboard, contextual Help, empty/error states and desktop/narrow layouts pass.
- [ ] Applicable automated checks and the disposable walkthrough are recorded in Alpha 0.2 release evidence.

## Decisions and invariants

- Preserve React95 and read-only Explorer item pages. Use Page Editor and Copy Editor for edits.
- Preserve reserved item and copy numbers, retry identities, block IDs and collection addresses. Copies imply ownership. Otherwise preserve the stored ownership flag, including unset. Keep shared images while any supported owner references them.
- Keep the six built-in layout sections exactly once with saved order and theme. Render barcodes within their existing section. Retain the owner's disabled-control visibility decision.
- Browser preferences stay local. Collection-owned layouts, themes and wanted data belong in collection backups.
- See [pre-alpha decisions](docs/history/PRE_ALPHA_PLAN.md#decisions-to-carry-forward) for rationale.

## Session handoff

| Field | Checkpoint |
| --- | --- |
| Date, branch, revision | 2026-12-28 on `hoarder-alpha-0.2`. This planning commit builds on `b4610cb`. The earlier `1254fc8` changed VERSION only. SQLite is still at 1. |
| Outcome/tree | The roadmap checklist and active plan link to the new [Alpha 0.2 guide](docs/specs/ALPHA_0_2.md) and [catalog database spec](docs/specs/CATALOG_DATABASE.md). Documentation only, committed locally. No application, VERSION or collection changes. |
| Checks and evidence | Documentation only. Seed comparison passed for all 20 type/format pairs, three types without seeded formats and 90 platform/format pairs. Local links, fragments, table columns and `git diff --check` passed. Product tests and walkthroughs were not run. [Alpha 0.1 restore results](docs/releases/alpha-0.1/README.md) are historical. |
| Open issues | Schema 2/3 and their migrations are proposals. The prior React95 desktop/narrow checks remain open after a Chrome stall. Closing the restore tab can lose its pending token. See [navigation and manual create retry findings](docs/development/CODE_REVIEW.md#remaining-findings). |
| Next action | Capture the schema 1 SQLite template, disposable full/database archives and copy-retry fixtures from `b4610cb` before touching models. |
