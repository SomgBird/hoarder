# Current plan and handoff

Alpha 0.1 is the last verified release. [VERSION](VERSION) already reads `0.2.0-alpha` on this branch. See the [release evidence](docs/releases/alpha-0.1/README.md), [backup specification](docs/specs/BACKUP_RESTORE.md) and [pre-alpha history](docs/history/PRE_ALPHA_PLAN.md). Follow the [agent workflow](docs/development/WORKFLOW.md) and [alpha roadmap](ROADMAP.md).

## Active task — Alpha 0.2 observed game disc track layout

- **Status** — Verified. Alpha 0.2 remains in progress. See the [verification evidence](docs/releases/alpha-0.2/INVENTORY.md#observed-game-disc-track-layout).
- **Owner requirements** — Follow the optical-disc checklist and the [conditional field guidelines](docs/development/CODING_GUIDELINES.md#making-conditional-fields-discoverable). Keep Edition compact, Explorer read-only and existing copy links intact. Retain platform and media coverage including GBA and consoles, shopping and printing in release scope, with wanted tracking before scanning.
- **Collector action** — In Copy Editor → Inventory, open **Disc pressing** on an observed game disc and record its track layout.
- **After reopening** — The same disc shows the recorded layout in Copy Editor, Explorer and Layout preview. Earlier discs without a reading remain unknown.
- **Existing support and gap addressed** — Copy Editor had independent pressing and readable-content facts. Its counted group now includes [Track layout](docs/specs/CATALOG_DATABASE.md#observed-game-disc-track-layout) and schema 5 persists the reading with backup validation.
- **Implemented default** — One optional single-line transcription on the observed inventory row. Page Editor identifies where to enter it. The reader supplies the track order and types.

## Acceptance checks

- [x] Save distinct layouts for two discs from the counted group. Check Copy Editor, Explorer and Layout preview.
- [x] Verify restart and full restore, including older observations, stable row IDs and linked photos.
- [x] Verify clearing, invalid input, Cancel, retries and retained evidence after reclassification.
- [x] Check keyboard and both editors’ Help at 1200 px in the default theme. Check input fit and validation at 390 px in Modern Dark. Run backend, frontend and API contract checks.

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
| Date, branch, revision | 2027-01-01 on `hoarder-alpha-0.2` at `36b0635`. Started clean. |
| Outcome and publication | Track layout implementation, generated types, tests and docs are uncommitted. No push. |
| Checks | Backend suite ran 171 tests with one Windows-only skip. All 222 frontend tests, lint, build, API type generation and drift check passed. See the [disposable walkthrough and compatibility checks](docs/releases/alpha-0.2/INVENTORY.md#observed-game-disc-track-layout). Local links, fragments and `git diff --check` passed. |
| Open issues | Live walkthroughs for disc catalog IDs and accessories and the release-wide alternate-theme review remain open. Closing the restore tab can lose its pending token. See [navigation and manual create retry findings](docs/development/CODE_REVIEW.md#remaining-findings). |
| Next action | Record the expected cartridge family on a game’s cartridge part in Page Editor. See the [format checklist](docs/specs/ALPHA_0_2.md#format-implementation-checklist). |
