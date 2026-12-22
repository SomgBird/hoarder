# Current plan and handoff

**Alpha 0.1 · Backup and restore · In progress · feature implemented**

Read the [alpha roadmap](ROADMAP.md), [project review](docs/development/PROJECT_REVIEW.md), [agent workflow](docs/development/WORKFLOW.md) and [backup specification](docs/specs/BACKUP_RESTORE.md). Completed pre-alpha history is [archived](docs/history/PRE_ALPHA_PLAN.md). This file holds the active release and current handoff.

On 2026-12-22 the owner requested a dedicated Notification Center release with per-item controls. The proposed [six-release sequence](ROADMAP.md#release-sequence) keeps wanted tracking, shopping and barcode printing in 0.2. [Notification Center](ROADMAP.md#alpha-03--notification-center) follows in 0.3 so reminders can use saved searches. Shelves and incoming links join page tools in 0.4. Scanning and duplicate hints remain in 0.5.

## Active release task — Protect and restore a collection

**Collector action:** open Backup and restore, choose Full collection, Media only or Database only, download one archive; later select an archive in the app, review its scope and confirm restoration.

**After reopening:** full restore shows original items, copies, articles, franchise introductions, exhibits, layouts, themes, links and media at the same addresses. Partial restore changes only its documented component, with missing media disclosed before confirmation.

**Authority:** the owner requested this roadmap and future-agent files on 2026-12-01, including all backup scopes and chosen-file restore. The implementation uses versioned ZIPs and replacement by scope. Browser preferences stay local.

On 2026-12-22 the owner requested the roadmap's recovery checkpoint. The existing installer could replace the database before saving the media. The implemented default is to verify a complete copy before the first live move for every scope. This requires room for the current collection alongside staging.

**Existing support:** `backend/app/config.py` centralizes DB/media paths; `database.py` creates tables/upgrades legacy collections; `media.py` stores and cleans shared images. Stable item/copy numbers and authored block IDs already exist. Routers, services, React95 navigation and contextual Help provide extension points.

**Remaining gap** — Verify Windows file locking and recovery on the target filesystem before release. The upgraded exhibit transfer and interrupted restore checks passed on macOS. See [verification notes](docs/releases/alpha-0.1/README.md).

## Implementation slices

1. [Storage](backend/app/storage.py) coordinates startup, CLI ownership, ordinary requests and maintenance under an optional absolute `HOARDER_DATA_DIR`.
2. [Backups](backend/app/backup/service.py) create bounded snapshots, validate a selected archive, preview media differences and confirm a staged replacement. [Recovery](backend/app/backup/recovery.py) runs before startup changes.
3. [Backup and restore](frontend/src/pages/Backup/Backup.tsx) offers all three scopes, contextual Help, cancellation, review and reload after confirmation.
4. The [status check](docs/specs/BACKUP_RESTORE.md#checking-an-interrupted-restore) reports the outcome for the pending restore in this tab. A disconnected collector can retry the check without submitting a second restore.
5. Finish Windows verification without changing VERSION until all required checks pass.

## Acceptance checks

- [x] Each scope downloads one self-contained versioned archive matching its manifest.
- [x] Full restore to an empty collection preserves identities, managed media and original links/layouts after restart.
- [x] Populated restore replaces only previewed components: DB-only retains media bytes; media-only retains DB bytes after restore (ordinary later app writes excluded).
- [x] Partial restore reports unresolved references/conflicts before application; user can cancel or explicitly accept documented limitations.
- [x] Invalid/incompatible/oversized/corrupt archives fail before mutation. Interrupted installation on macOS recovers the original pair before commit and the restored pair after commit.
- [x] Every scope verifies an independent DB and media checkpoint before replacement. Insufficient space or a failed copy leaves the collection unchanged.
- [x] A lost confirmation can be checked by token after reconnecting. A failed rollback requires restart and preserves the previous success receipt.
- [ ] Repeat interruption checks on Windows and verify locked database recovery and retry.
- [x] Coordinated access prevents mixed DB/media generations during replacement and inconsistent exports during upload/delete/cleanup.
- [x] Fresh and upgraded pre-alpha fixtures retain retired numbers, shared media and stable block IDs.
- [x] Keyboard, desktop/390 px, actionable errors/Help and unsaved-editor protection pass.
- [x] Backend/frontend tests, lint, production build and API types pass; commands/revision/skip reasons and app evidence are saved under `docs/releases/alpha-0.1/`.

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
| Date/branch | 2026-12-22 on `hoarder-alpha-0.1`, based on `2fd0096`. Started clean. |
| Outcome/tree | This local commit updates ROADMAP, PLAN and the project review for the proposed Alpha 0.3 Notification Center. No push requested. VERSION stays `0.10.0-pre-alpha`. |
| Validation | Checked local links and fragments, release mapping and `git diff --check`. Product tests were not rerun for documentation changes. |
| Previous verification | [Restore checkpoint evidence](docs/releases/alpha-0.1/README.md#restore-checkpoint-verification) records 97 backend passes, one Windows-only skip, unchanged API types and 14 process exits. |
| Walkthrough | A disposable FastAPI full restore verified the prior DB and photo checkpoint, then the restored item, media hash, receipt and cleanup after restart. [Earlier exhibit and browser checks](docs/releases/alpha-0.1/README.md#exhibit-transfer-and-recovery) remain recorded separately. |
| Open issues | Windows recovery remains unverified. Closing the tab can lose its pending token. The [prior review](docs/development/CODE_REVIEW.md#remaining-findings) still applies to unrelated navigation and manual create retries. |
| Next action | Run the [Windows backup tests](docs/releases/alpha-0.1/README.md#still-open-for-release) against a disposable root and record the results. |

At release completion, finish the evidence, replace this card with the [task template](docs/development/TASK_TEMPLATE.md) and expand alpha 0.2 starting with wanted tracking.
