# Current plan and handoff

**Alpha 0.1 · Backup and restore · In progress · feature implemented**

Read the [alpha roadmap](ROADMAP.md), [project review](docs/development/PROJECT_REVIEW.md), [agent workflow](docs/development/WORKFLOW.md) and [backup specification](docs/specs/BACKUP_RESTORE.md). Completed pre-alpha history is [archived](docs/history/PRE_ALPHA_PLAN.md). This file holds the active release and current handoff.

On 2026-12-21 the owner asked for five or six releases with wanted tracking earlier and scanning later. The proposed [six-release sequence](ROADMAP.md#release-sequence) puts wanted tracking, shopping and barcode display and printing in 0.2. Scanning and duplicate hints move to 0.5.

## Active release task — Protect and restore a collection

**Collector action:** open Backup and restore, choose Full collection, Media only or Database only, download one archive; later select an archive in the app, review its scope and confirm restoration.

**After reopening:** full restore shows original items, copies, articles, franchise introductions, exhibits, layouts, themes, links and media at the same addresses. Partial restore changes only its documented component, with missing media disclosed before confirmation.

**Authority:** the owner requested this roadmap and future-agent files on 2026-12-01, including all backup scopes and chosen-file restore. The implementation uses versioned ZIPs and replacement by scope. Browser preferences stay local.

**Existing support:** `backend/app/config.py` centralizes DB/media paths; `database.py` creates tables/upgrades legacy collections; `media.py` stores and cleans shared images. Stable item/copy numbers and authored block IDs already exist. Routers, services, React95 navigation and contextual Help provide extension points.

**Remaining gap** — Complete the cross-installation exhibit walkthrough and Windows recovery checks before release. See [verification notes](docs/releases/alpha-0.1/README.md).

## Implementation slices

1. [Storage](backend/app/storage.py) coordinates startup, CLI ownership, ordinary requests and maintenance under an optional absolute `HOARDER_DATA_DIR`.
2. [Backups](backend/app/backup/service.py) create bounded snapshots, validate a selected archive, preview media differences and confirm a staged replacement. [Recovery](backend/app/backup/recovery.py) runs before startup changes.
3. [Backup and restore](frontend/src/pages/Backup/Backup.tsx) offers all three scopes, contextual Help, cancellation, review and reload after confirmation.
4. Finish release verification without changing VERSION until all required checks pass.

## Acceptance checks

- [x] Each scope downloads one self-contained versioned archive matching its manifest.
- [ ] Full restore to an empty collection preserves identities, managed media and original links/layouts after restart.
- [x] Populated restore replaces only previewed components: DB-only retains media bytes; media-only retains DB bytes after restore (ordinary later app writes excluded).
- [x] Partial restore reports unresolved references/conflicts before application; user can cancel or explicitly accept documented limitations.
- [ ] Invalid/incompatible/oversized/corrupt archives fail before mutation; interrupted application recovers the previous complete collection after restart.
- [ ] Coordinated access prevents mixed DB/media generations during replacement and inconsistent exports during upload/delete/cleanup.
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
| Date/branch | 2026-12-21 on `hoarder-alpha-0.1` based on `d17c37f` (Page Editor picker). Started clean. |
| Outcome/tree | Owner requested the first feature of this version. This commit includes storage, backups, API contract, UI, Help, tests and docs. The owner authorized commit and push to `origin/hoarder-alpha-0.1`. VERSION stays `0.10.0-pre-alpha`. |
| Validation | Backend `python -m unittest discover -s tests` (92 passed). Frontend `npm test` (158 passed), lint, TypeScript, build, type generation and drift check passed. Vite warned about a 582 kB chunk. [Evidence and limitations](docs/releases/alpha-0.1/README.md). |
| Walkthrough | Temporary collection, Chrome at 1200 and 390 px. All three modes, keyboard, Help, editor warning and cancellation passed. After restart the restored item and photo matched the saved data. |
| Open issues | Actual Windows locks and abrupt process loss remain unverified. The [prior review](docs/development/CODE_REVIEW.md#remaining-findings) still applies to unrelated navigation and manual create retries. |
| Next action | Restore a full upgraded pre-alpha exhibit into a second disposable installation and compare all original addresses, layouts and media hashes after restart. |

At release completion, finish the evidence, replace this card with the [task template](docs/development/TASK_TEMPLATE.md) and expand alpha 0.2 starting with wanted tracking.
