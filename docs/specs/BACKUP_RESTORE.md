# Alpha 0.1 backup and restore contract

Status: proposed implementation design, 2026-12-01. The owner's required behavior is three export scopes (full, media, DB), one archive/file per export, and restore from a chosen backup through the app. Everything else here is a planning default to refine in [PLAN](../../PLAN.md), not shipped functionality.

## User journey and scope

Proposed entry: **Collection → Backup and restore** with contextual Help. Export offers three radio choices and one Download action. Restore accepts a local backup file, validates it, shows a preview, then requires a separate **Restore** confirmation describing replacement. The UI reports progress/busy state, cancellation availability, success and actionable errors. It never asks users to copy files on the server manually.

| Mode in manifest | Included in one ZIP | Restore effect |
| --- | --- | --- |
| `full` | `manifest.json`, `collection.db`, `media/…` | Replace DB and managed media as one recoverable operation |
| `database` | `manifest.json`, `collection.db` | Replace DB; retain current media |
| `media` | `manifest.json`, `media/…` | Replace managed media; retain current DB |

An empty media set is valid. DB export includes the entire collection database: references, reserved numbers, retry IDs, copies, articles, franchises, custom pages and item layouts, plus future collection tables. Media export includes managed persistent files (including originals, icons and nested legacy media), not just files currently referenced. Document exclusions for staging files and links; do not silently omit persistent content. Never recurse into backup/recovery output.

Full means all server collection data. Browser wallpaper, desktop theme, swatches and table columns are outside the proposed scope because they are browser-local. The UI/Help must say this. Per-item themes/layouts belong to the DB and are included. Raw `.db` imports, arbitrary ZIPs, selective item imports, merging, encryption, scheduling and cloud destinations are deferred; a DB-only backup is still one self-describing ZIP.

## Archive v1 proposal

Use a portable filename such as `hoarder-full-2026-12-01T120000Z.zip`. The internal paths are relative with `/` separators and do not contain host paths. No companion file is needed.

The UTF-8 manifest contains:

- `format`: `hoarder-backup`; `format_version`: `1`; `mode`: `full`, `database` or `media`.
- `created_at`: UTC timestamp; `app_version`: informational producer version.
- `database_schema_version`: explicit compatibility identifier when a DB is included. The current project has no formal schema version; define this before implementing imports. Do not use the app version alone to infer compatibility.
- `files`: exact payload member paths, uncompressed byte sizes and SHA-256 hashes. The manifest does not include a self-hash.
- For partial-restore diagnostics, define a media inventory/reference summary sufficient to compare archived media against the staged/current DB. DB-only may include media path/hash metadata without including media bytes. This metadata does not make it a media backup.

Before accepting v1, define required/optional fields, numeric bounds, unknown-field handling, duplicate member rules and explicit maximum upload/uncompressed bytes, file count and compression ratio. Limits must be configurable, enforced during streaming/extraction and described in Help. Do not buffer an unbounded collection or archive in memory. Stream download from a completed temporary snapshot and clean abandoned uploads/exports.

## Consistent export

1. Select the configured data root. Keep staging/recovery outside the exported media tree.
2. Acquire coordinated access covering all DB writers, image upload/replace/delete, shared-image cleanup and startup changes. Drain in-flight writers; new writes receive a clear retryable busy result. A frontend disabled button alone does not coordinate storage.
3. Snapshot SQLite using a consistent database backup mechanism, not a raw copy of a live DB or its WAL files. Copy the selected media into staging while the snapshot boundary is protected. Check integrity and referenced-file availability; report a missing referenced original rather than silently claiming a complete full backup.
4. Release the write barrier once the immutable snapshot is complete. Generate hashes and archive from staging, then return the completed file. Allow reads during snapshotting only if consistent; minimize write downtime.
5. On failure, leave the source untouched, clean temporary output and return an actionable error. A failed download must never change the collection.

The current app is local and has a module-level engine; define the supported process model. An in-process lock is insufficient if multiple workers or another server can write the same data root. Enforce exclusive ownership or use cross-process coordination; document and test it. Include direct seed/maintenance commands in the policy.

## Validate, preview, confirm, apply

**Validate in staging:** inspect without writing to active paths. Reject traversal/absolute/drive/UNC paths, `..`, symlinks/hardlinks, Windows alternate data streams, case-colliding or duplicate members, unexpected top-level content, encrypted/unsupported archives, missing members, size/hash mismatches and decompression-limit violations. Resolve every output beneath staging and reject anything escaping it. An archive cannot select the live filesystem destination.

Validate DB integrity, foreign keys, expected schema and supported migrations on a staged copy. Reject newer/unknown formats before mutation. If upgrading a supported older snapshot, upgrade its staged DB/media together and revalidate; startup migrations and seeding must not silently change only part of a restored generation. Imported databases are untrusted input, not instructions to execute arbitrary migrations from the archive.

**Preview:** show scope, producer/time, counts/sizes, compatibility, components to replace, components to retain and media-reference diagnostics. A partial backup is not automatically compatible just because filenames match. Compare available path/hash metadata and report missing or conflicting bytes and files that replacement will remove. DB-only on an empty destination may have missing photos; media-only on an empty DB does not create items. The collector can cancel, choose a matching backup or explicitly proceed with clearly explained partial limitations. Do not auto-delete records or rewrite references to hide mismatches.

**Bind confirmation:** use a short-lived server-owned staging token bound to the validated archive, scope and collection generation. Do not accept arbitrary server paths from the client. Recheck destination changes before applying; if the collection changed after preview, invalidate/recompute the effects and request confirmation for the new preview. Handle expired tokens, duplicate submissions and lost responses without repeating a completed restore. Staged archives expire and are cleaned.

**Apply:** after confirmation, enter maintenance mode and drain active sessions. Cover reads/static-media requests as well as writes while replacing components, so clients cannot observe a new DB with old media or vice versa. Close/dispose database handles as necessary, including Windows locks. Retain a complete recoverable checkpoint of current DB/media, then switch only the components promised by the mode. Preserve retained-component bytes for partial restore. Refresh backend handles and caches only after validation succeeds.

Two filesystem renames are not an atomic DB/media transaction. Implement a durable restore journal or equivalent generation-switch design, with recovery before normal startup migration/seeding/serving. On failure or restart during application, recover the prior complete generation (or finish a fully committed new one), never a mixture. Keep checkpoint data until the success and recovery policy permits removal; define retention/cleanup and disk-space checks before implementation.

**Finish:** report success with restored scope. Invalidate stale frontend item lists, Explorer pages, media thumbnails and editor data; prevent stale drafts from writing over restored records. Before applying, warn about unsaved editors and offer to cancel; never silently discard them. A disconnected browser must be able to find the operation's final status after reconnecting.

## Implementation map and open design work

Existing touch points: [config](../../backend/app/config.py), [database](../../backend/app/database.py), [lifespan](../../backend/app/main.py), [media lifecycle](../../backend/app/media.py), [routers](../../backend/app/routers), [navigation](../../frontend/src/config/navigation.tsx), [service client](../../frontend/src/services/client.ts), [Help](../../frontend/src/pages/Help/helpArticles.tsx).

Proposed new modules: a storage/maintenance service, backup archive/validation service, backup router/schemas, a frontend backup service and screen. HTTP handlers should not own archive/recovery logic. Existing `request<T>` assumes JSON responses; add explicit binary download/upload handling without breaking normal JSON calls. Generate TypeScript contracts from OpenAPI after contract edits.

Slice 1 must settle and record: data-root configuration name; schema version/upgrade policy; archive resource limits; supported worker/process model; operation status/idempotency contract; durable recovery layout; checkpoint retention; partial-restore diagnostics and acknowledgment. Prefer the simplest design that satisfies the checks. These are implementation decisions, not grounds to re-ask permission for the already requested feature.

## Required verification matrix

| Case | Evidence required |
| --- | --- |
| Empty full/DB/media exports | Valid single file; empty scope restores correctly |
| Full populated → empty | Same IDs/retired numbers, fields, blocks/order, links and media hashes after restart |
| Full populated → populated | Old-only data/media removed as previewed; restored collection complete |
| DB-only → populated | DB restored, all destination media bytes retained; mismatch preview accurate |
| Media-only → populated | Media restored, destination DB bytes retained; missing/conflicting references previewed |
| Each partial → empty component | Scope explained; no invented items/files; explicit mismatch acknowledgment |
| Pre-alpha fixture | Staged upgrade and reopen preserve original records/media and add compatible defaults |
| Corrupt/incompatible/malicious archive | No active data change; clear validation error |
| Cancel/stale preview/retry/lost response | No mutation before confirmation; no repeated application |
| Concurrent edit/upload/delete/cleanup | Consistent export; writes cannot cross restore generation boundary |
| Disk full/permission error/open file | No partial publication; old collection recoverable |
| Crash at each application boundary | Recovery before startup mutations; complete old or committed new generation |
| UI restart/refresh | No stale edits; original links/photos reopen; keyboard/390 px/Help pass |

Use fresh and upgraded disposable data roots, not the owner's collection. Record before/after API snapshots and file hashes, operation status, exact revision and any skipped checks in the [release evidence template](../development/RELEASE_TEMPLATE.md).
