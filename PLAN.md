# Current plan and handoff

Alpha 0.1 is the last verified release. [VERSION](VERSION) already reads `0.2.0-alpha` on this branch. See the [release evidence](docs/releases/alpha-0.1/README.md), [backup specification](docs/specs/BACKUP_RESTORE.md) and [pre-alpha history](docs/history/PRE_ALPHA_PLAN.md). Follow the [agent workflow](docs/development/WORKFLOW.md) and [alpha roadmap](ROADMAP.md).

## Active task — Alpha 0.2 catalog foundation

- **Release status** — In progress. See the [Tracker](docs/releases/alpha-0.2/TRACKER.md) and [catalog verification](docs/releases/alpha-0.2/INVENTORY.md).
- **Owner requirements** — Include both editors and the read-only Explorer item page in the catalog upgrade. Cover media and platform combinations, including Game Boy Advance cartridges and consoles. Keep Edition compact and preserve linked copy inventory. Finish shopping and barcode printing in 0.2, with wanted tracking ahead of scanning.
- **Collector action** — Record the acquired entitlement and expiry for one game copy in Copy Editor.
- **After reopening** — Copy Editor, Explorer and Layout preview show the saved facts on that copy. The edition’s advertised terms and the other copies remain independent.
- **Existing support** — Shared [digital release details](docs/specs/CATALOG_DATABASE.md#digital-game-release), copy inventory and the revision 1 entitlement profile.
- **Implemented scope** — The [Digital access group](docs/specs/CATALOG_DATABASE.md#digital-game-copy-access) stores two independently editable facts for a whole game copy in schema 5. The group starts collapsed and retains drafts. Bundled offers belong to an inventory line.
- **First missing piece** — Record the installed game build on one digital copy. See the [game checklist](docs/specs/ALPHA_0_2.md#game-checklist).

## Acceptance checks

- [x] Save a copy’s entitlement and expiry together or independently. Verify another copy and the advertised release terms are separate.
- [x] Preserve an existing copy’s number, notes and photos through the catalog upgrade and reopen new facts after restart and full restore.
- [x] Exercise keyboard disclosure, Help, a collapsed draft and a lost-response retry at 1200 px, and Apply and Cancel at 390 px. Reopen in Copy Editor, Explorer and Layout preview after restarting.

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
| Date, branch, revision | 2026-12-31 on `hoarder-alpha-0.2`, based on `3bd2ae3`. The commit containing this handoff includes the entitlement code, tests, Help and docs. |
| Checks | [Digital copy access verification](docs/releases/alpha-0.2/INVENTORY.md#digital-copy-access) records the backend, frontend and Chrome checks. |
| Open issues | Live walkthroughs for disc catalog IDs and accessories and the release-wide alternate-theme review remain open. Closing the restore tab can lose its pending token. See [navigation and manual create retry findings](docs/development/CODE_REVIEW.md#remaining-findings). |
| Next action | Add the installed build for one digital game copy to Copy Editor and the read-only Copies views. |
