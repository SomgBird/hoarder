# Current plan and handoff

Alpha 0.1 is the last verified release. [VERSION](VERSION) already reads `0.2.0-alpha` on this branch. See the [release evidence](docs/releases/alpha-0.1/README.md), [backup specification](docs/specs/BACKUP_RESTORE.md) and [pre-alpha history](docs/history/PRE_ALPHA_PLAN.md). Follow the [agent workflow](docs/development/WORKFLOW.md) and [alpha roadmap](ROADMAP.md).

## Active task — Alpha 0.2 catalog foundation

- **Release status** — In progress. See the [Tracker](docs/releases/alpha-0.2/TRACKER.md) and [catalog verification](docs/releases/alpha-0.2/INVENTORY.md).
- **Owner requirements** — Include both editors and the read-only Explorer item page in the catalog upgrade. Cover media and platform combinations, including Game Boy Advance cartridges and consoles. Keep Edition compact and preserve linked copy inventory. Finish shopping and barcode printing in 0.2, with wanted tracking ahead of scanning.
- **Collector action** — Record the label code, side, layer count and ring markings of an observed game disc on its inventory row.
- **After reopening** — Copy Editor, Explorer and Layout preview show the pressing on that row. The expected catalog ID, other discs and copies stay independent.
- **Existing support** — [Expected disc details](docs/specs/CATALOG_DATABASE.md#expected-disc-details), ordered parts, copy inventory and inventory photos.
- **Scope** — [Observed pressing evidence](docs/specs/CATALOG_DATABASE.md#observed-game-disc-pressing) uses the existing schema 5 disc profile and identifiers. Each ring marking can have a location. The editor groups these specialist fields in a collapsed panel.

## Acceptance checks

- [x] Save distinct observations for two discs and keep the pressing separate from the expected part and another copy. Reject invalid or duplicate observations.
- [x] Preserve inventory and photo identities during retry, reorder, restart and full restore. Reopen earlier data with pressing unknown.
- [x] Exercise keyboard disclosure and hints, a collapsed draft, Cancel, validation and the desktop and narrow layouts. Verify the three read-only views.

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
| Date, branch, revision | 2026-12-31 on `hoarder-alpha-0.2`, based on `45edaa7`. The commit containing this handoff includes the pressing code, tests, Help and docs. |
| Checks | [Observed game disc pressing](docs/releases/alpha-0.2/INVENTORY.md#observed-game-disc-pressing) records this slice. |
| Open issues | Live walkthroughs for disc catalog IDs and accessories and the release-wide alternate-theme review remain open. Closing the restore tab can lose its pending token. See [navigation and manual create retry findings](docs/development/CODE_REVIEW.md#remaining-findings). |
| Next action | Record a game disc’s readable volume ID and on-disc build. See the [game checklist](docs/specs/ALPHA_0_2.md#game-checklist). |
