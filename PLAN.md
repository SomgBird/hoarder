# Current plan and handoff

Alpha 0.1 is verified as `0.1.0-alpha`. See the [release evidence](docs/releases/alpha-0.1/README.md), [backup specification](docs/specs/BACKUP_RESTORE.md) and [pre-alpha history](docs/history/PRE_ALPHA_PLAN.md). Follow the [agent workflow](docs/development/WORKFLOW.md) and [alpha roadmap](ROADMAP.md).

## Active task — Alpha 0.2 wanted tracking

- **Status:** Planned.
- **Owner requirements:** Prioritize wanted tracking ahead of scanning. Keep a persistent wanted list and named marketplace searches with a check time. Alpha 0.2 also includes [shopping and barcode printing](ROADMAP.md#alpha-02--wanted-tracking-shopping-and-barcode-printing).
- **Collector action:** Add two existing items to the wanted list, save named searches, open one search and mark it checked. Remove a wanted entry when it is no longer needed.
- **After reopening:** Tracker shows the same wanted items, search names and destinations, and last-checked times. Existing ownership and copies are unchanged. Full and database-only backups carry the tracking data.
- **Existing support:** Stable [item identities and CRUD](backend/app/routers/items.py), collection-backed [SQLite snapshots and restore](backend/app/backup/service.py), and [navigation](frontend/src/config/navigation.tsx) with Tracker and Shopping List labels.
- **First missing piece:** Define persisted wanted entries and associated named search records, including cleanup when an item is deleted and upgrade/restore compatibility for Alpha 0.1 collections and archives.
- **Scope:** Build wanted persistence and the Tracker journey first. The Shopping List, bulk opening and barcode printing follow within Alpha 0.2. Marketplace automation, scanning and [Notification Center](ROADMAP.md#alpha-03--notification-center) come later.

## Implementation slices

1. Define storage, API and backup compatibility before adding tables. Test upgrades and restore of an Alpha 0.1 archive, and ensure removal never changes item ownership, copies or stable numbers.
2. Connect Tracker using generated API types. Provide add/remove, named search editing, opening and **Mark checked**, with empty states, retry, contextual Help and keyboard access. Proposed defaults are HTTP(S) links, a timestamp per saved search, UTC persistence and local display. Show **Never checked** for unset times and sort those first when ordering by oldest check.
3. Reopen two wanted items with multiple searches after a restart and on a restored disposable collection. Verify keyboard use at 1200 px and 390 px before expanding the remaining 0.2 slices.

## Acceptance checks

- [ ] Two existing items can be added and removed independently of ownership. Repeat requests preserve one entry per item.
- [ ] Multiple named searches can be saved, edited and opened. Marking one checked records its time and leaves the other search untouched.
- [ ] Restart preserves wanted data and item addresses. Full and database-only restore preserve tracking fields. An Alpha 0.1 archive restores with an empty wanted list.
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
| Date, branch, revision | 2026-12-24 on `hoarder-alpha-0.2`. The React95 control changes were based on `1254fc8`. |
| Outcome/tree | React95 control updates cover Backup, Settings, Page Editor, Copy Editor, Collection Filters and the Explorer delete dialog. The [interface guidelines](docs/development/CODING_GUIDELINES.md#react95-interface) identify the upstream React95 repository and document control choices. |
| Checks and evidence | Frontend tests passed (162), including image Browse and clearing, backup preview cancellation and restore confirmation. Lint and production build passed with a bundle-size warning. Headless Chrome stalled on a standalone render, so desktop and narrow visual checks remain open. See [Alpha 0.1 release evidence](docs/releases/alpha-0.1/README.md) for the historical restore checks. |
| Open issues | Closing the restore tab can lose its pending token. The prior review's [navigation and manual create retry findings](docs/development/CODE_REVIEW.md#remaining-findings) remain open. |
| Next action | Define the Alpha 0.2 wanted-entry and saved-search schema and its compatibility with Alpha 0.1 archives. |
