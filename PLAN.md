# Current plan and handoff

Alpha 0.1 is the last verified release. [VERSION](VERSION) already reads `0.2.0-alpha` on this branch. See the [release evidence](docs/releases/alpha-0.1/README.md), [backup specification](docs/specs/BACKUP_RESTORE.md) and [pre-alpha history](docs/history/PRE_ALPHA_PLAN.md). Follow the [agent workflow](docs/development/WORKFLOW.md) and [alpha roadmap](ROADMAP.md).

## Active task — Alpha 0.2 discoverable part types

- **Status** — Verified. Alpha 0.2 remains in progress. See the [Tracker](docs/releases/alpha-0.2/TRACKER.md).
- **Owner requirements** — Make conditional fields discoverable throughout both editors. Show advice for the selected platform, format and part. Distinguish the expected cartridge label code from readings on a copy. Document the rule for future agents. Keep Edition compact, Explorer read-only and linked copies intact. Retain platform and media coverage including GBA and consoles, shopping and printing in release scope, with wanted tracking before scanning.
- **Collector action** — Choose a suggested or custom part type in Expected contents. Open Disc details for a game disc. In Copy Editor, see how to enable disc and GBA cartridge readings.
- **After reopening** — The picker reflects stored wording, specialist groups show counts and linked readings remain available even after reclassification.
- **Existing support and gap addressed** — The [part picker](docs/specs/CATALOG_DATABASE.md#choosing-a-game-part-type) replaces exact-word discovery. Both editors use shared classification helpers. Follow the [conditional field guidelines](docs/development/CODING_GUIDELINES.md#making-conditional-fields-discoverable). No API changes.

## Acceptance checks

- [x] Discover Disc on a blank row. Save Play disc / Disc / DVD with Not required and reopen with one filled field. Verify Explorer and Layout preview after restart.
- [x] Exercise all nine item type menus, custom and legacy data, collision handling, switching, clearing, undo, reorder, retry and linked evidence through automated tests.
- [x] Check keyboard interaction, Help and 1200 px and 390 px layouts. Run frontend tests, lint and build.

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
| Date, branch, revision | 2027-01-01 on `hoarder-alpha-0.2` based on `6db5038`. The commit containing this handoff includes the editor changes, tests, guidelines, spec and verification evidence. No push. |
| Checks | [Frontend checks and disposable walkthrough](docs/releases/alpha-0.2/INVENTORY.md#discoverable-part-types). Local links, fragments and `git diff --check` passed. Backend tests skipped for UI work. |
| Open issues | Live walkthroughs for disc catalog IDs and accessories and the release-wide alternate-theme review remain open. Closing the restore tab can lose its pending token. See [navigation and manual create retry findings](docs/development/CODE_REVIEW.md#remaining-findings). |
| Next action | Record the track layout of an observed game disc in the existing named group. See the [format checklist](docs/specs/ALPHA_0_2.md#format-implementation-checklist). |
