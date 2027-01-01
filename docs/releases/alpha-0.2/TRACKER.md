# Tracker verification

2026-12-28 · `hoarder-alpha-0.2` · base `6877232` with local Tracker and schema 2 changes. Alpha 0.1 remains the last verified release. The working tree already had VERSION 0.2.0-alpha.

## Collector walkthrough

Used a fresh absolute `HOARDER_DATA_DIR`, a loopback Uvicorn server, Vite and a temporary headless Chrome profile. No personal data or external marketplace requests. Servers were stopped after the walkthrough.

- Created Test Album and Test Cartridge, opened the empty Tracker, added the album, then filtered by “Cartridge” and added the second item. Saved two named loopback searches per item. Used keyboard focus, Tab, text input and Enter. Marked Search 00 checked. Search 01 sorted first and the other three timestamps remained unset.
- Stopped the API. Reopened the same root in a test client, exported each of database and full, removed the first entry and restored. Both lists matched the original two entries and all four searches exactly. Restarted Uvicorn and reopened the browser page.
- At 1200 and 390 CSS pixels, the document measured 1183 and 373 px wide, respectively. Both titles linked to the original Explorer numbers. The checked time displayed in local time. Enter opened Search 01 and the separate Tracker Help topic. Confirmed removal left one entry. These were DOM and keyboard checks in the default theme. Visual checks in another theme and Windows remain open.
- The first automation attempt omitted the Enter character. A second attempt reselected item 1, which remained unique. Filtering by title and sending the full keyboard event completed the walkthrough.

## Upgrade fixtures

[Capture script](../../../backend/tests/capture_schema_one.py) ran against separate archives of `b4610cb` and `85c6eeb` before editing metadata. To reproduce from the repository root with the backend Python environment active, run the following in a POSIX shell.

```sh
base="$PWD"
for revision in b4610cb 85c6eeb; do
  out="$(mktemp -d)"
  git archive "$revision" backend VERSION | tar -x -C "$out"
  (cd "$out" && PYTHONPATH="$out/backend:$out/backend/tests" python "$base/backend/tests/capture_schema_one.py")
  echo "$revision $out"
done
```

Both producers yielded identical [ordered schema](../../../backend/app/backup/schema_one.json) and [retry fixtures](../../../backend/tests/retries.json). The generated archives stay outside Git. Uploaded both full and database ZIPs from each revision to separate disposable roots. All four previews reported 1 → 2. Database-only reported the missing original photo as expected. Cancellation preserved the live database bytes. After re-preview, duplicate confirmation and restart the wanted list was empty and full restore media SHA-256 hashes matched. Replaying JSON and multipart submissions returned copies 1 and 2. The next copy received number 4, preserving retired number 3. Running `python -m app.db.seed` on each extracted full fixture also produced schema 2.

[Backend regressions](../../../backend/tests/test_tracker.py) include interrupted installation, preserved restore receipt, old copy replay, cancelled preview, modified candidate, independent checks, stale destinations and restart. Existing restore tests exercise interrupted renames, media-only byte preservation and missing files. [Frontend regressions](../../../frontend/tests/tracker.test.mjs) exercise connection failure, exact timestamp retry and replaced destinations.

## Checks

| Directory | Command | Result |
| --- | --- | --- |
| frontend | `npm test` | 164 passed on Node 24.21.0 |
| frontend | `npm run lint` | Passed |
| frontend | `npm run build` | Passed including TypeScript. Vite warned about the 583 kB main chunk. |
| frontend | `npm run generate:types` and `npm run check:types` | Generated with the backend interpreter in PYTHON. Reviewed new wanted operations and preview schema fields. Comparison passed. |
| root | `git diff --check` and local Markdown link and fragment checks | Passed |
| backend | `python -m unittest discover -s tests` | Python 3.14.7, 103 passed and one Windows-only file sharing test skipped on macOS. Starlette warned about the TestClient HTTP dependency. |

Earlier runs exposed a naive check timestamp and old test databases built from current metadata. Kept the timestamp timezone-aware and excluded Tracker tables from pre-alpha fixtures. The article fixture now declares version 0. The final suite includes these corrections.

The walkthrough covered Tracker. The rest of Alpha 0.2, exhaustive platform recovery checks and independent review remain open. The Tracker changes and timezone fix are included in the same local commit. No push was requested.

## Launcher timezone regression

On 2026-12-28, reproduced a validation failure for `WantedRead.added_at` in the Conda environment used by [launch.sh](../../../launch.sh) with Python 3.13.5, SQLModel 0.0.24 and Pydantic 2.11.7. SQLite returns UTC values without offsets in that environment. SQLModel 0.0.49 in the test environment had supplied the offset automatically.

The [Tracker column type](../../../backend/app/db/models/tracker.py) now handles UTC conversion for both timestamps. The SQL schema and API contract are unchanged. On the same disposable database that previously failed, direct ASGI requests returned HTTP 200 for the wanted list and HTTP 204 for search creation and both checks. An older retry left the newer instant intact after reopening. The original entry retained its exact microseconds. No personal database was opened.

Conda lacks the optional TestClient dependency `httpx`, so direct ASGI checks ran there and the automated suite ran in the repository environment. The new regression uses literal SQLite timestamps. Frontend code was unchanged. The API type comparison passed.

After the fix, `python -m unittest discover -s tests` in backend passed 104 tests with one Windows-only skip. Local links, fragments and `git diff --check` passed.

## Long wanted lists

Local UI changes based on `954974c`. From `frontend`, `npm test` passed 165 tests, `npm run lint` passed and `npm run build` passed with a Vite chunk size warning. Backend and API contracts were unchanged.

- Used a disposable collection and headless Chrome with three wanted items and 36 searches, including long addresses. At 1200 × 800 and 390 × 800 the document matched the viewport and the wanted list scrolled internally. Checked the brick theme at both widths and Windows 95 at 390 px.
- Used Page Down inside the list, filtered to one title, collapsed the matching list, cleared the filter and toggled all lists. Saved a search by keyboard, reloaded, marked a search checked and cancelled an edit. After restarting the API and reloading, all 37 searches appeared with one recorded check. Enter opened the updated Tracker Help. Filters and folding are temporary view settings.

## Shopping List

2027-01-01 · `hoarder-alpha-0.2` · local changes based on `64ee526`.

- In headless macOS Chrome at 1200 px, opened Shopping List by keyboard from the main navigation. Verified the empty list, an item without searches, and the item link to Collection Manager. Opened one search with Enter and the full two-search group with the group button. The destination pages had no opener or referrer.
- Simulated partial and complete popup denial by controlling the blank-tab calls in Chrome. Each blocked search offered its own keyboard-accessible link. Following one fallback opened the expected destination. Changing a saved URL between loading the list and opening a group withheld that row’s fallback until refresh.
- The two searches remained unchecked through the opening actions. Marked one checked with Enter and verified Tracker showed only one unchecked search. The local timestamp and both searches reopened after restarting the browser and API.
- Enter opened the Shopping List Help topic. At 390 px in Modern Dark, the group control fit the viewport and had a visible keyboard focus indicator. The browser walkthrough used a disposable collection and intercepted fictional marketplace URLs.
- The [frontend regressions](../../../frontend/tests/tracker.test.mjs) cover synchronous tab reservation, stale and blocked destinations, empty and failed list loads, preservation of the timestamp on check retry and reloading after a confirmed write without reposting the check.

From `frontend`, all 227 tests passed. Lint, build and the generated API type drift check passed. Vite reported its main chunk size warning. From `backend`, the unittest suite ran 172 tests with one Windows-only skip. Local Markdown links and `git diff --check` passed.
