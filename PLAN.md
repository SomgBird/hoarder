# Current plan and handoff

Alpha 0.1 is the last verified release. [VERSION](VERSION) already reads `0.2.0-alpha` on this branch. See the [release evidence](docs/releases/alpha-0.1/README.md), [backup specification](docs/specs/BACKUP_RESTORE.md) and [pre-alpha history](docs/history/PRE_ALPHA_PLAN.md). Follow the [agent workflow](docs/development/WORKFLOW.md) and [alpha roadmap](ROADMAP.md).

## Active task — Alpha 0.2 window redesign

- **Status** — Verified for the [five redesigned windows](docs/development/windows/index.html). Alpha 0.2 remains in progress.
- **Owner scope** — Retain the expanded main menu and Collection Manager. On narrow screens, scroll past them to reach Copy Editor.
- **Collector action** — Identify wanted editions, check saved searches, compare parts, edit one copy and choose barcodes to print.
- **After reopening** — Saved checks and disc details persist. Cancelled notes stay discarded. A new print sheet selects all entries.
- **Implemented defaults** — Explicit catalog selection, expandable addresses and secondary actions, an Unchecked filter, a persistent part heading, compact inventory rows, Service & tests and bulk print selection. The wanted API includes edition, platform and format without a schema change.

## Acceptance checks

- [x] Verify the five windows at 1200 px and 390 px across Brick and Modern Dark.
- [x] Reorder discs with the keyboard, open Help, save separate catalog IDs and accessories, cancel a clear, then compare Explorer and Layout preview after restart.
- [x] Check inventory drafts across tabs, saved search times and print selection. See [results and limitations](docs/releases/alpha-0.2/INVENTORY.md#window-redesign).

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
| Date, branch, revision | 2027-01-01 on `hoarder-alpha-0.2`, based on `b87c028`. |
| Outcome | This commit includes the roadmap review, UI changes, wanted summary and generated API types, tests, Help and screenshots. No push. |
| Checks | Backend ran 173 tests with one skip. All 232 frontend tests passed. Lint, build, generated types, browser and restart checks, documentation links and `git diff --check` passed. |
| Open issues | [Catalog and release gaps](docs/specs/ALPHA_0_2.md), including platform coverage, broader theme review and physical printing/scanning. Closing the restore tab can lose its pending token. See [navigation and manual create retry findings](docs/development/CODE_REVIEW.md#remaining-findings). |
| Next action | Verify the [game platform and format matrix](docs/specs/ALPHA_0_2.md#game-platform-and-format-matrix) with custom and unset values on disposable data. |
