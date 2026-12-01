# Current plan and handoff

**Alpha 0.1 · Backup and restore · Planned, not implemented**

Read the [alpha roadmap](ROADMAP.md), [project review](docs/development/PROJECT_REVIEW.md), [agent workflow](docs/development/WORKFLOW.md) and [backup specification](docs/specs/BACKUP_RESTORE.md). Completed pre-alpha history is [archived](docs/history/PRE_ALPHA_PLAN.md). This file holds the active release and current handoff.

## Current maintenance task — Review and simplify existing code

- **Status:** Refactors implemented and automated checks passed; browser verification unavailable. Requested by the owner on 2026-12-01. Full findings and evidence: [code review](docs/development/CODE_REVIEW.md).
- **Collector action / after reopening:** continue editing and browsing the same collection, retaining catalog values, stable addresses, copy numbers, block IDs, shared images and layouts.
- **Existing support:** modular CRUD/services and regression suites. Baseline at `b054c83`: 80 backend tests passed, one Windows symlink skip; 144 frontend tests passed.
- **First gap:** the item editor combines form conversion, draft/save state and panel rendering; item routes combine catalog, copy attachments and image uploads.
- **Implemented scope:** separated form conversion, draft/save state and metadata panels; composed catalog/copy/image routers and shared upload reading; simplified a test loader; added cross-tab retry coverage. Wire/storage contracts and VERSION unchanged.
- **Acceptance:** backend 80 passed / one skip; frontend 145 passed; lint/build/API check passed. Disposable browser walkthrough skipped because the native computer-use pipe is unavailable. Review records the existing item-create retry and global-navigation draft-loss gaps.

## Planned release task — Protect and restore a collection

**Collector action:** open Backup and restore, choose Full collection, Media only or Database only, download one archive; later select an archive in the app, review its scope and confirm restoration.

**After reopening:** full restore shows original items, copies, articles, franchise introductions, exhibits, layouts, themes, links and media at the same addresses. Partial restore changes only its documented component, with missing media disclosed before confirmation.

**Authority:** the owner requested this roadmap and future-agent files on 2026-12-01, including all backup scopes and chosen-file restore. Backup-first order, ZIP, replacement semantics and browser-preference exclusions are proposed defaults. The planning baseline changed documentation only; the subsequent maintenance request is recorded above. A backup implementation request can use this card without reopening the entire roadmap discussion.

**Existing support:** `backend/app/config.py` centralizes DB/media paths; `database.py` creates tables/upgrades legacy collections; `media.py` stores and cleans shared images. Stable item/copy numbers and authored block IDs already exist. Routers, services, React95 navigation and contextual Help provide extension points.

**First missing piece:** an isolated configurable data root and coordinated lifecycle for database/media writes, snapshots and replacement. Account for module-level paths/engine and startup migration/seeding before replacing files.

## Implementation slices

Complete sequentially; export alone does not complete the release.

1. **Storage and contract foundation.** Inventory writers, reads during replacement and startup work. Add a data-root override preserving the default. Establish schema/format compatibility and maintenance/recovery design. Finalize limits and partial-restore preview fields in the backup spec. Test isolated startup and upgrade without personal data.
2. **Snapshot exports.** Implement bounded consistent full/media/DB archives, manifest and downloads. Cover empty/populated collections, shared media, Unicode paths, errors and writes racing export.
3. **Validated restore.** Implement staging, inspection, explicit confirmation, replacement and durable recovery. Cover invalid input, stale/expired previews, cancellation, crashes, Windows locks and partial mismatches. Preview never modifies active data.
4. **App workflow.** Add navigation/screen, mode choices, download/upload state, effect summary, confirmation, refresh and Help. Protect unsaved editors; retain draft input on recoverable errors before application.
5. **Release evidence.** Exercise all scopes in the app with disposable collections, restart and compare IDs/data/media hashes, run checks, record evidence and advance to alpha 0.2.

## Acceptance checks

- [ ] Each scope downloads one self-contained versioned archive matching its manifest.
- [ ] Full restore to an empty collection preserves identities, managed media and original links/layouts after restart.
- [ ] Populated restore replaces only previewed components: DB-only retains media bytes; media-only retains DB bytes after restore (ordinary later app writes excluded).
- [ ] Partial restore reports unresolved references/conflicts before application; user can cancel or explicitly accept documented limitations.
- [ ] Invalid/incompatible/oversized/corrupt archives fail before mutation; interrupted application recovers the previous complete collection after restart.
- [ ] Coordinated access prevents mixed DB/media generations during replacement and inconsistent exports during upload/delete/cleanup.
- [ ] Fresh and upgraded pre-alpha fixtures retain retired numbers, shared media and stable block IDs.
- [ ] Keyboard, desktop/390 px, actionable errors/Help and unsaved-editor protection pass.
- [ ] Backend/frontend tests, lint, production build and API types pass; commands/revision/skip reasons and app evidence are saved under `docs/releases/alpha-0.1/`.

## Decisions and invariants to carry forward

- Preserve React95 and read-only Explorer item pages; use Page Editor/Copy Editor for editing.
- Preserve reserved item/copy numbers, retry identities, block IDs and collection addresses.
- Copies imply ownership; otherwise keep the stored flag, including unset. Keep images while any supported owner references them.
- Keep six built-in layout sections exactly once with saved order/theme. Render barcodes inside the existing section.
- Retain the owner's disabled-control visibility decision. Marketplace work follows collection reliability and authoring improvements.
- Browser preferences and collection-owned layouts/themes have different persistence boundaries; explain backup scope.
- Historical rationale remains in [pre-alpha decisions](docs/history/PRE_ALPHA_PLAN.md#decisions-to-carry-forward); carry it forward when replacing this card.

## Session handoff

| Field | Current checkpoint |
| --- | --- |
| Date/branch | 2026-12-01; `hoarder-alpha-0.1`; HEAD `b054c83`. Tree initially clean; previous handoff's `9b69c09` preceded the planning/workflow commit. |
| Outcome/tree | Uncommitted maintainability refactors in item-editor modules and item routers, updated test imports/patch targets, one new cross-tab regression, developer guides and [review evidence](docs/development/CODE_REVIEW.md). No unrelated edits were present. |
| Version/publication | `0.10.0-pre-alpha`; no alpha release, commit, merge or push. |
| Validation this session | Backend: 81 tests (80 passed, one Windows symlink privilege skip). Frontend: 145 passed; lint, production build and API type check passed. Local documentation links/fragments and `git diff --check` checked. Browser/desktop/narrow/restart walkthrough unavailable; see review for exact failures and warnings. |
| Historical evidence | Prior full visual/fresh/upgraded release walkthrough: [pre-alpha 0.10](docs/releases/0.10/README.md). Not repeated as a browser walkthrough here. |
| Environment | Backend `.venv/Scripts/python.exe`: Python 3.14.7. Node 24.21.0 / npm 11.19.0. Use `npm.cmd` in this PowerShell environment and set `PYTHON` to the backend interpreter for API checks. |
| Open issues | Review's two P2 follow-ups: lost item-create response can duplicate an item; global navigation can discard drafts. Native UI helper unavailable. Backup design still proposed and unimplemented. |
| Next action | Run the refactored editor's disposable desktop/390 px, keyboard/Help and restart walkthrough once browser automation is available; then resume the backup storage-foundation slice. |

At release completion, put evidence in its release folder, replace this card with the [task template](docs/development/TASK_TEMPLATE.md), and expand alpha 0.2 after backup acceptance passes.
