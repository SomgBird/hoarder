# Current plan and handoff

Alpha 0.1 is the last verified release. [VERSION](VERSION) already reads `0.2.0-alpha` on this branch. See the [release evidence](docs/releases/alpha-0.1/README.md), [backup specification](docs/specs/BACKUP_RESTORE.md) and [pre-alpha history](docs/history/PRE_ALPHA_PLAN.md). Follow the [agent workflow](docs/development/WORKFLOW.md) and [alpha roadmap](ROADMAP.md).

## Active task — Alpha 0.2 Shopping List

- **Status** — Verified. Alpha 0.2 remains in progress. The previous [cartridge specifications](docs/releases/alpha-0.2/INVENTORY.md#expected-cartridge-specifications) landed in `64ee526`.
- **Owner requirements** — Keep wanted tracking before scanning and retain shopping and barcode printing. Implement the [Shopping List outcome](docs/specs/ALPHA_0_2.md#wanted-list-and-shopping).
- **Collector action** — Open one search or all saved searches for an item from Shopping List. If a popup is blocked, follow that search’s individual link. Mark each search checked after reviewing it.
- **After reopening** — Shopping List reads the same wanted items, saved searches and check times as Tracker. Check times display in local time, with never-checked searches first within each item.
- **Existing support** — Tracker stores and verifies saved searches, updates each timestamp independently and stores everything in collection backups.
- **Delivered** — Shopping List has its own navigation entry, item links, empty states and contextual Help. It uses the existing Tracker API to verify each destination and record explicit checks.
- **Implemented defaults** — Group by wanted item and show its catalog identity. Keep search editing in Tracker. Offer fallback links only for verified destinations that did not open.

## Acceptance checks

- [x] Open one search and a full group from Shopping List. Confirm no automatic opens or check-time changes.
- [x] Exercise fully and partially blocked popups, stale destinations, refresh and check retry.
- [x] Reopen saved searches and explicit check times after restarting the disposable collection.
- [x] Verify keyboard access, contextual Help and 1200 px and 390 px layouts.
- [x] Finish frontend checks and record evidence.

## Decisions and invariants

- Preserve React95 and read-only Explorer item pages. Use Page Editor and Copy Editor for edits.
- Preserve reserved item and copy numbers, retry identities, block IDs and collection addresses. Copies imply ownership. Otherwise preserve the stored ownership flag, including unset. Keep shared images while any supported owner references them.
- Keep the six built-in layout sections exactly once with saved order and theme. Render barcodes within their existing section. Retain the owner’s disabled-control visibility decision.
- Browser preferences stay local. Collection-owned layouts, themes and wanted data belong in collection backups.
- Keep exact release dates on General and release wording on Edition. Use [type-specific defaults](docs/specs/CATALOG_DATABASE.md#edition-form) and review [new fields](docs/development/CODING_GUIDELINES.md#keeping-catalog-forms-compact) before expanding forms.
- See [pre-alpha decisions](docs/history/PRE_ALPHA_PLAN.md#decisions-to-carry-forward) for rationale.

## Session handoff

| Field | Checkpoint |
| --- | --- |
| Date, branch, revision | 2027-01-01 on `hoarder-alpha-0.2`, based on `64ee526`. Local changes only. |
| Outcome | Shopping List implementation, regressions and roadmap evidence are uncommitted. The branch started with a clean working tree. |
| Checks | Backend suite ran 172 tests with one Windows-only skip. All 227 frontend tests, lint, build, API type drift, local Markdown links and `git diff --check` passed. See the [Shopping List browser walkthrough](docs/releases/alpha-0.2/TRACKER.md#shopping-list). |
| Open issues | Live walkthroughs for disc catalog IDs and accessories and the release-wide alternate-theme review remain open. Closing the restore tab can lose its pending token. See [navigation and manual create retry findings](docs/development/CODE_REVIEW.md#remaining-findings). |
| Next action | Render supported stored barcode symbols below Languages by default while honoring saved layouts. Follow the [barcode display and printing spec](docs/specs/ALPHA_0_2.md#barcode-display-and-printing). |
