# Tracker backup baseline

2026-12-28 · `hoarder-alpha-0.2` · base `aa75429` plus local tests and documentation. This checkpoint covers the [schema 2 freeze](../../specs/CATALOG_DATABASE.md#version-policy). The application still creates schema 2.

## Reproduce the capture

Run from the repository root with the backend Python environment active. The [capture script](../../../backend/tests/capture_schema_two.py) sets a fresh absolute `HOARDER_DATA_DIR` before loading the archived app. Keep the generated ZIPs outside Git.

```sh
base="$PWD"
out="$(mktemp -d)"
git archive aa75429 backend VERSION | tar -x -C "$out"
(cd "$out" && PYTHONPATH="$out/backend:$out/backend/tests" python "$base/backend/tests/capture_schema_two.py")
cmp "$out/schema_two.json" backend/app/backup/schema_two.json
```

The [ordered definitions](../../../backend/app/backup/schema_two.json) include 102 SQLite objects. The [synthetic fixture](../../../backend/tests/tracker_fixture.json) records populated tables, the wanted response, a retired request and a multipart edit. The original [retry inputs](../../../backend/tests/retries.json) supply the JSON create, multipart create and PNG. New captures have different creation times and media names. Compare each ZIP with its own capture.

| Captured artifact | SHA-256 |
| --- | --- |
| Ordered definitions | `138dcb53ae9e63ba94eef01f8a275d74f6111d194c1a64113740e9f5d619285c` |
| Full ZIP | `13436ce02c2d196b58cc29d813935af545b8f1bc67f00ecd379ce86d52306aa2` |
| Database ZIP | `c9379e2a9e0ceeef85d028e6b3d2a2429a5f6ff7f86b72c4d0307cc478b2f893` |

## Verification

- Uploaded both original ZIPs with FastAPI TestClient in separate disposable collections. Full started empty and database-only started with one item. Preview showed 2 → 2. Cancel preserved database bytes. Repeated confirmation succeeded. Database-only reported both missing photos and left them absent. Full restored both PNGs byte for byte.
- Reopened twice and compared every populated table and the wanted response. Both games kept their original numbers, two searches each, one never checked and one checked to microsecond precision. Both are game records, including the one titled Test Handheld. Hardware remains future work.
- Replayed JSON creation, multipart creation and a multipart photo edit. Changed notes or filenames and the deleted copy request returned 409. Copies 1 and 2 retained their identities, two photos remained attached to copy 2 and the next allocation was 4.
- Repeated the [schema 1 capture](TRACKER.md#upgrade-fixtures) at `b4610cb`. Schema and retry JSON matched the frozen files. Both original ZIPs previewed 1 → 2, restored and reopened with an empty wanted list. Replays returned copies 1 and 2 and the next copy was 4.
- [Automated tests](../../../backend/tests/test_schema_two.py) rebuild the synthetic collection from frozen definitions and rows, then exercise local startup, both archive scopes and fresh receipt hashes. The [schema 1 tests](../../../backend/tests/test_tracker.py) use the same shared rows without Tracker data and the original schema 1 definitions. Rebuilt archives use the current ZIP writer with a pinned database version.

From `backend/`, `python -m unittest discover -s tests` with a temporary data root on Python 3.14.7 passed 108 tests and skipped one Windows-only file sharing test. Starlette warned about the TestClient HTTP dependency. Local Markdown links, fragments and `git diff --check` passed.

No model, API, frontend or VERSION changes. Schema 3 conversion and its recovery checks remain open.
