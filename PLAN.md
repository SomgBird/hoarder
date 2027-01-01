# Current plan and handoff

Alpha 0.1 is the last verified release. [VERSION](VERSION) already reads `0.2.0-alpha` on this branch. See the [release evidence](docs/releases/alpha-0.1/README.md), [backup specification](docs/specs/BACKUP_RESTORE.md) and [pre-alpha history](docs/history/PRE_ALPHA_PLAN.md). Follow the [agent workflow](docs/development/WORKFLOW.md) and [alpha roadmap](ROADMAP.md).

## Active task — Alpha 0.2 remaining expected cartridge details

- **Status** — Verified. Alpha 0.2 remains in progress. The [territory code](docs/releases/alpha-0.2/INVENTORY.md#expected-cartridge-territory-code) feature was committed in `c9b59d3`.
- **Owner requirements** — Complete the remaining explicit Cartridge entries in the [game checklist](docs/specs/ALPHA_0_2.md#format-implementation-checklist). Follow the [conditional field guidelines](docs/development/CODING_GUIDELINES.md#making-conditional-fields-discoverable). Keep Edition compact, preserve linked copies and keep Explorer read-only. Keep shopping and printing in Alpha 0.2, with wanted tracking before scanning.
- **Collector action** — Describe the expected cartridge in Page Editor → Edition → Expected contents. Record the label product code, printed revision, board, save technology, clock, sensors and link support as known.
- **After reopening** — These details follow their expected part in Edition, Explorer and Layout preview. Copy Editor shows the same expected values beside observations of the owned cartridge.
- **Existing support and gap addressed** — Printed code holds the expected label product code. The counted [Cartridge details](docs/specs/CATALOG_DATABASE.md#expected-cartridge-specifications) group now stores printed revision, board, save technology, real-time clock, sensors and link support. Copy Editor keeps observations separately and shows the expected specifications in a collapsed group on the matching row.
- **Implemented defaults** — Optional transcriptions for the text fields and Unknown, Present or Absent for the clock. Reclassification keeps saved details visible with independent clear controls.

## Acceptance checks

- [x] Discover Cartridge details on a new or legacy game part and save all checklist fields, including an explicit absent clock.
- [x] Verify minimal field writes, 422 validation, retries, reclassification, independent clearing and Cancel.
- [x] Verify reorder, restart, restore and earlier collections with unchanged linked observations.
- [x] Check keyboard, contextual Help, read-only views, and 1200 px and 390 px layouts.
- [x] Finish backend, frontend and API checks.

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
| Date, branch, revision | 2027-01-01 on `hoarder-alpha-0.2`, based on `c9b59d3`. No push. |
| Outcome | This commit records the remaining expected cartridge specifications, generated types, tests and verification evidence. |
| Checks | Backend suite ran 172 tests with one Windows-only skip. All 225 frontend tests passed. Lint, build, generated API types, drift check, local links and `git diff --check` passed. See the [walkthrough and compatibility evidence](docs/releases/alpha-0.2/INVENTORY.md#expected-cartridge-specifications). |
| Open issues | Live walkthroughs for disc catalog IDs and accessories and the release-wide alternate-theme review remain open. Closing the restore tab can lose its pending token. See [navigation and manual create retry findings](docs/development/CODE_REVIEW.md#remaining-findings). |
| Next action | Implement opening one or more saved searches from Shopping List, including the popup fallback. See [wanted list and shopping](ROADMAP.md#wanted-list-and-shopping). |
