# Current plan and handoff

Alpha 0.1 is the last verified release. [VERSION](VERSION) already reads `0.2.0-alpha` on this branch. See the [release evidence](docs/releases/alpha-0.1/README.md), [backup specification](docs/specs/BACKUP_RESTORE.md) and [pre-alpha history](docs/history/PRE_ALPHA_PLAN.md). Follow the [agent workflow](docs/development/WORKFLOW.md) and [alpha roadmap](ROADMAP.md).

## Active task — Alpha 0.2 readable game disc contents

- **Release status** — In progress. See the [Tracker](docs/releases/alpha-0.2/TRACKER.md) and [catalog verification](docs/releases/alpha-0.2/INVENTORY.md).
- **Owner requirements** — Include both editors and the read-only Explorer item page in the catalog upgrade. Cover media and platform combinations, including Game Boy Advance cartridges and consoles. Keep Edition compact and preserve linked copy inventory. Finish shopping and barcode printing in 0.2, with wanted tracking ahead of scanning.
- **Collector action** — Enter the readable volume ID and on-disc build on an observed game disc’s inventory row.
- **After reopening** — Copy Editor, Explorer and Layout preview show the readings on that row. Edition retains its independent intended build.
- **Existing support** — [Expected disc details](docs/specs/CATALOG_DATABASE.md#expected-disc-details), [observed pressing](docs/specs/CATALOG_DATABASE.md#observed-game-disc-pressing), inventory photos and stable row identities.
- **First missing piece and scope** — Add [readable disc contents](docs/specs/CATALOG_DATABASE.md#readable-game-disc-contents) as optional manual transcriptions. Use separate inspection details in schema 5 and the existing collapsed group in Copy Editor.

## Acceptance checks

- [x] Save both readings on distinct disc rows. Keep the edition’s intended build and other copies independent.
- [x] Clear either reading independently, reject invalid input and preserve existing inventory and photo identities through retry, reorder, restart and restore.
- [x] Exercise keyboard disclosure and hints, a collapsed draft, Cancel, Help and desktop and narrow layouts. Verify all three saved views.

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
| Date, branch, revision | 2027-01-01 on `hoarder-alpha-0.2`, based on `14ae316`. The commit containing this handoff includes the readable disc fields, tests, Help and documentation. |
| Checks | [Readable game disc contents](docs/releases/alpha-0.2/INVENTORY.md#readable-game-disc-contents) records this slice. |
| Open issues | Live walkthroughs for disc catalog IDs and accessories and the release-wide alternate-theme review remain open. Closing the restore tab can lose its pending token. See [navigation and manual create retry findings](docs/development/CODE_REVIEW.md#remaining-findings). |
| Next action | Record the track layout of an observed game disc. See the [format checklist](docs/specs/ALPHA_0_2.md#format-implementation-checklist). |
