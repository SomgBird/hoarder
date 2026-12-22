# Alpha 0.1 release evidence

Verified 2026-12-22 as `0.1.0-alpha` on `hoarder-alpha-0.1` at `48ec80f` with local VERSION, About and Help changes. Collectors can download one ZIP for each of the three backup scopes, preview a chosen file and restore it. A restored full collection reopens with the same addresses, records, layouts and photos. See the [scope and recovery contract](../../specs/BACKUP_RESTORE.md).

## Windows closeout checks

| Directory | Command | Result |
| --- | --- | --- |
| backend | `python -m unittest discover -s tests` | 98 run, 97 passed. The media symlink test skipped because the Windows session lacks symlink privileges. The Windows file-lock test passed. Windows NT build 26300, repository Python 3.14.7. Starlette warned about its TestClient httpx dependency. |
| backend | `python -m unittest discover -v -s tests -p test_backups.py` | All 15 passed on the workspace's G: NTFS volume. `TEMP`, `TMP` and `HOARDER_DATA_DIR` pointed into a disposable workspace directory. |
| frontend | `npm test`, `npm run lint`, `npm run build` | 161 tests passed, plus lint, TypeScript and production build on Node 24.21.0. Vite reported a 582 kB main chunk. Rebuilt with the default API endpoint after testing against a disposable loopback API. |
| frontend | `npm run generate:types`, `npm run check:types` | Passed with `PYTHON` set to the backend interpreter. Generated API types were unchanged. |
| root | `git diff --check` and local link checks | Passed. |

### Windows recovery

- The [Windows file-sharing test](../../../backend/tests/test_backups.py) held the live database open, received `backup_storage` and verified the previous record and `rolled_back` status. After closing the handle, a fresh preview and retry succeeded.
- The process-loss test exited the installer after each filesystem replacement, six times for full restore and four each for database and media. Following startup recovery, the 11 pre-commit exits showed the original record and photo. The three post-commit exits showed the replacement and any retained component. Each restart checked the restore status, item response and photo bytes.

### Windows collector walkthrough

Chrome 159 tested the production app at 1200 px and 390 px. About displayed `0.1.0-alpha` and the About and Backup screens fit both widths without horizontal scrolling. The Backup Help link loaded its download instructions. At 390 px, Enter downloaded a full ZIP and opened the preview. Restore stayed disabled until confirmation. Cancelling kept the changed item. A second preview accepted keyboard confirmation, applied the archive and reported success after reload.

After restarting the loopback FastAPI server against the same disposable root, `/items/1` matched the saved item response. The cover matched the exported photo with SHA-256 `5d7da9318dabca5c07ff8bb6b7ec8180670ea787b843a52ad40615c78a4b48bc`. The [earlier upgraded exhibit walkthrough](#exhibit-transfer-and-recovery) covers all three scopes and the original Explorer links.

### Closeout

- All required release checks passed. Physical power loss and an actually full drive remain outside the tested conditions. The tests simulate insufficient space.
- Updated VERSION, About, Help, [roadmap](../../../ROADMAP.md) and [PLAN](../../../PLAN.md). The next task prepares wanted-list persistence and saved searches for Alpha 0.2.
- Stopped the temporary servers and browser and removed the disposable test roots. The release commit includes the closeout changes and evidence.

## Restore checkpoint verification

Tested 2026-12-22 on macOS at `51a13ac` plus the checkpoint changes in this commit. The previous installer saved components as it replaced them. Now [every scope](../../specs/BACKUP_RESTORE.md#implementation-and-recovery-policy) has a verified copy of both components before the first live move.

- From `backend/`, `python -m unittest discover -s tests` ran 98 tests on repository Python 3.14.7 with a temporary absolute HOARDER_DATA_DIR. 97 passed. The Windows file-sharing case was skipped. Starlette warned about the TestClient httpx dependency.
- [Backup tests](../../../backend/tests/test_backups.py) verified independent database and photo copies before the first live move in each scope. A modified staged DB, unexpected SQLite sidecar, simulated space shortage and corrupted checkpoint copy prevented replacement. A fresh preview succeeded after the copy fault. While copying, a delete, static media request and competing restore received 503.
- A child process exited after each install rename, six times for full and four each for database and media. Eleven pre-commit exits recovered the previous pair. Three post-commit exits preserved the selected replacement and any retained component. Restart checks compared the item response, photo bytes and status in every case.
- A temporary loopback Uvicorn server created a game with a blue PNG, exported full, then changed the description and uploaded a red PNG. After restore, the checkpoint matched the changed DB bytes and media hash. The live item and blue PNG hash matched the export source. After a server restart, the item, photo, last receipt and token status matched and the checkpoint was cleaned up. Both server processes stopped and the disposable collection was removed.
- From `frontend/`, `npm run generate:types` and `npm run check:types` passed with the backend interpreter in PYTHON. No generated diff. The UI was unchanged, so frontend tests, lint, build and browser checks below are historical.

## Exhibit transfer and recovery

Tested 2026-12-21 on macOS at `35d1463` plus the restore status changes committed as `51a13ac`.

The same tab can now [check an interrupted restore](../../specs/BACKUP_RESTORE.md#checking-an-interrupted-restore) without applying it again. The [transfer record](exhibit-transfer.json) contains synthetic source responses, before/after SHA-256 values and the final receipt state. Record hashes use Python JSON with sorted keys and compact separators. Each media hash covers the complete file.

| Check | Actual result |
| --- | --- |
| Upgrade | Used `git archive d17c37f backend/app VERSION` in a temporary directory to create a schema 0 collection through TestClient. Used the [pre-alpha fixture images](../0.10/fixtures/) for the game, book and copy. Opened the root with the new backend and verified schema 1. The five complete API responses and five media hashes matched. Exported full (471,372 bytes), database (423,018 bytes) and media (48,669 bytes). |
| Lost response | Opened Backup and restore with Enter in Chrome at 1200 px, checked contextual Help, previewed the full ZIP on a separate empty root and confirmed by keyboard at 390 px. Dropped the successful HTTP response and blocked status checks. The [offline screen](restore-offline-390.png) kept replacement disabled without horizontal overflow. Reconnected and pressed Enter on Check restore status. The tab reloaded, reported success and cleared its pending token. Exactly one restore submission reached FastAPI. |
| Restart | Restarted FastAPI and Chrome. At both widths, opened `collection://custom/1`, followed the article link to game 1 and the franchise link to book 2, and checked the copy caption, introduction and collector note. All records including block IDs, Paper theme, section order, gallery captions and links matched the source. Both covers, both icons and the shared copy photo matched byte for byte. After retiring item 3 and copy 3 on the source, the destination issued 4 for each. |
| Partial restore | On a third root, database-only preview identified all five missing files. On a changed collection, database-only reported a changed cover and retained all media bytes. Media-only reported the same conflict and an extra file for removal, then retained the exact database bytes. Each required acknowledgment. After restart all five records and hashes matched again. |
| Process loss | [Backup tests](../../../backend/tests/test_backups.py) exit a spawned installer immediately after each of six filesystem replacements. After restart, the first five report rollback with original record and photo. The last reports success with the new pair. Simulated failure during rollback blocked reads until restart, preserved the earlier success receipt and recovered the previous data. |
| Concurrent activity | Paused a real cover upload before cleanup. Export waited, a racing delete received 503, and the ZIP contained only the replacement cover and matching reference. Simulated low disk space prevented both export and restore. |

All servers started for the walkthrough were stopped. The disposable data directories and archives stayed outside the checkout.

### Current automated checks

| Directory | Commands | Result |
| --- | --- | --- |
| backend | `python -m unittest discover -s tests` | 95 run, 94 passed, one Windows-only file-sharing test skipped. Repository Python 3.14.7 with an isolated absolute HOARDER_DATA_DIR. Starlette warned about the TestClient httpx dependency. |
| frontend | `npm test`, `npm run lint`, `npx tsc -b`, `npm run build` | 161 tests passed on Node 24.21.0. Lint, TypeScript and build passed. Vite reported a 582 kB main chunk. |
| frontend | `npm run generate:types`, `npm run check:types` | Passed with PYTHON set to the repository interpreter. Reviewed the added status operation and request/response schemas. |
| root | `git diff --check`, local link and evidence checks | Passed. Verified 41 local links and fragments and recomputed the source record hashes against the restored values. |

## Initial backup implementation

Historical results below are from `35d1463`, based on `d17c37f`.

### Checks

| Directory | Command | Result |
| --- | --- | --- |
| backend | `python -m unittest discover -s tests` | 92 passed with repository Python 3.14.7 and a temporary absolute HOARDER_DATA_DIR. Starlette warned about TestClient's httpx dependency. |
| frontend | `npm test` | 158 passed on Node 24.21.0 |
| frontend | `npm run lint`, `npx tsc -b`, `npm run build` | Passed. Vite reported the 582 kB main chunk. |
| frontend | `npm run generate:types`, `npm run check:types` | Passed with PYTHON pointing to the repository environment. Reviewed the new backup paths and schemas. Regeneration also removed two binary-format comments on existing image fields without changing their types. |
| root | `git diff --check` and local documentation checks | Passed, including 51 local links and fragments and whitespace in new files. |

### Disposable walkthrough

Chrome and FastAPI used a temporary collection outside the checkout. The walkthrough created a game and uploaded a PNG through the API, then used **Collection → Backup and restore** at 1200 and 390 px. Keyboard entry, separate Help window, all three ZIP downloads, preview, disabled Restore until acknowledgment, cancel and narrow layout passed. The initial walkthrough incorrectly used DELETE to clear a cover. The corrected run used PATCH. A concurrent status-read failure exposed by React development mode was fixed and the walkthrough repeated successfully.

- Database only reverted a changed description. Media only restored the removed PNG while the item's cleared cover field stayed null. Full restore after deletion brought back the saved item response and its photo.
- After stopping and reopening FastAPI and Chrome, item 3 matched the saved response. Explorer rendered the original image. Its bytes matched the archived cover, SHA-256 `a3d30ab7a2a796a567a9e0ed6b6a6eb561fcc0cb69f668d1706ec1bf472e3465`. Cancelling navigation from Page Editor kept it open. Keyboard navigation at 390 px had no horizontal overflow.
- The [backend tests](../../../backend/tests/test_backups.py) reproduce an older article schema upgraded at startup, a themed item layout with a shared Unicode image, retired numbers and copy retry replay after full restore into a fresh root. They also compare retained partial components, exercise unknown schemas, invalid ZIPs, stale previews, expiry, cancellation, lock contention, low disk space, a simulated open file, an in-flight writer and recovery from each pending rename boundary.
- Initial static-media fixture failures and a frontend timeout mock missing response headers were corrected. Final suites passed. Temporary servers were stopped. No personal data or ZIPs are part of this change.
