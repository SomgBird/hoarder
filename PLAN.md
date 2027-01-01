# Current plan and handoff

Alpha 0.1 is the last verified release. [VERSION](VERSION) already reads `0.2.0-alpha` on this branch. See the [release evidence](docs/releases/alpha-0.1/README.md), [backup specification](docs/specs/BACKUP_RESTORE.md) and [pre-alpha history](docs/history/PRE_ALPHA_PLAN.md). Follow the [agent workflow](docs/development/WORKFLOW.md) and [alpha roadmap](ROADMAP.md).

## Active task — Alpha 0.2 barcode display

- **Status** — Verified on `hoarder-alpha-0.2` after committing [Shopping List](docs/releases/alpha-0.2/TRACKER.md#shopping-list) in `9e4c2b9`.
- **Owner requirements** — Follow the [barcode display and printing spec](docs/specs/ALPHA_0_2.md#barcode-display-and-printing). Show barcodes below Languages by default and preserve saved layouts.
- **Collector action** — Save typed barcode values in Page Editor → Catalog. Open the item in Explorer or its Layout preview to see supported symbols and the saved value and type.
- **After reopening** — The same saved values and layout produce the same symbols. Older and unsupported values remain readable.
- **Delivered** — The existing Barcodes section now renders valid EAN-13, EAN-8, UPC-A and ISBN-13 (as EAN-13) in the shared item view. In a two-column view, the sidebar gains room for narrow lines when it contains a symbol.
- **Implemented defaults** — Preserve leading zeroes and the saved display value. Ignore spaces and hyphens when encoding. Explain unsupported types and invalid values inline. Barcode printing is the following task.

## Acceptance checks

- [x] Render the supported symbols with readable values, contrasting bars, and quiet zones. Exercise invalid, unknown and unsupported values.
- [x] Verify default and custom section placement, missing Languages, Layout preview, and persistence after restart.
- [x] Check contextual Help, keyboard navigation and 1200 px and 390 px layouts with two schemes.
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
| Date, branch, revision | 2027-01-01 on `hoarder-alpha-0.2`, based on `9e4c2b9` (Shopping List). |
| Outcome | This commit contains barcode display, its regression and roadmap evidence. |
| Checks | 228 frontend tests, lint, build, API type drift, local Markdown links and `git diff --check` passed. The [barcode walkthrough](docs/releases/alpha-0.2/BARCODES.md#barcode-display) verified reopening and independent decoding. |
| Open issues | Live walkthroughs for disc catalog IDs and accessories and the release-wide alternate-theme review remain open. Closing the restore tab can lose its pending token. See [navigation and manual create retry findings](docs/development/CODE_REVIEW.md#remaining-findings). |
| Next action | Add a print flow for supported barcode symbols with readable values. Follow the [barcode printing spec](docs/specs/ALPHA_0_2.md#barcode-display-and-printing). |
