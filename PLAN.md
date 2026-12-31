# Current plan and handoff

Alpha 0.1 is the last verified release. [VERSION](VERSION) already reads `0.2.0-alpha` on this branch. See the [release evidence](docs/releases/alpha-0.1/README.md), [backup specification](docs/specs/BACKUP_RESTORE.md) and [pre-alpha history](docs/history/PRE_ALPHA_PLAN.md). Follow the [agent workflow](docs/development/WORKFLOW.md) and [alpha roadmap](ROADMAP.md).

## Active task — Alpha 0.2 catalog foundation

- **Release status** — In progress. See the [Tracker](docs/releases/alpha-0.2/TRACKER.md) and [catalog verification](docs/releases/alpha-0.2/INVENTORY.md).
- **Owner requirements** — Include both editors and the read-only Explorer item page in the catalog upgrade. Cover media and platform combinations, including Game Boy Advance cartridges and consoles. Keep Edition compact and preserve linked copy inventory. Finish shopping and barcode printing in 0.2, with wanted tracking ahead of scanning.
- **Collector action** — Record access, acquisition, installation, a local report or file digest and dated offline checks for one game copy.
- **After reopening** — Copy Editor, Explorer and Layout preview show the saved copy evidence separately from the shared advertised release.
- **Existing support** — [Digital release details](docs/specs/CATALOG_DATABASE.md#digital-game-release), [copy access](docs/specs/CATALOG_DATABASE.md#digital-game-copy-access), copy inventory and dated tests.
- **Scope** — [Digital game copy evidence](docs/specs/CATALOG_DATABASE.md#digital-game-copy-evidence) uses the existing schema 5 profiles and dated test history. Collapse groups without losing drafts. Record bundled offers at inventory level when that workflow is available.

## Acceptance checks

- [x] Save and clear individual access and installation facts. Preserve the other copy and the advertised build independently.
- [x] Save failed and passing offline checks. Preserve the history through retry, restart and full restore.
- [x] Exercise keyboard disclosure, Help, a collapsed draft, Save, Apply, Cancel and retry at desktop and narrow widths. Verify format changes, linked inventory, print privacy and all three read-only views.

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
| Date, branch, revision | 2026-12-31 on `hoarder-alpha-0.2`, based on `6d14c40`. The commit containing this handoff includes the digital copy evidence code, tests, Help and docs. |
| Checks | [Digital copy evidence verification](docs/releases/alpha-0.2/INVENTORY.md#digital-copy-evidence) records the current slice. |
| Open issues | Live walkthroughs for disc catalog IDs and accessories and the release-wide alternate-theme review remain open. Closing the restore tab can lose its pending token. See [navigation and manual create retry findings](docs/development/CODE_REVIEW.md#remaining-findings). |
| Next action | Record observed optical-disc pressing details on one copy. See the [game checklist](docs/specs/ALPHA_0_2.md#game-checklist). |
