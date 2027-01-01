# Current plan and handoff

Alpha 0.1 is the last verified release. [VERSION](VERSION) already reads `0.2.0-alpha` on this branch. See the [release evidence](docs/releases/alpha-0.1/README.md), [backup specification](docs/specs/BACKUP_RESTORE.md) and [pre-alpha history](docs/history/PRE_ALPHA_PLAN.md). Follow the [agent workflow](docs/development/WORKFLOW.md) and [alpha roadmap](ROADMAP.md).

## Active task — Alpha 0.2 barcode printing

- **Status** — Verified on `hoarder-alpha-0.2` after committing [barcode display](docs/releases/alpha-0.2/BARCODES.md#barcode-display) in `eb13c40`.
- **Owner requirements** — Print selected saved retail codes with readable values and explain text-only fallbacks. Follow the [barcode display and printing spec](docs/specs/ALPHA_0_2.md#barcode-display-and-printing).
- **Collector action** — Choose Print barcodes from the item in Explorer, select entries on the sheet and open the browser print preview.
- **After reopening** — A new sheet loads the current saved barcode values and types. The print selection is temporary.
- **Delivered** — The standalone print sheet reads saved barcodes and reuses the item page’s symbols and text-only explanations. Print layout keeps each entry with its own value and omits the surrounding controls.
- **Implemented defaults** — Start with all entries selected. Unsupported or invalid codes can print as text. Selection and printing leave saved item layouts and barcode values intact.

## Acceptance checks

- [x] Print a subset and verify each selected symbol, readable value and type. Exercise text-only, empty, failed-load and retry cases.
- [x] Verify a multipage printout keeps each symbol with its value and omits app windows and controls.
- [x] Edit a saved code, then reopen the print sheet after restart and verify that the current list and saved layout are preserved.
- [x] Check keyboard, contextual Help and 1200 px and 390 px layouts with two schemes. Independently decode the printed symbols from a PDF.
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
| Date, branch, revision | 2027-01-01 on `hoarder-alpha-0.2`, based on `eb13c40`. |
| Outcome | This commit contains barcode printing, its regressions and roadmap evidence. |
| Checks | 230 frontend tests, lint, build, API type drift, local Markdown links and `git diff --check` passed. See the [browser, restart and print PDF verification](docs/releases/alpha-0.2/BARCODES.md#barcode-printing). |
| Open issues | Physical printer and scanner checks, live walkthroughs for disc catalog IDs and accessories, and the release-wide alternate-theme review remain open. Closing the restore tab can lose its pending token. See [navigation and manual create retry findings](docs/development/CODE_REVIEW.md#remaining-findings). |
| Next action | Run the pending [disc catalog ID and accessory walkthroughs](docs/releases/alpha-0.2/INVENTORY.md#expected-disc-catalog-ids) as part of Alpha 0.2 verification. |
