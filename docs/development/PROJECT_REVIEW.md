# Project review for alpha planning

Reviewed 2026-12-01 at `9b69c09` on `hoarder-alpha-0.1`; working tree initially clean. This is repository analysis, not a new runtime test result. No external service research was needed to map this backlog.

Subsequent project-wide maintainability review, refactors and fresh automated checks at `b054c83` plus uncommitted changes are recorded in [CODE_REVIEW.md](CODE_REVIEW.md). The planning analysis below remains the alpha backlog baseline.

## What is already usable

Pre-alpha provides eight item types, translated titles and rich metadata, owned copies/photos, list/icon/table/mini collection views, search/filter/sort, articles/galleries, franchise pages, custom exhibits, item layouts/themes, desktop appearance and contextual Help. The connected fresh/upgrade walkthrough and test results are recorded in [0.10 evidence](../releases/0.10/README.md). The storage findings below describe that planning baseline. Configurable storage and portable backups are now verified in [Alpha 0.1](../releases/alpha-0.1/README.md).

The architecture already supports incremental feature work: FastAPI routers delegate database operations to CRUD modules; SQLModel schemas drive generated TypeScript contracts; frontend services wrap APIs; React95 pages share Explorer navigation, block rendering and editor preview. Stable addresses and block/copy identities are valuable compatibility constraints, not disposable implementation details.

## Evidence and gaps

| Area | Code inspected | Finding and alpha implication |
| --- | --- | --- |
| Storage | [config.py](../../backend/app/config.py), [database.py](../../backend/app/database.py) | Paths are derived from the backend checkout; directories are created on import; engine is module-level. Add isolated data-root configuration and deliberate handle lifecycle for restore. |
| Upgrades/startup | [main.py](../../backend/app/main.py), [database.py](../../backend/app/database.py) | Startup creates tables, performs explicit legacy SQL changes, migrates icons and seeds built-ins. No explicit schema-version contract is present; archive compatibility and recovery must precede startup mutations. |
| Media | [media.py](../../backend/app/media.py), [media router](../../backend/app/routers/media.py) | Files are shared across copies, galleries and layouts, with cleanup after edits. Backup needs coordination across files and DB, not just a database download. |
| Barcodes | [ItemView](../../frontend/src/components/Explorer/explorer_pages/ItemPage/ItemView.tsx), [layouts](../../frontend/src/config/pageLayouts.ts), [barcode models](../../backend/app/db/models/barcodes.py) | Typed values persist. [Supported retail symbols](../releases/alpha-0.2/BARCODES.md#barcode-display) render below Languages by default and follow saved layouts. [Print selected entries](../releases/alpha-0.2/BARCODES.md#barcode-printing) from a standalone sheet. |
| References and shelves | [reads](../../backend/app/db/crud/reads.py), [authored blocks](../../backend/app/db/crud/authored_blocks.py), [Collection Manager](../../frontend/src/components/CollectionManager) | Filtering and saved links provide building blocks. Named shelves and incoming-link UI need persistence/query contracts. |
| Reuse and themes | [PageBlocksEditor](../../frontend/src/pages/PageEditor/PageBlocksEditor.tsx), [item layouts](../../backend/app/db/schemas/item_layouts.py) | Repeated text/gallery/link blocks and three built-in item themes exist. Reusable template/theme records and edit/delete semantics are missing. |
| Shopping/scanning | [navigation](../../frontend/src/config/navigation.tsx) | All three were placeholders at review time. [Tracker and schema 2](../releases/alpha-0.2/TRACKER.md) and [Shopping List](../releases/alpha-0.2/TRACKER.md#shopping-list) are now implemented. Barcode Scanner remains a placeholder. |
| Browser preferences | [appearance](../../frontend/src/config/appearance.ts), [table columns](../../frontend/src/config/tableColumns.ts) | Desktop settings/wallpaper and column choices are local storage, separate from collection-owned themes. Define backup boundaries visibly. |
| Language | [item fields](../../frontend/src/pages/PageEditor/PageEditorWorkspace/pageEditorFields.ts), [Help](../../frontend/src/pages/Help/helpArticles.tsx) | Item languages are catalog metadata, not application localization. UI language needs an independent mechanism and bounded translated flow. |
| Checks/onboarding | [frontend scripts](../../frontend/package.json), [backend tests](../../backend/tests), [type generator](../../frontend/scripts/generate-types.mjs), [launcher](../../launch.sh) | Existing tests cover core regressions; launcher is macOS-specific, frontend README was a starter template, and no tracked CI workflow exists. `.github` is ignored. Document portable commands now; add CI only as separately scoped work. |

## Why this order

The [six-release sequence](../../ROADMAP.md#release-sequence) keeps backup first so collectors can recover or move their data. Pre-alpha delivered the [collection and page authoring workflow](../history/PRE_ALPHA_PLAN.md#decisions-to-carry-forward). On 2026-12-21 the owner prioritized wanted tracking ahead of scanning. The proposed 0.2 release uses existing item identities for shopping and stored barcode values for display and printing.

On 2026-12-22 the owner requested a separate [Notification Center](../../ROADMAP.md#alpha-03--notification-center) release with per-item controls. Placing it in 0.3 lets reminders use the wanted searches planned for 0.2. Shelves and incoming links join reusable templates and themes in 0.4. Scanning and duplicate hints share a matching policy in 0.5. The English/Russian cataloging flow, starting guidance and final acceptance checks close alpha in 0.6.

Every original backlog item is retained or explicitly deferred in the [roadmap traceability table](../../ROADMAP.md#backlog-traceability-and-deferred-work). Right-side banners are deferred because they do not advance reliable collection management; the idea is not deleted.

## Risks to address during implementation

- Backup and restore is the largest reliability change: concurrent file cleanup, open SQLite handles, two-component replacement, and startup migrations can produce mismatched data without explicit coordination/recovery.
- Existing databases are upgraded through startup code; a new schema must preserve the completed pre-alpha fixture as well as initialize an empty collection.
- Barcode types include ISBN-10/13, ISSN, EAN-13/8, UPC-A/E and Other. Not every stored string is directly renderable. Keep text fallbacks and document supported encodings.
- A snapshot should include future collection tables automatically; new media owners must join cleanup and backup checks when templates/themes arrive.
- Frontend tests use Node's test runner and jsdom with source-loader helpers. They complement, but do not replace, actual browser/restart/print verification.

The [workflow](WORKFLOW.md) turns these risks into task readiness, verification and handoff requirements. It does not introduce a new orchestration framework or require multiple agents.
