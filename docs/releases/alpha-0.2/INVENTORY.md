# Copy inventory walkthrough

2026-12-29 · Local changes on `hoarder-alpha-0.2` at `08d1d1c`. [Inventory contract](../../specs/CATALOG_DATABASE.md#copy-inventory-api) · [Collector example](../../specs/ALPHA_0_2.md#worked-example--game-boy-advance)

## Chrome with disposable storage

1. Start FastAPI with a fresh absolute `HOARDER_DATA_DIR`. Seed a Game Boy Advance platform, game #1 with one cartridge, box and manual expected, and compatible handheld #2 with unit #1 through the API.
2. Open Copy Editor for game #1. Check contextual Help. At 1200 px in Brick, use Right Arrow from General to Inventory. Save loose copy #2 with a cartridge, missing box and manual and a photo. At 390 px with Modern Dark selected, save boxed copy #3 with all three parts, a bonus insert and a cartridge note for stamp B and battery replacement on 2026-12-12. The inventory panel fit both widths. Remove the extra in a draft and cancel. The insert remains.
3. Change the shared edition name in Page Editor to “AGB-GR Revised”. Capture both item responses and restart FastAPI on the same directory. Compare the responses and reopen the original Explorer item at 390 px and Layout preview at 1200 px. Verify the handheld platform and separate unit in Explorer.
4. Export a full ZIP via the API, remove boxed copy #3, check that the loose photo reference remains, then preview and confirm the restore. Repeat the response and browser comparisons.

Both comparisons passed. The item responses matched the saved records, including inventory IDs and photo references. Both views showed the revised name, two missing parts on #2 and the insert and battery note only on #3. The first walkthrough assertion assumed the game owned copy #1. The handheld had already received that number. Checks used the allocated IDs after correcting the walkthrough.

## Coverage and limits

From `frontend/`, `npm test` passed 179 tests, `npm run lint` and `npm run build` passed with the existing build chunk warning. [Copy tests](../../../frontend/tests/owned-copies.test.mjs) cover failed photo submission and retry, stable IDs, validation, cancellation, clearing, omission and read-only inventory order. Backend and generated contracts were unchanged and their suites were not rerun.

This inventory walkthrough used free text in Part notes for service information. It did not compare photo bytes or exercise Tracker searches.

## Dated service history walkthrough

2026-12-30 · Uncommitted service API and UI on `hoarder-alpha-0.2` at `496f1ac`. Used a disposable data directory and a dedicated headless Chrome profile.

1. Seed game #1 with a GBA cartridge, a loose copy and a boxed copy with the cartridge recorded. In **Copy Editor**, open the boxed copy and follow its Help link. At 1200 px, use Right Arrow to reach Service, then Tab and Enter to add the first repair and focus its date.
2. Record a battery replacement on 2026-03-10 and inspection of the contacts on 2026-11-20 against the boxed cartridge. Select **Save copy**. Simulate a lost response after the server commits, then retry. The item API returns the same two records with the same IDs, sources and timestamps. The loose copy has no service events.
3. At 390 px in Modern Dark, enter a third draft and cancel. The Service panel fits without horizontal scrolling and the saved item response stays identical. Compare the two repairs in read-only Explorer and Layout preview at 1200 and 390 px.
4. Restart the backend on the same root and compare both views and the saved item response. Export a full backup through the API, delete the boxed copy, preview and restore the backup, then repeat the comparisons. The same two repairs reappear at the original item and copy addresses. Both views show service history only for the boxed copy.

From `frontend/`, `npm test` passed 181 tests, `npm run lint` passed, `npm run build` passed with the existing chunk warning, and `npm run check:types` passed. New tests cover missing dates, repeated repairs, retry, read-only display and cancellation after clearing a targeted observation. The UI slice did not rerun the backend suite. Dated tests, private identifiers and verification of the remaining backup scopes are pending.

## Simplified service and completeness

2026-12-30 · Uncommitted changes on `hoarder-alpha-0.2` at `496f1ac`. Repeated the Chrome walkthrough with a fresh schema 4 collection. Saved **Good** condition and **Incomplete** completeness together on the boxed copy. Recorded two service events against the cartridge, including pre-service condition, results and notes for the battery replacement. A lost response followed by retry kept one record per event. Help and keyboard entry worked at 1200 px. The Service form fit at 390 px in Modern Dark, and Cancel kept the saved copy intact.

Explorer and Layout preview reopened the saved records after restarting the backend and applying a full backup through the API. The bookmarked item and both copy IDs matched. The [schema 3 regression fixture](../../../backend/tests/test_service_events.py) verified startup and database-only restore with a legacy Incomplete grade, condition notes and all previously supported service fields.

From `backend/`, `python -m unittest discover -s tests` ran 135 tests with one Windows symlink skip. Frontend checks from `frontend/` passed 182 tests, lint, build and generated type verification. The build reported the existing chunk-size warning.
