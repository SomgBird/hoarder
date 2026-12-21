# Current plan and handoff

**Alpha 0.1 · Backup and restore · Planned, not implemented**

Read the [alpha roadmap](ROADMAP.md), [project review](docs/development/PROJECT_REVIEW.md), [agent workflow](docs/development/WORKFLOW.md) and [backup specification](docs/specs/BACKUP_RESTORE.md). Completed pre-alpha history is [archived](docs/history/PRE_ALPHA_PLAN.md). This file holds the active release and current handoff.

On 2026-12-21 the owner asked for five or six releases with wanted tracking earlier and scanning later. The proposed [six-release sequence](ROADMAP.md#release-sequence) puts wanted tracking, shopping and barcode display and printing in 0.2. Scanning and duplicate hints move to 0.5.

## Planned release task — Protect and restore a collection

**Collector action:** open Backup and restore, choose Full collection, Media only or Database only, download one archive; later select an archive in the app, review its scope and confirm restoration.

**After reopening:** full restore shows original items, copies, articles, franchise introductions, exhibits, layouts, themes, links and media at the same addresses. Partial restore changes only its documented component, with missing media disclosed before confirmation.

**Authority:** the owner requested this roadmap and future-agent files on 2026-12-01, including all backup scopes and chosen-file restore. Backup-first order, ZIP, replacement semantics and browser-preference exclusions are proposed defaults.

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
- Retain the owner's disabled-control visibility decision.
- Browser preferences and collection-owned layouts/themes have different persistence boundaries; explain backup scope.
- Historical rationale remains in [pre-alpha decisions](docs/history/PRE_ALPHA_PLAN.md#decisions-to-carry-forward); carry it forward when replacing this card.

## Session handoff

| Field | Current checkpoint |
| --- | --- |
| Date/branch | 2026-12-21 on `hoarder-alpha-0.1` at `78ca2bf`. The tree was clean and included the completed [coding audit](docs/development/CODING_AUDIT.md#resolution-and-verification). |
| Outcome/tree | Uncommitted planning changes in ROADMAP.md, PLAN.md and the project review. All nine former milestones are covered by six releases, including final acceptance in 0.6. |
| Version/publication | `0.10.0-pre-alpha` unchanged. No release, commit, merge or push. |
| Validation | Checked local links and fragments, release numbering, backlog coverage, retained acceptance checks and `git diff --check`. Product tests were not run for this documentation change. |
| Open issues | The [prior review](docs/development/CODE_REVIEW.md#remaining-findings) still applies to manual retries after lost create responses and global navigation discarding drafts. Backup remains planned. |
| Next action | Resume the backup storage-foundation slice with isolated data-root and startup lifecycle design. |

At release completion, put evidence in its release folder, replace this card with the [task template](docs/development/TASK_TEMPLATE.md), and expand alpha 0.2 starting with wanted tracking after backup acceptance passes.
