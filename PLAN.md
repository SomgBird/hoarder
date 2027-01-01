# Current plan and handoff

Alpha 0.1 is the last verified release. [VERSION](VERSION) already reads `0.2.0-alpha` on this branch. See the [release evidence](docs/releases/alpha-0.1/README.md), [backup specification](docs/specs/BACKUP_RESTORE.md) and [pre-alpha history](docs/history/PRE_ALPHA_PLAN.md). Follow the [agent workflow](docs/development/WORKFLOW.md) and [alpha roadmap](ROADMAP.md).

## Active task — Alpha 0.2 expected cartridge territory code

- **Status** — Verified. Alpha 0.2 remains in progress. The [expected cartridge family](docs/releases/alpha-0.2/INVENTORY.md#expected-cartridge-family) feature was committed in `740fcc9`.
- **Owner requirements** — Follow the [format checklist](docs/specs/ALPHA_0_2.md#format-implementation-checklist) and [conditional field guidelines](docs/development/CODING_GUIDELINES.md#making-conditional-fields-discoverable). Keep Edition compact, preserve linked copies and keep Explorer read-only. Keep shopping and printing in Alpha 0.2, with wanted tracking before scanning.
- **Collector action** — In Page Editor → Edition → Expected contents, choose Cartridge, expand Cartridge details and record the territory code advertised for that part.
- **After reopening** — The code stays with its expected part in Edition, Explorer and Layout preview. Copy Editor shows it as a shared fact alongside independent copy readings.
- **Existing support and gap addressed** — The counted Cartridge details group now includes [Territory code](docs/specs/CATALOG_DATABASE.md#expected-cartridge-territory-code). The schema 5 release profile stores it on the same expected part.
- **Implemented default** — An editable single-line code with suggestions. The advertised wording stays independent of Printed code and the edition’s market.

## Acceptance checks

- [x] Discover the field on a Cartridge or existing Game part and save distinct codes for two parts.
- [x] Verify that older records open with the territory unknown. Check reorder, clearing, restart and full restore without changing copy observations.
- [x] Check reclassification, validation focus and Cancel, along with keyboard access, Help and narrow layouts.
- [x] Run backend, frontend and API checks.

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
| Date, branch, revision | 2027-01-01 on `hoarder-alpha-0.2` at `740fcc9`. Started clean after committing the cartridge family work. No push. |
| Outcome | Territory code implementation, generated types, tests and docs are uncommitted. |
| Checks | Backend suite ran 172 tests with one Windows-only skip. All 224 frontend tests passed. Lint, build, generated API types, drift check, local links and `git diff --check` passed. See the [walkthrough and compatibility evidence](docs/releases/alpha-0.2/INVENTORY.md#expected-cartridge-territory-code). |
| Open issues | Live walkthroughs for disc catalog IDs and accessories and the release-wide alternate-theme review remain open. Closing the restore tab can lose its pending token. See [navigation and manual create retry findings](docs/development/CODE_REVIEW.md#remaining-findings). |
| Next action | Record the printed revision of an expected game cartridge. See the [format checklist](docs/specs/ALPHA_0_2.md#format-implementation-checklist). |
