# Alpha 0.1 backup and restore contract

The owner requires three scopes, one archive per export and restore from a chosen backup in the app. Alpha 0.1 implements the following v1 defaults. [Release evidence](../releases/alpha-0.1/README.md) records verified behavior and test limits.

## User journey and scope

Open **Collection → Backup and restore** and use the question mark for contextual Help. Export offers three radio choices and one Download action. Restore accepts a local backup file, validates it, shows a preview, then requires a separate **Restore** confirmation describing replacement. The UI reports progress/busy state, cancellation availability, success and actionable errors. It never asks users to copy files on the server manually.

| Mode in manifest | Included in one ZIP | Restore effect |
| --- | --- | --- |
| `full` | `manifest.json`, `collection.db`, `media/…` | Replace DB and managed media as one recoverable operation |
| `database` | `manifest.json`, `collection.db` | Replace DB; retain current media |
| `media` | `manifest.json`, `media/…` | Replace managed media; retain current DB |

An empty media set is valid. DB export includes the entire collection database: references, reserved numbers, retry IDs, copies, articles, franchises, custom pages and item layouts, plus future collection tables. Media export includes managed persistent files (including originals, icons and nested legacy media), not just files currently referenced. Generated upload scratch names in covers, icons and copies are skipped. Links, special files and nonportable filenames block backup. Recovery data stays outside media.

Full means all server collection data. Browser wallpaper, desktop theme, swatches and table columns are outside the scope because they are browser-local. The UI/Help must say this. Per-item themes/layouts belong to the DB and are included. Raw `.db` imports, arbitrary ZIPs, selective item imports, merging, encryption, scheduling and cloud destinations are deferred; a DB-only backup is still one self-describing ZIP.

## Archive v1

Use a portable filename such as `hoarder-full-2026-12-01T120000Z.zip`. The internal paths are relative with `/` separators and do not contain host paths. No companion file is needed.

The UTF-8 manifest contains:

- `format`: `hoarder-backup`; `format_version`: `1`; `mode`: `full`, `database` or `media`.
- `created_at`: UTC timestamp; `app_version`: informational producer version.
- `database_schema_version`: the SQLite schema version for full and database-only backups, or null for media only. See the [conversion map](CATALOG_DATABASE.md#conversion-map) for current and historical schemas.
- `files`: exact payload member paths, uncompressed byte sizes and SHA-256 hashes. The manifest does not include a self-hash.
- `references` maps each referenced media member path to its SHA-256 digest, or null for a missing original in a DB-only backup. Media-only uses an empty map. A full backup requires every referenced original.

All fields are required. Each file entry contains `path`, `size` in bytes and lowercase hexadecimal `sha256`. Unknown fields, duplicate keys or paths, case or Unicode normalization collisions, links and unsafe path components are rejected. The [archive implementation](../../backend/app/backup/archive.py) uses stored ZIP entries only, a 1:1 ratio. No encryption, ZIP64, comments or central-directory extra fields. The manifest is limited to 8 MiB, central directory to 16 MiB, paths to 512 UTF-8 bytes and 32 components. Defaults are 1 GiB for upload, download and total payload and 10,000 payload files and distinct reference paths. Set `HOARDER_BACKUP_MAX_BYTES` (1 through 2,147,483,647) and `HOARDER_BACKUP_MAX_FILES` (1 through 50,000) before startup. A browser streams the completed download using a one-use ticket. Upload uses the raw ZIP body with size checks while streaming.

SQLite `user_version` 0 denotes a local pre-alpha collection. Alpha 0.1 upgraded these collections to schema 1. Unknown local versions fail before table creation. When needed, export copies legacy rows and sequences into the current schema in staging. Alpha 0.1 accepted only schema 1 archives. The [current branch](../../backend/app/database.py) accepts database-bearing archives from schemas 1 through 7 and exports schema 7 with [item editions](CATALOG_DATABASE.md#multiple-item-editions). The [interim field-photo layout](../releases/alpha-0.2/INVENTORY.md#startup-recovery-for-the-interim-schema) is supported only for local startup recovery. See the [upgrade paths](CATALOG_DATABASE.md#version-policy). Uploaded SQLite files must match their version’s schema and pass integrity and foreign-key checks. No uploaded migration code runs.

## Consistent export

1. Select the configured data root. Keep staging/recovery outside the exported media tree.
2. Acquire coordinated access covering all DB writers, image upload/replace/delete, shared-image cleanup and startup changes. Drain in-flight writers; new writes receive a clear retryable busy result. A frontend disabled button alone does not coordinate storage.
3. Snapshot SQLite using a consistent database backup mechanism, not a raw copy of a live DB or its WAL files. Copy the selected media into staging while the snapshot boundary is protected. Check integrity and referenced-file availability; report a missing referenced original rather than silently claiming a complete full backup.
4. Release the write barrier once the immutable snapshot is complete. Generate hashes and archive from staging, then return the completed file. Allow reads during snapshotting only if consistent; minimize write downtime.
5. On failure, leave the source untouched, clean temporary output and return an actionable error. A failed download must never change the collection.

One server or CLI process owns the [configured root](../../backend/README.md#collection-storage-and-backups) with a nonblocking OS lock. Direct filesystem changes by other tools are unsupported. Request admission covers all routers, session cleanup and static media through response completion. Maintenance rejects new normal requests with 503 and drains existing requests for up to 30 seconds. The app pins the server generation on the first ordinary API response. Restore and restart rotate it, and stale clients receive 409 until reload.

## Validate, preview, confirm, apply

**Validate in staging:** inspect without writing to active paths. Reject traversal/absolute/drive/UNC paths, `..`, symlinks/hardlinks, Windows alternate data streams, case-colliding or duplicate members, unexpected top-level content, encrypted/unsupported archives, missing members, size/hash mismatches and decompression-limit violations. Resolve every output beneath staging and reject anything escaping it. An archive cannot select the live filesystem destination.

Validate DB integrity, foreign keys, expected schema and supported migrations on a staged copy. Reject newer/unknown formats before mutation. If upgrading a supported older snapshot, upgrade its staged DB/media together and revalidate; startup migrations and seeding must not silently change only part of a restored generation. Imported databases are untrusted input, not instructions to execute arbitrary migrations from the archive.

**Preview:** show scope, producer/time, counts/sizes, compatibility, components to replace, components to retain and media-reference diagnostics. A partial backup is not automatically compatible just because filenames match. Compare available path/hash metadata and report missing or conflicting bytes and files that replacement will remove. DB-only on an empty destination may have missing photos; media-only on an empty DB does not create items. The collector can cancel, choose a matching backup or explicitly proceed with clearly explained partial limitations. Do not auto-delete records or rewrite references to hide mismatches.

**Bind confirmation:** use a short-lived server-owned staging token bound to the validated archive, scope and collection generation. Do not accept arbitrary server paths from the client. Recheck destination changes before applying; if the collection changed after preview, invalidate/recompute the effects and request confirmation for the new preview. Handle expired tokens, duplicate submissions and lost responses without repeating a completed restore. Staged archives expire and are cleaned.

**Apply:** after confirmation, enter maintenance mode and drain active sessions. Cover reads/static-media requests as well as writes while replacing components, so clients cannot observe a new DB with old media or vice versa. Close/dispose database handles as necessary, including Windows locks. Retain a complete recoverable checkpoint of current DB/media, then switch only the components promised by the mode. Preserve retained-component bytes for partial restore. Refresh backend handles and caches only after validation succeeds.

Two filesystem renames are not an atomic DB/media transaction. Implement a durable restore journal or equivalent generation-switch design, with recovery before normal startup migration/seeding/serving. On failure or restart during application, recover the prior complete generation (or finish a fully committed new one), never a mixture. Keep checkpoint data until the success and recovery policy permits removal; define retention/cleanup and disk-space checks before implementation.

**Finish:** report success with restored scope. Invalidate stale frontend item lists, Explorer pages, media thumbnails and editor data; prevent stale drafts from writing over restored records. Before applying, warn about unsaved editors and offer to cancel; never silently discard them. A disconnected browser must be able to find the operation's final status after reconnecting.

## Implementation and recovery policy

The [router](../../backend/app/routers/backups.py) delegates to the [backup service](../../backend/app/backup/service.py). One preview and one download ticket per root expire after 15 minutes, on replacement or on restart. A periodic sweep removes expired files. The preview lists `missing`, `conflicts` and `removed` paths. For DB-only, a retained file with unknown original bytes is a conflict. For media replacement, conflicts are same-name files with different bytes. A partial restore with any differences requires `acknowledge`. Confirmation compares destination DB and media hashes again, checks staged hashes and disposes database handles. Remaining SQLite sidecars block application.

The [recovery module](../../backend/app/backup/recovery.py) reserves `.hoarder-backup/` under the data root. Space checks allow for two payloads on export, extraction of the uploaded ZIP on preview and 8 MiB spare. At confirmation every scope also needs room for one copy of the current database and managed media, including the component a partial restore keeps.

1. Under maintenance, recheck the destination, staged components and hashes. Reject unexpected files, links and SQLite sidecars. Flush staging. Copy the closed database and managed files to `previous/`, verify each copy against the destination hashes and flush the checkpoint before moving any live path. If preparation fails, leave the collection untouched.
2. Publish the flushed `pending.json` marker. Move each selected original into `displaced/` and install its replacement from `stage/` on the same filesystem. Retained components stay in place. Renaming the marker to `last.json` commits the restore.
3. A pending marker triggers rollback before directory initialization, migration, seeding or serving. For each selected component, an original still in place alongside its staged replacement needs no work. Otherwise move any installed replacement back into staging and return the checkpoint copy to its live path. Recovery can resume after another interruption. If rollback fails, block access until restart and preserve recovery files.
4. Clean up displaced files after commit or successful rollback. After commit the independent checkpoint remains until startup or the next confirmed replacement. It is internal recovery data. Collectors should still download a full backup before restoring.

The last committed token and mode survive restart for status and duplicate confirmation. The browser keeps its pending token in session storage across reload. Older consumed tokens cannot be applied again.

### Checking an interrupted restore

The same tab can call `POST /backups/status` with the pending token in the JSON body. The check only reads receipts. It never starts a restore or consumes a preview. The server keeps one committed receipt in `last.json` and one completed rollback in `failed.json`. Each replaces only the previous receipt of its kind. `GET /backups/last` still returns the most recent commit.

| State | Collector action |
| --- | --- |
| `restored` | The matching restore committed. The app reloads to discard stale data and shows the restored scope. |
| `rolled_back` | Hoarder recovered the previous collection. Preview the file again to retry. |
| `busy` | Another backup operation holds the lock. Wait and check again. |
| `restart_required` | Rollback could not finish. Close open collection files, restart the server and check again. |
| `unknown` | Neither retained receipt matches. Inspect the collection before dismissing this result or starting another restore. |

Only a matching receipt supplies a mode. The browser bounds a check to ten seconds and keeps the token for another check after a timeout, disconnect or invalid reply. Closing the tab can discard the token. A check cannot prove the outcome of an operation whose receipt has been replaced.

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
