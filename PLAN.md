# Current plan and handoff

Alpha 0.1 is the last verified release. [VERSION](VERSION) already reads `0.2.0-alpha` on this branch. See the [release evidence](docs/releases/alpha-0.1/README.md), [backup specification](docs/specs/BACKUP_RESTORE.md) and [pre-alpha history](docs/history/PRE_ALPHA_PLAN.md). Follow the [agent workflow](docs/development/WORKFLOW.md) and [alpha roadmap](ROADMAP.md).

## Active task — Alpha 0.2 editions for every item type

- **Status** — [Verified for all nine types](docs/releases/alpha-0.2/INVENTORY.md#editions-for-every-item-type). Alpha 0.2 remains in progress.
- **Owner scope** — Extend the compact edition list, edition-specific forms and copy assignment to every catalog type.
- **Collector action** — Add a hardcover to a paperback under one title. Save separate page counts and choose the hardcover in Copy Editor. Reopen the same item and compare both inventories.
- **Existing support and gap** — Game editions had separate records, but the database links and editor were restricted to video games.
- **Implemented defaults** — [Schema 7](docs/specs/CATALOG_DATABASE.md#multiple-item-editions) preserves all existing release IDs and copy links. Keep general classification, credits, artwork and layout shared. Scope type-specific fields to each edition and keep separate catalog items separate.

## Acceptance checks

- [x] Create and reopen editions for all nine types. Reject mismatched types. Keep format-specific controls scoped to the active release.
- [x] Verify schema 5 and 6 upgrades, copy links, restart and backup restore.
- [x] Compare the four-edition book in Page Editor, Layout preview, Copy Editor and Explorer at desktop and narrow widths. Check Help, keyboard switching and Cancel.

## Decisions and invariants

- Preserve React95 and read-only Explorer item pages. Use Page Editor and Copy Editor for edits.
- Preserve reserved item and copy numbers, retry identities, block IDs and collection addresses. Copies imply ownership. Otherwise preserve the stored ownership flag, including unset. Keep shared images while any supported owner references them.
- Keep the six built-in layout sections exactly once with saved order and theme. Render barcodes within their existing section. Retain the owner’s disabled-control visibility decision.
- Browser preferences stay local. Collection-owned layouts, themes and wanted data belong in collection backups.
- Release dates and wording belong on Edition for every type. Use [type-specific defaults](docs/specs/CATALOG_DATABASE.md#edition-form) and review [new fields](docs/development/CODING_GUIDELINES.md#keeping-catalog-forms-compact) before expanding forms.
- See [pre-alpha decisions](docs/history/PRE_ALPHA_PLAN.md#decisions-to-carry-forward) for rationale.

## Session handoff

| Field | Checkpoint |
| --- | --- |
| Date, branch, revision | 2027-01-02 on `hoarder-alpha-0.2`, based on `a65aae2`. |
| Outcome | Uncommitted game matrix and required parts work, schema 6 and 7, edition API and generated types, editors, saved views, seed, tests, Help and guidelines. No commit or push. |
| Checks | Backend ran 180 tests with one Windows-only skip. Focused schema 5 ZIP restore passed. All 238 frontend tests, lint, build, type generation and check, browser restart checks, documentation links and `git diff --check` passed. See [verification](docs/releases/alpha-0.2/INVENTORY.md#editions-for-every-item-type). |
| Open issues | Tracker summarizes the first release. No merge, individual saved-edition deletion or copy reassignment. [Catalog and release gaps](docs/specs/ALPHA_0_2.md), including other formats, broader theme review and physical printing/scanning. Closing the restore tab can lose its pending token. See [navigation and manual create retry findings](docs/development/CODE_REVIEW.md#remaining-findings). |
| Next action | Add shared binding details for [hardcover books](docs/specs/ALPHA_0_2.md#book-and-journal-checklist) in Page Editor and reopen them in Explorer and Layout preview. |
