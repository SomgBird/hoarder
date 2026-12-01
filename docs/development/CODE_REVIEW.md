# Code review and maintainability refactor

Reviewed 2026-12-01 on `hoarder-alpha-0.1`, starting at `b054c83` with a clean tree. The previous PLAN checkpoint named `9b69c09`; the intervening commit contains the planning/workflow setup. This is a single-agent review and self-review, not an independent audit. Changes remain uncommitted; VERSION remains `0.10.0-pre-alpha`.

## Scope and findings

The owner requested a project-wide code review and maintainability refactoring. Review covered the application boundaries below, with detailed inspection of persistence, request handling, editor state, shared rendering and their tests. Generated API types, dependencies and private collection data were excluded from manual rewriting. This is source review plus automated checks, not a claim of exhaustive runtime or security verification.

| Area | Assessment / action |
| --- | --- |
| Startup, configuration, upgrades and seed data | Existing import-time paths and engine lifecycle remain the first backup prerequisite. Upgrade SQL, reserved item numbers and seed idempotency already have regression coverage. No storage change in this task. |
| Models, schemas, lookups and CRUD | Existing separation is useful. Retained partial-update semantics, nullable ownership/language flags, explicit reference creation, copy receipts, authored block IDs and transaction/cleanup order. |
| HTTP and uploads | Item routes mixed catalog queries, multipart copy writes and cover/icon handling. Split by those responsibilities, with shared bounded upload reading and one composed public router. |
| Media | Reviewed validation/re-encoding, path canonicalization, generated-versus-imported files, shared ownership and cleanup locking. Kept the cohesive lifecycle module together: its 242 lines do not justify a mechanical split of tightly related safety logic. |
| API services and generated contracts | Existing service/error boundary is clear. Generated contract check passes after route extraction; no wire schema or endpoint change. |
| Item editor | Field definitions mixed presentation with API conversion; the workspace mixed state, retries and JSX. Separated these responsibilities while retaining mounted tabs, reference context, save checkpoints and layout handling. |
| Copies, articles, custom pages and layouts | Retained existing purpose-specific editors and shared block/gallery rendering. Reviewed retry identities, link validation, keyboard ordering, image references and unchanged-field handling. |
| Collection browsing and Explorer | Reviewed pagination/filter request keys, cancellation, stable addresses, menus, shared read-only item rendering and saved layouts. Existing components already have useful boundaries. |
| Appearance, media viewer, Help and navigation | Reviewed local-storage fallbacks, wallpaper cancellation, modal focus/keyboard handling, route composition and contextual Help. No visual/style change. |
| Tests and tooling | Reused the standard TS/TSX loader for credit tests; added a cross-tab failed-save regression. Existing suites cover fresh/legacy collections and reopen behavior. Build still reports a large main chunk; no dependency or bundling rewrite attempted. |

## Refactors completed

- [PageEditorWorkspace](../../frontend/src/pages/PageEditor/PageEditorWorkspace/PageEditorWorkspace.tsx) composes the window and panels. [useItemEditor](../../frontend/src/pages/PageEditor/PageEditorWorkspace/useItemEditor.ts) owns draft/save state, and [ItemMetadataPanels](../../frontend/src/pages/PageEditor/PageEditorWorkspace/ItemMetadataPanels.tsx) owns the General/Catalog/Languages/Credits presentation. The former 266-line component is now 94 lines.
- [pageEditorFields](../../frontend/src/pages/PageEditor/PageEditorWorkspace/pageEditorFields.ts) contains field definitions only. [itemForm](../../frontend/src/pages/PageEditor/PageEditorWorkspace/itemForm.ts) owns conversion, validation and create/PATCH payloads. The original 311-line mixed module is now a 79-line descriptor module and a separate conversion module.
- [items](../../backend/app/routers/items.py) composes [item_copies](../../backend/app/routers/item_copies.py) and [item_images](../../backend/app/routers/item_images.py); both reuse [uploads](../../backend/app/routers/uploads.py). Callers can still mount `items.router` once. CRUD, image ownership, routes, methods and response contracts remain intact.
- Updated developer guides and moved test patch targets to the owning modules. Credit tests now use the shared loader instead of manually transpiling source and substituting aliases.
- Added a regression that changes title, subtype data, barcode and display language across tabs, fails the first save, verifies the draft remains visible, and checks that retry sends the identical partial update without unrelated credits, layout or images.

## Remaining findings

These are pre-existing behavior gaps identified by source inspection; they were not introduced or claimed fixed by the structural refactor.

1. **P2 — A lost item-create response can produce a duplicate on retry.** [saveNewItem](../../frontend/src/pages/PageEditor/PageEditorWorkspace/saveNewItem.ts) can reuse a created item only after receiving its ID. [ItemCreate](../../backend/app/db/schemas/items.py) has no request token, and [create_item](../../backend/app/db/crud/items.py) allocates a new number for every POST. If commit succeeds but the response is lost, pressing Create again repeats the insert. Add an explicit item submission identity with durable receipts and a lost-response regression in a focused persistence change; do not deduplicate intentionally distinct editions by title or barcode. Existing copy/article/custom-page retry contracts should be preserved.
2. **P2 — Global navigation can discard unsaved editor drafts.** [NavBar](../../frontend/src/components/NavBar/NavBar.tsx) navigates directly; [PageEditor](../../frontend/src/pages/PageEditor/PageEditor.tsx) holds drafts only in mounted components. [CopyEditor](../../frontend/src/pages/CopyEditor/CopyEditor.tsx) guards its own item switching/close flow, but it does not cover leaving through the global navigation or browser reload. Editing a title/introduction/copy and selecting Settings unmounts that draft. A shared dirty/busy navigation policy needs an explicit follow-up, including discard/keep-editing, history and reload checks. In-panel retry preservation is tested and is a different guarantee.
3. **P3 — Reproducibility and verification tooling remain limited.** Backend dependencies use version ranges without a lock; no tracked CI pipeline exists; the launcher is macOS-specific. The current environment emits a Starlette/httpx deprecation warning, and the production build warns about a roughly 576 kB main JS chunk. These are follow-up tooling/performance concerns, not failing checks or reasons to change dependencies during a behavior-preserving refactor.

Backup/restore remains planned under [PLAN](../../PLAN.md) and the [backup specification](../specs/BACKUP_RESTORE.md). The storage lifecycle, compatibility and recovery design should be handled there, not inferred from the route split.

## Verification actually performed

Environment: Windows PowerShell; backend `.venv/Scripts/python.exe` reports Python 3.14.7; Node 24.21.0; npm 11.19.0. Use `npm.cmd` here because the PowerShell execution policy blocks `npm.ps1`. No global installation was performed.

| Check | Result |
| --- | --- |
| Baseline backend: from `backend`, `.venv/Scripts/python.exe -m unittest discover -s tests` | 81 tests: 80 passed, one Windows symlink privilege skip. |
| Baseline frontend: from `frontend`, `npm.cmd test` | 144 passed. |
| Backend after route extraction: same unittest command | 81 tests: 80 passed, the same symlink skip. Includes existing fresh/legacy/reopen, shared-image, upload-failure and receipt regressions. |
| Frontend final: `npm.cmd test` | 145 passed, including the added cross-tab retry case. |
| Frontend final: `npm.cmd run lint` | Passed. |
| Frontend: `npm.cmd run build` | Passed TypeScript and production build; existing chunk-size warning recorded above. No application-source changes after this build. |
| API: set `PYTHON` to the backend interpreter, then `npm.cmd run check:types` | Passed; generated types unchanged. No schema change requiring regeneration. |
| Refactor self-review | Inspected moved code and diff; AST comparison confirms all 15 backend endpoint/helper functions match HEAD apart from the shared reader rename. No database migration, CSS change or generated-type edit. |
| Documentation/whitespace | 58 local links/fragments across all five changed Markdown files passed. `git diff --check` passed; new source/document files also checked for trailing whitespace and final newlines. |
| Intermediate test-loader change | First attempt used a static import before loader registration and failed alias resolution. Changed to the established dynamic-import pattern; the complete 145-test suite then passed. |
| Actual browser, desktop/390 px, keyboard/Help smoke and browser restart | **Skipped:** both CUA and the computer-use skill's `sky.list_apps()` failed with native pipe unavailable (`os error 2`). An optional Playwright import also failed. No disposable browser server was started; no claim of visual equivalence or browser restart verification. Existing DOM keyboard/Help/retry tests passed. |

The owner's DB/media were not seeded, restored or used for walkthroughs. Automated tests used their existing disposable fixtures. No commit, merge, push or release was performed.

Next verification action: restore browser automation, open the refactored editor against a disposable checkout/collection, exercise all tabs and retry/cancel, check keyboard and Help at desktop/390 px, then restart and reopen the same item. Carry the two P2 findings into focused follow-up tasks.
