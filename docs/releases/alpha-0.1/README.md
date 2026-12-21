# Alpha 0.1 backup verification in progress

Tested 2026-12-21 on macOS, branch `hoarder-alpha-0.1`, base `d17c37f` plus the backup changes in this commit. VERSION remains `0.10.0-pre-alpha`. Release verification remains open.

## Checks

| Directory | Command | Result |
| --- | --- | --- |
| backend | `python -m unittest discover -s tests` | 92 passed with repository Python 3.14.7 and a temporary absolute HOARDER_DATA_DIR. Starlette warned about TestClient's httpx dependency. |
| frontend | `npm test` | 158 passed on Node 24.21.0 |
| frontend | `npm run lint`, `npx tsc -b`, `npm run build` | Passed. Vite reported the 582 kB main chunk. |
| frontend | `npm run generate:types`, `npm run check:types` | Passed with PYTHON pointing to the repository environment. Reviewed the new backup paths and schemas. Regeneration also removed two binary-format comments on existing image fields without changing their types. |
| root | `git diff --check` and local documentation checks | Passed, including 51 local links and fragments and whitespace in new files. |

## Disposable walkthrough

Chrome and FastAPI used a temporary collection outside the checkout. The walkthrough created a game and uploaded a PNG through the API, then used **Collection → Backup and restore** at 1200 and 390 px. Keyboard entry, separate Help window, all three ZIP downloads, preview, disabled Restore until acknowledgment, cancel and narrow layout passed. The initial walkthrough incorrectly used DELETE to clear a cover. The corrected run used PATCH. A concurrent status-read failure exposed by React development mode was fixed and the walkthrough repeated successfully.

- Database only reverted a changed description. Media only restored the removed PNG while the item's cleared cover field stayed null. Full restore after deletion brought back the saved item response and its photo.
- After stopping and reopening FastAPI and Chrome, item 3 matched the saved response. Explorer rendered the original image. Its bytes matched the archived cover, SHA-256 `a3d30ab7a2a796a567a9e0ed6b6a6eb561fcc0cb69f668d1706ec1bf472e3465`. Cancelling navigation from Page Editor kept it open. Keyboard navigation at 390 px had no horizontal overflow.
- The [backend tests](../../../backend/tests/test_backups.py) reproduce an older article schema upgraded at startup, a themed item layout with a shared Unicode image, retired numbers and copy retry replay after full restore into a fresh root. They also compare retained partial components, exercise unknown schemas, invalid ZIPs, stale previews, expiry, cancellation, lock contention, low disk space, a simulated open file, an in-flight writer and recovery from each pending rename boundary.
- Initial static-media fixture failures and a frontend timeout mock missing response headers were corrected. Final suites passed. Temporary servers were stopped. No personal data or ZIPs are part of this change.

## Still open for release

Run the complete pre-alpha exhibit demo, including franchise and custom page links, on separate source and destination installations. Test actual Windows file locking and process interruption on target filesystems. Recovery tests here construct interrupted disk states and simulate permission errors. Physical power interruption and a full drive were not exercised. Close out VERSION, About, release evidence and the next plan only after the remaining release checks pass.
