# Current plan and handoff

Alpha 0.1 is the last verified release. [VERSION](VERSION) already reads `0.2.0-alpha` on this branch. See the [release evidence](docs/releases/alpha-0.1/README.md), [backup specification](docs/specs/BACKUP_RESTORE.md) and [pre-alpha history](docs/history/PRE_ALPHA_PLAN.md). Follow the [agent workflow](docs/development/WORKFLOW.md) and [alpha roadmap](ROADMAP.md).

## Active task — Alpha 0.2 expected cartridge family

- **Status** — Verified. Alpha 0.2 remains in progress. The previous [disc track layout](docs/releases/alpha-0.2/INVENTORY.md#observed-game-disc-track-layout) feature was committed in `8a84f7e`.
- **Owner requirements** — Follow the [format checklist](docs/specs/ALPHA_0_2.md#format-implementation-checklist) and [conditional field guidelines](docs/development/CODING_GUIDELINES.md#making-conditional-fields-discoverable). Keep Edition compact, preserve linked copies and keep Explorer read-only. Keep shopping and printing in scope for Alpha 0.2, with wanted tracking before scanning.
- **Collector action** — Choose Cartridge in Page Editor → Edition → Expected contents and choose or type its family.
- **After reopening** — The family follows the same expected part in Edition and the read-only Info views. Copy Editor can refer to the family alongside the part's independent observations.
- **Existing support and gap addressed** — The type picker now opens a counted Cartridge details group. The [expected cartridge profile](docs/specs/CATALOG_DATABASE.md#expected-cartridge-family) uses the same schema 5 part storage as expected disc details.
- **Implemented default** — Cartridge details starts collapsed for a Cartridge or an existing Game part. The family input offers editable suggestions and allows an unknown value.

## Acceptance checks

- [x] Discover the field from a blank part and save a preset and a custom family.
- [x] Verify stable part and copy IDs, restart and full restore, including older collections.
- [x] Verify omission, explicit clearing, failed saves, Cancel and choice changes.
- [x] Check keyboard, contextual Help, Explorer and Layout preview at 1200 px and input fit and Cancel at 390 px in Modern Dark.
- [x] Complete backend, frontend and API checks.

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
| Date, branch, revision | 2027-01-01 on `hoarder-alpha-0.2` at `8a84f7e`. Started clean after committing the track layout work. No push. |
| Outcome | Expected cartridge family implementation, generated types, tests and docs are uncommitted. |
| Checks | Backend suite ran 172 tests with one Windows-only skip. All 223 frontend tests passed. Lint, build, generated API types, drift check, local links and `git diff --check` passed. See the [walkthrough and compatibility evidence](docs/releases/alpha-0.2/INVENTORY.md#expected-cartridge-family). |
| Open issues | Live walkthroughs for disc catalog IDs and accessories and the release-wide alternate-theme review remain open. Closing the restore tab can lose its pending token. See [navigation and manual create retry findings](docs/development/CODE_REVIEW.md#remaining-findings). |
| Next action | Record the advertised territory code of an expected game cartridge. See the [format checklist](docs/specs/ALPHA_0_2.md#format-implementation-checklist). |
