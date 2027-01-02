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

## Dated test results

2026-12-30 · Uncommitted changes on `hoarder-alpha-0.2` at `675632d`. Copy Editor records dated function results under **Service** for the whole copy or a recorded part. Repeated checks remain separate. The existing schema 4 observation table stores them alongside older service records.

The [API regression tests](../../../backend/tests/test_copy_tests.py) cover JSON and multipart writes, a failing and passing cartridge test, an untested whole-copy entry, replay, restart and full restore. They also check cross-copy references, conflicting IDs and atomic rollback of a mixed service and test edit. The [frontend regression](../../../frontend/tests/owned-copies.test.mjs) checks required results, stable draft IDs on retry, Cancel and read-only Explorer output.

In headless Chrome against disposable storage, used Right Arrow and Tab to reach **Add test result**, then Enter to open the draft and focus its date. The Help link opened the dated test instructions. Saved a failed and passing save-retention test on the boxed cartridge alongside an earlier battery replacement. After simulating a lost response, retry left both test IDs and source records intact. At 390 px in Modern Dark, the Service panel fit and Cancel discarded a third draft.

Explorer and Layout preview showed both dates and results on the boxed copy at 1200 and 390 px. After restarting FastAPI on the same root, both views reopened the saved history. Exported a full backup through the API, deleted the boxed copy and restored the backup. The item response matched exactly, including the original item and copy IDs, and both views showed the same history again.

Repeated the Chrome walkthrough after simplifying the form to date, part, function, result and optional Notes. The saved note appeared with the passing result after retry, restart and full restore. Regression tests cover rendering previously saved setup, model, symptom and next check under Notes and retaining their original values through restore.

From `backend/`, `.venv/Scripts/python.exe -m unittest discover -s tests` ran 137 tests with one Windows symlink skip. From `frontend/`, `npm.cmd test` passed 183 tests, and lint, build and generated type verification passed. The build reported the existing chunk-size warning.

## Private hardware serials

On 2026-12-30, [hardware API tests](../../../backend/tests/test_hardware.py) verified serials on a fresh handheld and a collection upgraded from schema 2. They covered JSON and multipart retries, independent copies with identical transcriptions, omission, clearing, title search, restart, full and database restore and rejection of an archive with two serial rows on one unit.

Chrome used a disposable collection and profile. The first sandboxed run timed out in DevTools. The rerun passed. At 1200 px, opened contextual Help, added a handheld copy, entered a mixed-case serial with leading zeros, tabbed away and chose Apply. Print media hid the serial field. At 390 px in modernDark, reopened the saved value in Edit copy, checked it fit, and cancelled. The copy list, Explorer and Layout preview omitted the value. Barcode printing is still pending.

From backend, `.venv/Scripts/python.exe -m unittest discover -s tests` ran 139 tests with one Windows symlink skip. From frontend, `npm.cmd test` passed 189 tests. Lint, build, generate:types and check:types passed with the existing build chunk warning. Generated changes were confined to the copy read and write schemas.

## Harbor Routes demo

At revision `42bacc4`, the previous handoff recorded the following checks. Replaced the default database at the owner's request through the running restore service. Verified separate backups of the previous database and available media because four previous image references were missing. The [seed regression](../../../backend/tests/test_example_collection.py) covers repeat seeding, full restore, restart and media hashes. Backend rerun passed 139 of 140 tests with one Windows symlink skip. Chrome opened the tour, images, game history and hardware list. Frontend suites were unchanged and not rerun for the seed.

## Installed firmware

On 2026-12-30 in the working tree based on `42bacc4`, [hardware tests](../../../backend/tests/test_hardware.py) saved 01.0-beta and Custom 2 on two copies of one handheld. JSON and multipart retries, omission, edits, clearing, restart, full restore and a second restart kept the units independent. A schema 2 fixture upgraded and reopened after database restore. Conflicting accepted values retained both source IDs and rejected an overwrite. The [editor test](../../../frontend/tests/owned-copies.test.mjs) retried a failed save and cleared the selected version.

Chrome used a disposable collection and profile. The sandboxed run timed out in DevTools. The rerun passed. At 1200 px, opened Help, tabbed from the serial to Installed firmware, applied Build 01.00 and saved Build 02.03 on a second unit. Print hid the serial. At 390 px in modernDark, reopened the first version, checked its field fit and cancelled a change. Explorer and Layout preview showed both original versions and omitted the serial.

From backend, the virtual environment ran `python -m unittest discover -s tests` with 141 passes and one Windows symlink skip. From frontend, `npm.cmd test` passed 190 tests. Lint, build, generate:types and check:types passed. The build retained the existing chunk-size warning.

## Firmware review

On 2026-12-30, working from `ff04c69`, [hardware tests](../../../backend/tests/test_hardware.py) combined three observations on a disposable unit. Choosing B kept both B sources accepted and A disputed. A CPU fact from the same record remained accepted. The tests rejected foreign, incomplete, changed and duplicate evidence, checked multipart and PUT retries, then compared the full item after restart, full restore and another restart. The [editor regression](../../../frontend/tests/owned-copies.test.mjs) checked Cancel, failed Apply, retry and retained source IDs.

Chrome used an isolated database and profile with two accepted versions on one unit. Opened contextual Help and used the keyboard to select a version and cancel at 1200 px. At 390 px in modernDark, checked the picker fit and applied a choice. Expanded Firmware evidence in Explorer and Layout preview and verified both versions and the disputed status. The final run passed after correcting the temporary walkthrough script's DevTools serialization and encoding.

From backend, `python -m unittest discover -s tests` in the virtual environment ran 143 tests with one Windows symlink skip. From frontend, `npm.cmd test` passed 191 tests. Lint, build, generate:types and check:types passed with the existing build chunk warning.

## GBA cartridge headers

On 2026-12-31, working from `1738d14`, the [inventory regression](../../../backend/tests/test_inventory.py) saved AXVE and revision 0 with a photo on the second of two cartridges. It compared both copies after a multipart retry, restart, full restore and another restart. JSON updates covered omitted readings, revision 255 alone and explicit clearing. Invalid codes, revisions, missing cartridges and box targets left the saved item unchanged. The [editor regression](../../../frontend/tests/owned-copies.test.mjs) checked validation, revision zero, omission on a notes edit and clearing both fields.

In Chrome with a disposable collection and profile, opened contextual Help, tabbed from GBA game code to Software revision and saved the second copy at 1200 px. Reopened at 390 px in modernDark, checked both fields fit and cancelled an edit. The first copy still had no header. Explorer and Layout preview showed AXVE and revision 0.

From backend, `python -m unittest discover -s tests` passed 143 tests with one Windows symlink skip. From frontend, `npm.cmd test` passed 192 tests. `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run generate:types` and `npm.cmd run check:types` passed. The existing build chunk warning remains.

## GBA case stamps

On 2026-12-31, working from `bfecd22`, the [inventory regression](../../../backend/tests/test_inventory.py) saved two stamps through JSON and multipart requests. One cartridge also had a header with software revision zero. The other had a photo. The test rejected a stamp on the box, invalid transcriptions and a changed retry. It verified omission, correction, clearing, restart, full restore and replay of both requests. The [editor regression](../../../frontend/tests/owned-copies.test.mjs) checked a failed save, retry and independent clearing.

In Chrome with a disposable collection and profile, opened Help, entered `012-a B`, tabbed through the game code and revision and saved copy #2 at 1200 px. Reopened at 390 px in modernDark, checked all three fields fit and cancelled a stamp edit. Only copy #2 had a stamp. Explorer and Layout preview showed the stamp, AXVE and revision 0.

From backend, `python -m unittest discover -s tests` passed 144 tests with one Windows symlink skip. From frontend, `npm.cmd test` passed 193 tests. `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run generate:types` and `npm.cmd run check:types` passed with the existing build chunk warning.

## GBA PCB revisions

On 2026-12-31, working from `2d60575`, the [inventory regression](../../../backend/tests/test_inventory.py) saved a board revision, case stamp, header and photo on the second of two cartridges. It checked multipart retry, invalid input and targets, a changed retry, restart, JSON correction and clearing, full restore and replay. A combined board record retained its panel position and source after the revision was cleared. The [editor regression](../../../frontend/tests/owned-copies.test.mjs) checked blank and whitespace input, reopening and clearing while omitting the saved stamp and header.

In Chrome with a disposable collection and profile, opened contextual Help and tabbed from the stamp through PCB revision, game code and software revision at 1200 px. Saved `AGB-E05-01` on copy #2. At 390 px in modernDark, checked all four fields fit, reopened the values and cancelled a revision edit. Only #2 had a board revision. Explorer and Layout preview showed it alongside the stamp, game code and software revision zero.

From backend, `python -m unittest discover -s tests` passed 145 tests with one Windows symlink skip. From frontend, `npm.cmd test` passed 194 tests. `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run generate:types` and `npm.cmd run check:types` passed with the existing build chunk warning.

## GBA panel positions

On 2026-12-31, working from `f89e6e5`, the [inventory tests](../../../backend/tests/test_inventory.py) saved a panel position and PCB revision together through JSON and multipart requests. They checked invalid input and targets, independent edits and clearing, simultaneous changes, retries, restart and full restore with a photo. The second cartridge retained I-5 and its source when its PCB revision changed. The first stayed blank. The [editor regression](../../../frontend/tests/owned-copies.test.mjs) checked saving, reopening and clearing a panel position without sending the PCB revision.

Chrome used a disposable collection and profile. Opened contextual Help, tabbed through the stamp, PCB revision, panel position, game code and software revision at 1200 px and saved I-5 on copy #2. Reopened at 390 px in modernDark, checked field fit and cancelled a position edit. Only copy #2 had a panel position. Explorer and Layout preview showed I-5 alongside the other markings. All three runs passed. The first two logged Windows connection resets in the temporary server. With 800 ms between navigations, Chrome reported cancelled requests and no HTTP errors. The server logged no reset on that run.

From backend, `python -m unittest discover -s tests` passed 146 tests with one Windows symlink skip. From frontend, `npm.cmd test` passed 195 tests. `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run generate:types` and `npm.cmd run check:types` passed with the existing build chunk warning.

## GBA chip markings

On 2026-12-31, working from `6a99311`, the [inventory regression](../../../backend/tests/test_inventory.py) saved separate ROM and flash inspections alongside a panel position and photo on one of two cartridges. It checked invalid input and targets, multipart retries, JSON edits and clears, restart and full restore. The flash record and source stayed unchanged through ROM edits. Both original chip records and sources reopened after restore. The [editor regression](../../../frontend/tests/owned-copies.test.mjs) checked a failed save, retry, reopening and clearing ROM without resubmitting flash or panel position.

In Chrome with a disposable collection and profile, opened Help, tabbed through both chip fields at 1200 px and saved `AGB-AXVE-0` and `MX29L010TC-15` on copy #2. Reopened at 390 px in modernDark, checked field fit and cancelled a flash edit. Copy #1 stayed blank. Explorer and Layout preview showed the two original markings with the board and header readings. Chrome reported cancelled requests during navigation and no HTTP errors.

From backend, `python -m unittest discover -s tests` passed 147 tests with one Windows symlink skip. From frontend, `npm.cmd test` passed 196 tests. `npm.cmd run lint`, `npm.cmd run build`, `npm.cmd run generate:types` and `npm.cmd run check:types` passed with the existing build chunk warning.

## Expanded demo collection

On 2026-12-31, expanded the [seed](../../../backend/app/db/seed/harbor.py) and [demo test](../../../backend/tests/test_example_collection.py) on top of the uncommitted chip changes. The loose and boxed cartridges have different board, chip and header readings. The trading copy has only a stamp and the sealed copy stays unchecked. The fictional Tideglass reader has three units covering a firmware update, a resolved disagreement and an open review. The tour links both examples.

With the owner's explicit approval to replace the running collection including its extra item, exported a full backup, verified each file against the manifest and checked the restore preview. Ran `python -m app.db.seed --examples` on a separate fresh root. Verified that the original collection still matched its backup before installing the fresh full archive through the running restore service. Compared all 14 items, 21 copies, wanted data, tour and media hashes. Clarified the tour's software revision wording in the seed and running page and rechecked the live data. Original and final full archives are local only under the ignored `data/reseed-2026-12-31/` directory as `before-full.zip` and `seeded-full.zip`.

From backend, `python -m unittest discover -s tests` passed 147 tests with one Windows symlink skip. The focused demo test passed again after the wording change, including repeat seed, restart and full restore. Chrome verified cartridge markings and firmware evidence at 1200 px and opened and cancelled the loan reader review at 390 px. Frontend code was unchanged for this seed update and its suites were not rerun.

## GBA real-time clock markings

On 2026-12-31, working from `01bcd9b`, the [inventory regression](../../../backend/tests/test_inventory.py) saved `S-3511A` on one of two cartridges alongside ROM, flash, panel position and a photo. It checked invalid input, multipart retry, JSON edits and clearing, restart and full restore. The ROM and flash records kept their original sources during RTC edits. All three chip records and sources matched after restore. The [editor regression](../../../frontend/tests/owned-copies.test.mjs) verified retry, reopening and omission of unchanged RTC data during a ROM edit.

In Chrome with a disposable profile and collection, opened Copy Editor Help and tabbed from Flash marking through RTC marking to GBA game code at 1200 px. Saved copy #2, reopened at 390 px in modernDark, checked field fit and cancelled an RTC edit. Copy #1 stayed blank. Explorer and Layout preview showed the original readings. Chrome reported cancelled requests during navigation and no HTTP errors.

From frontend, `npm.cmd test` passed 196 tests. Lint, build, type generation and the generated API check passed with the existing build chunk warning. From backend, `python -m unittest discover -s tests` passed 147 tests with one Windows symlink skip.

## GBA battery cell markings

On 2026-12-31, working from `01bcd9b` and the uncommitted RTC changes, the [inventory regression](../../../backend/tests/test_inventory.py) saved `CR1616` with its own inspection source on the second of two cartridges. It checked invalid input and targets, multipart retry, JSON correction and clearing, restart and full restore. The RTC record kept its source during battery edits. The restored inspection contained the cell marking and no battery purpose or chemistry. The [editor regression](../../../frontend/tests/owned-copies.test.mjs) verified save retry and independent battery and ROM clearing.

In Chrome with a disposable profile and collection, opened Copy Editor Help, tabbed from RTC marking through Battery cell marking to GBA game code, and saved copy #2 at 1200 px. At 390 px in modernDark, reopened the marking, checked field fit and cancelled an edit. Copy #1 had no battery marking. Explorer and Layout preview showed `CR1616` and `S-3511A`. The first attempt timed out in sandboxed DevTools. A second run used a frontend origin outside the development CORS allowlist. The final run on port 5173 passed.

From backend, `python -m unittest discover -s tests` passed 147 tests with one Windows symlink skip. From frontend, `npm.cmd test` passed 196 tests. Lint, build, type generation and the generated API check passed. The build reported the existing chunk-size warning.

## Printed codes on expected parts

On 2026-12-31, working from `74f0a75`, the [edition API tests](../../../backend/tests/test_editions.py) recorded separate cartridge, box and manual codes. They covered reorder, retry, exact text, invalid input, clearing, removing an unused coded part, restart and full restore. The copy kept its AXVE software header and original inventory reference. Conflicting codes stayed visible and blocked edits to the affected code while another part could still be edited. A schema 2 fixture reopened with codes unknown. The [frontend tests](../../../frontend/tests/edition.test.mjs) verified create and patch payloads and the Info renderer. The Page Editor regression kept a code when a removed part was restored to the draft.

In Chrome with a disposable profile and collection, opened the Page Editor Help, tabbed to Printed code, entered `AGB-AXVE-USA`, reordered the cartridge and saved at 1200 px. Reopened at 390 px in modernDark, checked field fit and cancelled a change. Explorer and Layout preview showed the saved printed code with the copy’s separate AXVE header. Cleared the printed code in Page Editor and verified the header still reopened.

From backend, `python -m unittest discover -s tests` passed 149 tests with one Windows symlink skip. From frontend, `npm.cmd test` passed 196 tests. Lint, build, type generation and the generated API check passed. The build reported the existing chunk-size warning.

## GBA front-label product codes

On 2026-12-31, working from `47d1b02`, the [inventory tests](../../../backend/tests/test_inventory.py) recorded two front-label codes through JSON and multipart writes. They covered exact text, invalid inputs and targets, save retries, omitted codes, correcting and clearing a code, restart and full restore. The expected part kept its printed code, and the second cartridge retained its own case stamp and AXVE software header. Multiple label readings remained visible and blocked edits to that code while allowing a case stamp change. The [editor regression](../../../frontend/tests/owned-copies.test.mjs) verified failed save retry, mismatch display and independent clearing.

In Chrome with a disposable profile and collection, opened Copy Editor Help, entered `AGB-AXVE-EUR` on copy #2, tabbed to Case stamp and saved at 1200 px. Reopened at 390 px in modernDark, checked field fit and cancelled an edit. Explorer and Layout preview flagged the label on copy #2 against the expected `AGB-AXVE-USA`. Copy #1 matched the expected code. The copy’s AXVE header and stamp reopened separately.

From backend, `python -m unittest discover -s tests` passed 151 tests with one Windows symlink skip. From frontend, `npm.cmd test` passed 197 tests. Lint, build, type generation and the generated API check passed. The build reported the existing chunk-size warning.

## Inventory row photos

On 2026-12-31, working from `1a42948`, the [inventory tests](../../../backend/tests/test_inventory.py) uploaded photos for an unchecked expected part, an extra and a whole copy. They verified idempotent retry, rejection of a changed retry and cross-copy attachment, file cleanup, restart, and full restore with matching photo bytes. Removing an extra kept its saved photo as a general photo. Deleting a linked photo removed its file and association. A schema 4 fixture upgraded to schema 5 and kept its existing photos and bytes. The [editor regression](../../../frontend/tests/owned-copies.test.mjs) verified separate row pickers, a failed save and retry, thumbnails and the viewer.

In Chrome with disposable data and a fresh profile, opened Help and uploaded photos to two rows at 1200 px. Opened a draft and a saved thumbnail and closed Image Viewer with Escape. At 390 px in modernDark, checked the row upload control fit and cancelled an additional upload. Explorer and Layout preview opened the saved photos. Windows logged connection resets during navigation while the walkthrough passed.

From backend, `python -m unittest discover -s tests` passed 153 tests with one Windows symlink skip. An earlier run exposed a synthetic pre-alpha fixture that still included the new photo link table. The corrected fixture passed its shared-media and upgrade checks. From frontend, `npm.cmd test` passed 198 tests. Lint, build, type generation and the generated API check passed. The build reported the existing chunk-size warning.

### Startup recovery for the interim schema

On 2026-12-31, the owner’s collection failed startup after opening with the interim field-photo schema 5. SQLite integrity and foreign-key checks passed. The startup converter now recognizes that exact historical layout, drops the obsolete field designation in staging, and retains the original database in the pre-upgrade checkpoint. The [upgrade regression](../../../backend/tests/test_catalog_upgrade.py) verifies two field-photo links become row attachments, media bytes and retry receipts survive, and subsequent startup leaves the converted database in place. Archive validation still rejects the interim layout.

After startup on the owner’s collection, the canonical schema validated. A read-only comparison with the checkpoint confirmed the same row values in every retained column and the same media references. The backend answered OpenAPI and the collection list with HTTP 200 on port 8000.

After the startup fix, `python -m unittest discover -s tests` passed 154 tests with one Windows symlink skip.

## GBA save memory reports

On 2026-12-31, working from `ea0a768`, the [inventory tests](../../../backend/tests/test_inventory.py) saved a Flash report with a reader reference through the multipart API and corrected and cleared it through JSON updates. They verified retry identity, invalid targets, restart, full restore, and that the other cartridge kept its unknown save memory type even with a flash chip marking. An existing file report retained its measured length and source when its save type was corrected. Multiple accepted reports stayed visible and allowed unrelated edits. The [editor regression](../../../frontend/tests/owned-copies.test.mjs) covered source validation, failed-save retry, display and clearing.

In Chrome with a disposable collection and profile, opened contextual Help, entered Flash and tabbed to the source at 1200 px, then saved. At 390 px in Modern Dark, both fields fit and Cancel discarded a source edit. Explorer and Layout preview showed the saved report and its source. Chrome's renderer failed to launch inside the execution sandbox. The isolated walkthrough passed with local Chrome outside that sandbox.

From backend, `python -m unittest discover -s tests` passed 156 tests with one Windows symlink skip. From frontend, `npm.cmd test` passed all 199 tests. Lint, build, type generation and the generated API check passed. Vite reported the existing bundle size warning.

## Catalog upgrade and backup verification

2026-12-31 on `hoarder-alpha-0.2` at `3e76dfb` with local verification changes. All runs used disposable collections. This covers the GBA collection and the storage cases in the [verification matrix](../../specs/CATALOG_DATABASE.md#verification-matrix). Format-specific forms, exhaustive platform and format combinations, and barcode printing remain release work.

| Case | Result |
| --- | --- |
| Historical producers | Exported full and database ZIPs from `85c6eeb` and `b4610cb` (schema 1), `aa75429` (2), `496f1ac` (3), and `1a42948` (4). Used the existing [capture scripts](TRACKER.md#upgrade-fixtures) for schema 1 and [schema 2](SCHEMA_TWO.md#reproduce-the-capture), a synthetic two-copy GBA item for schema 3, and the producer's Harbor Routes demo for schema 4. |
| Archive restore | For each producer and both scopes, cancelled a preview and compared destination DB bytes. Applied and repeated confirmation, reopened twice, and compared all historical rows by named columns, referenced paths, and the full restore's media hashes. Re-exported the restored collection and applied it to another disposable root. Schema 1 restored an empty wanted list. Later archives retained their original searches and check times. Automated regressions also checked old JSON and multipart receipts, retired copy and item numbers, allocator state, and tampered archive and staged database rejection. |
| Local startup | Ran `python -m app.db.seed` twice on fresh storage, each extracted historical full collection, a pre-alpha fixture, and a schema 1 fixture with `item.date_added` appended by `ALTER TABLE`. Reopened through server startup and verified schema 5, one hardware type, original logical rows and media hashes. On Windows, holding the schema 2 SQLite file open blocked the local upgrade and preserved its original bytes. After closing the handle, CLI and server startup succeeded. The existing Windows restore lock regression also passed. |
| Current GBA collection | The [Harbor Routes regression](../../../backend/tests/test_example_collection.py) restored the full collection and reopened the original game, copies, compatible handheld, two wanted items, searches, saved layout and authored links. Database-only restored the original records after explicit acknowledgement and kept the destination's changed, missing and extra media state through restart. Media-only restored the original media hashes, removed the extra file and kept the edited DB byte-identical through restart. The loose and boxed copies retained distinct save memory observations, inventories and histories. |
| Interruption | The [local upgrade regression](../../../backend/tests/test_catalog_upgrade.py) stopped a child process after each of the five install renames. Recovery retained the verified checkpoint and restored the original bytes before commit or opened the validated schema 5 DB after commit. Both paths kept the media hashes and both wanted entries on two reopens. The [restore regression](../../../backend/tests/test_backups.py) also interrupted install at each rename in all three backup scopes. |
| Browser | In Chrome at 1200 px, opened Backup Help, previewed a schema 1 full ZIP with Enter, and cancelled with Enter. At 390 px in Modern Dark, previewed and restored the schema 2 full ZIP, checked the viewport width, reopened the original Explorer item, and verified both checked searches. |

From `backend/` on Python 3.14.7, `python -m unittest discover -s tests` passed 157 tests with one Windows symlink skip. Starlette emitted its TestClient dependency deprecation warning. This slice changed backend tests and documentation. Frontend suite, lint, build and API type results are recorded under the [save memory checks](#gba-save-memory-reports) at the same product code revision.

## Expected game disc details

2026-12-31 on `hoarder-alpha-0.2` at `72b3480` with local changes. On a disposable Optical Disc game in Chrome, entered separate families and regions for the play and install discs. At 1200 px, tabbed through the region hint and input, opened Page Editor Help, moved the install disc up and saved. At 390 px in Modern Dark, reopened the editor, checked that the saved region input fit and cancelled a draft change. Explorer and Layout preview both showed the install disc first with CD-ROM and All, followed by the play disc with DVD-ROM and NTSC-U/C. The walkthrough passed using a disposable Chrome profile outside the execution sandbox after DevTools timed out inside it.

The [API regression](../../../backend/tests/test_editions.py) starts with unknown disc details on existing part IDs. It verifies retry, validation, order and ID preservation, copy inventory, a partial clear, unused part removal, restart and full restore. The [frontend regression](../../../frontend/tests/edition.test.mjs) checks the partial PATCH and shared Info rendering.

From `backend/`, `python -m unittest discover -s tests` passed 158 tests with one Windows symlink skip. Starlette reported its existing TestClient deprecation. From `frontend/`, `npm.cmd test` passed 200 tests. Lint, build, API type generation and `npm.cmd run check:types` passed. Vite reported its bundle size warning.

With the owner's approval, seeded a fresh collection in staging and verified 15 items and 22 copies, including **Lighthouse Lines** at `collection://item/15`. Its game disc is DVD-ROM for North America and its bonus disc is CD-ROM for Worldwide. The copy records the game disc present and the bonus disc missing. The [demo regression](../../../backend/tests/test_example_collection.py) checked the seeded details after full restore and restart. The backend suite passed again with 158 passes and one Windows symlink skip for the seed update.

Verified that the running service owned the default database, exported and verified its full recovery backup, then installed the staged collection through full restore. Reopened Lighthouse Lines and confirmed the installed database and media matched the staged archive. The backups are local only under the ignored `data/reseed-optical-2026-12-31/` directory as `before-full.zip` and `seeded-full.zip`.

## Expected disc builds and downloads

2026-12-31 on `hoarder-alpha-0.2` at `d6d5a50` with local changes. At 1200 px in Chrome, saved separate builds for two expected discs. Tabbed through the download hint to the selector and used End to choose Not required for the install disc. The other disc stayed Unknown. Opened Page Editor Help and saved after moving the install disc first. At 390 px in Modern Dark, verified that the build and download controls fit, changed both and cancelled. Explorer and Layout preview showed the original builds and the install disc's saved download status.

The [edition API regression](../../../backend/tests/test_editions.py) covers strict boolean validation, both known choices, clearing to unknown, retries, part removal, restart and full restore. Restored the earlier Lighthouse Lines demo archive into disposable storage and verified that family and region survived with the new fields unknown.

The backend suite passed 158 tests with one Windows symlink skip. Frontend checks passed with 200 tests, lint, build, generated API types and the API type check. Vite reported its bundle size warning.

## Expected disc catalog IDs

2026-12-31 on `hoarder-alpha-0.2` at `e2be627` with local changes. The [edition API regression](../../../backend/tests/test_editions.py) saves distinct catalog IDs and a separate printed code, retries the save, reorders the discs on the original part IDs, clears the ID without clearing the printed code, and checks the saved state after restart and full restore. The [example collection regression](../../../backend/tests/test_example_collection.py) checks that disc profiles with no catalog ID reopen with it unknown.

The [frontend component regression](../../../frontend/tests/edition.test.mjs) exercises the Edition tab’s Alt+Down reorder and catalog ID input in jsdom. It checks the selected disc, independent PATCH and shared Info output used by Explorer and Layout preview. The browser walkthrough is pending. A disposable local collection and Vite responded over HTTP, but headless Chrome timed out before loading Page Editor and the interactive browser host was unavailable. Browser layout, Help and Cancel remain unverified for this field.

From `backend/`, `python -m unittest discover -s tests` passed 158 tests with one Windows symlink skip. From `frontend/`, `npm.cmd test` passed 201 tests. Lint, build, API type generation and the API type check passed. Vite reported its bundle size warning.

## Expected disc accessories

2026-12-31 on `hoarder-alpha-0.2` at `e2be627` with local changes. The [edition API regression](../../../backend/tests/test_editions.py) checks that a disc with an earlier build record initially has unknown accessories. It saves “USB adapter and memory card” on one disc and “None” on another, retries the save, reorders the original component IDs and reopens the records after restart and full restore. Clearing one requirement preserves both discs’ other fields and the copy’s inventory.

The [routed Page Editor test](../../../frontend/tests/editor-controls.test.mjs) checks the contextual Help link, Cancel without writes, and a failed save followed by the same partial PATCH on retry. The [edition component test](../../../frontend/tests/edition.test.mjs) exercises keyboard reordering in jsdom and checks the shared Info output for both a named requirement and “None.” The interactive browser host was unavailable, so desktop and narrow layouts and the live Help walkthrough remain unchecked.

From `backend/`, `python -m unittest discover -s tests` passed 158 tests with one Windows symlink skip. From `frontend/`, `npm.cmd test` passed 202 tests. Lint, build, API type generation and the API type check passed. Vite reported its bundle size warning. Local documentation links and `git diff --check` passed.

## Digital game storefront and IDs

2026-12-31 on `hoarder-alpha-0.2` at `e2be627` with local changes. The [edition API regression](../../../backend/tests/test_editions.py) checks that an existing item has no inferred digital details and that a new game can save its storefront and two distinct public IDs. It verifies a partial edit and retry, format removal, field and whole-record clears, non-game and invalid input rejection, stable copy inventory, and reopening the same item after restart and full restore. It also checks that staged catalog validation rejects duplicate Page Editor identifiers for one edition while separate editions can share the same public ID.

The [form regression](../../../frontend/tests/edition.test.mjs) covers create payloads, preserving public ID spelling and issuing a partial edit. The [routed editor regression](../../../frontend/tests/editor-controls.test.mjs) checks the Help link, saved values in Layout preview and Explorer, Cancel without writes, a failed save and a retry. The interactive browser host was unavailable, so the live keyboard, Help and desktop and narrow layout walkthroughs remain open.

From `backend/`, `python -m unittest discover -s tests` passed 159 tests with one Windows symlink skip. From `frontend/`, `npm.cmd test` passed 204 tests. Lint, build, API type generation and the API type check passed. Vite reported its bundle size warning. Local documentation links and `git diff --check` passed.

## Digital game release type

2026-12-31 on `hoarder-alpha-0.2` at `e2be627` with local changes. The [edition API regression](../../../backend/tests/test_editions.py) creates a base game with classification alone, reads an earlier storefront-only record as Unknown, changes it through DLC and Bundle, and retries without replacing its detail record. It checks invalid values at the API and during backup validation, independent storefront and classification clears, and saved values after restart and full restore.

The [form regression](../../../frontend/tests/edition.test.mjs) checks omission on create and explicit clearing on edit. The [routed Page Editor regression](../../../frontend/tests/editor-controls.test.mjs) checks the four selector choices, saved labels in Layout preview and Explorer, Cancel without writes and a retry that sends only the classification. The interactive browser host was unavailable. The live keyboard, Help, desktop and narrow layout checks remain open.

From `backend/`, `python -m unittest discover -s tests` passed 160 tests with one Windows symlink skip. From `frontend/`, `npm.cmd test` passed 206 tests. Lint, build, API type generation and the API type check passed. Vite reported its bundle size warning. Local documentation links and `git diff --check` passed.

## Advertised digital version and build

2026-12-31 on `hoarder-alpha-0.2` at `bc5ba9e` with local changes. In Chrome at 1200 px, opened Edition for a disposable digital game with a storefront, classification and public product ID. Used the keyboard to enter “v1.02 RC-1” and “00042/Linux”, opened contextual Help, and saved. Explorer Info and Layout preview showed both fields. In Modern Dark at 390 px, both inputs fit the window and Cancel discarded changes. Exported a full backup, cleared the values, and restored the archive. Reopened both saved values in Explorer and Layout preview after restarting the backend and browser.

The [API regression](../../../backend/tests/test_editions.py) checks existing records with both fields unknown, create with a build alone, input validation, partial clearing, retry, restart and full restore. The [form regression](../../../frontend/tests/edition.test.mjs) checks literal spelling and independent clears. The [routed editor regression](../../../frontend/tests/editor-controls.test.mjs) checks the saved fields in Layout preview and Explorer, Cancel, and a retry that sends only the changed build.

From `backend/`, `../.venv/bin/python -m unittest discover -s tests` ran 162 tests with one skip and no failures. The final version of the advertised version and build regression also passed on its own. From `frontend/`, all 207 tests passed. Lint, build, API type generation and the API type check passed. Vite reported the existing bundle size warning. Local documentation links and `git diff --check` passed.

## Advertised digital operating system and architecture

2026-12-31 on `hoarder-alpha-0.2` at `bc5ba9e` with local changes. In Chrome at 1200 px, opened a disposable edition with an existing version and build. Entered “Windows 11 / Ubuntu 24.04” and “x86-64 / ARM64” using the keyboard, opened contextual Help, and saved. Explorer Info and Layout preview showed both fields. At 390 px in Modern Dark, both inputs fit the window and Cancel discarded edits. Exported a full backup, cleared both fields and restored the archive. Explorer and Layout preview showed both saved values after backend and browser restart.

The [API regression](../../../backend/tests/test_editions.py) covers earlier editions, create with architecture alone, independent clears, invalid input, retry, restart and full restore with the original version and build. The [form regression](../../../frontend/tests/edition.test.mjs) checks the create payload and partial clears. The [routed editor regression](../../../frontend/tests/editor-controls.test.mjs) checks the saved fields in both views, Cancel, and a failed save followed by a retry.

From `backend/`, `../.venv/bin/python -m unittest discover -s tests` ran 163 tests with one skip and no failures. From `frontend/`, all 208 tests passed. Lint, build, API type generation and the API type check passed. Vite reported the existing bundle size warning. Local documentation links and `git diff --check` passed.

## Advertised digital download size

2026-12-31 on `hoarder-alpha-0.2` at `bc5ba9e` with local changes. In Chrome at 1200 px, used the keyboard to enter “Up to 3.5 GB” on a disposable digital edition, opened contextual Help, and saved. Explorer Info and Layout preview showed the published wording. At 390 px in Modern Dark, the input fit and Cancel discarded the draft. Exported a full backup, cleared the size and restored the archive. Both views showed the original size after restarting the backend and browser.

The [API regression](../../../backend/tests/test_editions.py) checks earlier editions with size unknown, create with size alone, invalid input, independent clearing, retry, restart and full restore. The [form regression](../../../frontend/tests/edition.test.mjs) checks the create payload and partial clear. The [routed editor regression](../../../frontend/tests/editor-controls.test.mjs) checks both read-only views, Cancel, and a failed save followed by a retry that clears only the size.

From `backend/`, `../.venv/bin/python -m unittest discover -s tests` ran 164 tests with one skip and no failures. From `frontend/`, all 210 tests passed. Lint, build, API type generation and the API type check passed. Vite reported the existing bundle size warning. Local documentation links and `git diff --check` passed.

## Digital release access, distribution and requirements

2026-12-31 on `hoarder-alpha-0.2` at `bc5ba9e` with local changes. At 1200 px in Chrome, edited a disposable edition’s storefront, public IDs and release type, and saved the access offer, delivery method, package format, exact byte count, launcher, system requirements, network requirements and offline support. Tabbed into the access field and opened contextual Help. Explorer Info and Layout preview showed the complete edition alongside the existing version, build, OS, architecture and advertised size. At 390 px in Modern Dark, all eight new inputs fit and Cancel discarded edits. Exported a full backup, cleared the entire digital release, restored it and reopened both views after a backend and browser restart.

The [API regression](../../../backend/tests/test_editions.py) covers earlier editions, create with zero package bytes, partial clears, invalid sizes and text, retries, restart and full restore. The public offer preserves the ownership flag and copy list. The [form regression](../../../frontend/tests/edition.test.mjs) covers exact byte count parsing and omission. The [routed editor regression](../../../frontend/tests/editor-controls.test.mjs) covers both read-only views, Cancel, invalid input without a write, and retries that send only the changed package size and offline support.

From `backend/`, `../.venv/bin/python -m unittest discover -s tests` ran 165 tests with one skip and no failures. The focused edition suite also passed all 15 tests. From `frontend/`, all 212 tests passed. Lint, build, API type generation and the API type check passed. Vite reported the existing bundle size warning. Local documentation links and `git diff --check` passed.

## Compact Edition form

Verified on 2026-12-31 on `hoarder-alpha-0.2` with changes based on `21abd8e`. See [field placement](../../specs/CATALOG_DATABASE.md#edition-form) and [future form reviews](../../development/CODING_GUIDELINES.md#keeping-catalog-forms-compact). This section supersedes the earlier digital field labels. The API, database and copy inventory contracts are unchanged.

- Frontend `npm test` passed all 215 tests, including field visibility for all nine item types, editable suggestions, zero bytes, populated group counts, collapsed edits, read-only headings and linked inventory. `npm run lint` and `npm run build` passed. Vite reported a chunk over 500 kB.
- Used headless Chrome with a fresh temporary collection. At 1200 px, verified eight initial fields on a Digital game, a custom storefront, keyboard expansion with Space and Enter, ARM64 in a collapsed group and zero bytes. Switched to Cartridge and back without losing the storefront draft, cancelled and confirmed the saved value. Simulated one failed PATCH, verified the draft and retried successfully.
- On a separate cartridge game the digital fields started collapsed. Verified removal was disabled for the linked cartridge. Renamed it in Edition and reopened it in Copy Editor Inventory. Saved the copy and checked its original component ID.
- At 390 px edited a book printing, collapsed the group, saved and checked Explorer and edit-item Help. Restarted the backend with the same temporary data. Reopened the digital game and Layout preview in the dark scheme at 390 px. Checked the book printing and copy inventory reference through the API.
- Other item types received automated coverage. Backend tests and backup restoration were outside this UI change. The broader release theme review remains open.

**Hint follow-up** — Added examples for digital fields and checked that all 17 labels have hints. The frontend suite passed all 216 tests. Lint and build passed with the same chunk warning. In Chrome, verified Product ID hover at 1200 px, keyboard focus and Escape for the byte count at 390 px, and matching hover text in Layout preview and Explorer. The first Explorer hover timed out during navigation. It passed after the page settled and the label was scrolled into view.

## Digital copy access

2026-12-31 on `hoarder-alpha-0.2` at `3bd2ae3` with local changes. Copy Editor’s General tab has a collapsed [Digital access group](../../specs/CATALOG_DATABASE.md#digital-game-copy-access) for game copies. Its count shows how many fields are filled. Copy details, Explorer and Layout preview use the same field labels and hints.

- The [API tests](../../../backend/tests/test_entitlements.py) cover JSON and multipart saves, stable retry IDs, no write for invalid input, independent clears, preservation of another copy and advertised terms, restart and full restore. An existing schema 4 fixture upgrades with access unknown and keeps its original copy IDs and photo bytes.
- From `backend/`, `../.venv/bin/python -m unittest discover -s tests` ran 168 tests with one Windows-only skip and no failures. The focused entitlement suite passed all three tests.
- In headless Chrome at 1200 px, opened the group by keyboard, read the entitlement hint, entered both facts, collapsed it and opened contextual Help. Simulated a lost response after the server saved the copy. The retry reused the original request and returned the same copy. At 390 px in Modern Dark, verified the input bounds, recovery from an invalid expiry, Cancel, clearing just the expiry with Apply, and saving it again.
- Reopened the results in Copy Editor, Explorer and Layout preview after a backend and browser restart against the same disposable data root.
- From `frontend/`, all 216 tests passed. Lint, build, API type generation and the generated-type check passed. Vite reported its chunk size warning.

## Digital copy evidence

2026-12-31 on `hoarder-alpha-0.2` at `6d14c40` with local changes. [Digital access and evidence](../../specs/CATALOG_DATABASE.md#digital-game-copy-evidence) cover redemption, access start, date obtained, installed build, applied update and a manually recorded local report or file digest. Offline checks use the copy’s dated test history.

- At 1200 px in headless Chrome, opened the groups by keyboard, read a field hint, used contextual Help and saved a failed and passing offline check on successive dates. Simulated a lost response after Apply and verified the retry sent identical data with one saved test event. The expected inventory row kept its ID. Copy Editor, Explorer and Layout preview showed the copy’s build `0009/PC` and kept the advertised build `0007` in Info.
- At 390 px in Modern Dark, verified the evidence controls fit. A missing digest value reopened its collapsed group, Cancel preserved the saved fields, and print styling hid access, acquisition and file report details while the installed build stayed visible.
- Switched the disposable item from Digital to Cartridge and back. The copy’s facts and both offline checks remained available. Cleared the evidence, restored a full ZIP and reopened the saved values in all three views after a backend and browser restart.
- Opened and exported a copy of the same disposable collection with the previous build at `6d14c40`. It read the original license, expiry and offline checks. Restoring its export with the current build preserved the extended access and installation evidence.
- The [API regressions](../../../backend/tests/test_entitlements.py) cover schema upgrade, earlier access records, JSON and multipart receipts, independent clears, rejected partial digests, atomic writes and full restore. The focused suite passed four tests.
- From `backend/`, `../.venv/bin/python -m unittest discover -s tests` ran 169 tests with one Windows-only skip and no failures.
- From `frontend/`, all 216 tests passed. Lint, build, generated API types and the drift check passed. Vite reported its chunk size warning.

## Observed game disc pressing

2026-12-31 on `hoarder-alpha-0.2` at `45edaa7` with local changes. Copy Editor records the [observed pressing](../../specs/CATALOG_DATABASE.md#observed-game-disc-pressing) on the individual inventory row. Multiple matrix, mastering and mould readings can be recorded with separate locations.

- At 1200 px in Chrome, used the keyboard to expand the pressing group and read a field hint. Recorded the label code, side, layer count and two matrix marks on a game disc. Recorded a separate label and mastering mark on its bonus disc. Verified the focused control after adding each marking, saved from a collapsed group, and opened contextual Help. A lost response produced an identical retry without duplicate evidence. Explorer and Layout preview kept the expected catalog ID in Info and the observed label and marks under the disc in Copies.
- At 390 px in Modern Dark, the pressing inputs fit. The editor rejected a zero layer count, and Cancel preserved the original count and markings. Reordered expected discs, changed the item format, cleared a pressing and restored a full archive. All three views reopened the restored facts after backend and browser restart.
- The [inventory regressions](../../../backend/tests/test_inventory.py) verify JSON and multipart submissions, independent clears, stable inventory and photo links, schema upgrade, invalid owners and duplicate marks, restart and full restore. The two focused pressing tests passed.
- The previous build at `45edaa7` reopened and exported a copy of the disposable collection. Restoring that archive in the current build preserved the pressing facts and ring markings on both discs.
- The backend suite ran 171 tests with one Windows-only skip and no failures. All 216 frontend tests passed, along with lint, build, generated API types and the drift check. Vite reported its chunk size warning.

## Readable game disc contents

2027-01-01 on `hoarder-alpha-0.2` at `14ae316` with local changes. Copy Editor accepts a manually transcribed [volume ID and on-disc build](../../specs/CATALOG_DATABASE.md#readable-game-disc-contents).

- At 1200 px in Chrome, opened the Disc pressing group with the keyboard and read the Volume ID hint. Entered different values for a game disc and bonus disc, saved with the game disc group collapsed and retried after a lost response. Contextual Help described both fields. Copy Editor, Explorer and Layout preview showed the saved readings on their inventory rows. Info showed the separate intended build.
- At 390 px in Modern Dark, both inputs fit. A whitespace-only volume was rejected and Cancel preserved the saved values. The readings survived reordering the parts, switching the item format, clearing the observation’s details, restoring a full archive and restarting the backend and browser.
- The two focused [inventory tests](../../../backend/tests/test_inventory.py) passed. They cover independent field clears, invalid inputs and owners, preserved photo links and bytes, restart and full restore. They also verify that an upgraded collection can add readings without replacing its earlier pressing.
- On a disposable copy of the walkthrough collection, build `14ae316` reopened the original pressing fields and exported a full archive. The current build restored both discs’ readings from that archive and replayed a pressing-only copy submission from `14ae316` without creating another copy.
- The backend suite ran 171 tests with one Windows-only skip and no failures. All 216 frontend tests passed. Lint, production build, API type generation and the drift check passed. Vite reported its chunk size warning.

## Discoverable part types

2027-01-01 · Working tree on `hoarder-alpha-0.2` at `6db5038`. See [part choices](../../specs/CATALOG_DATABASE.md#choosing-a-game-part-type).

- From frontend, `npm test` passed 219 tests, `npm run lint` passed and `npm run build` passed with the large chunk advisory. Coverage includes all nine item types, custom text, omitted unchanged parts, preset collisions, focus recovery, explicit negative answers, retained details and read-only cartridge evidence. Earlier failures exposed absent component lists in fixtures, nested fieldsets counted as rows and a book fixture used for game observations. Corrected and reran.
- In Chrome at 1200 px with a disposable collection, create a Game Boy Advance game with a custom Booklet part named Play disc and a legacy game part. Link both to a copy. Open Page Editor Help, use Enter on Expected contents and add a blank part. Choose Disc without typing and check the empty count. Remove that draft part. Change Play disc to Disc, enter DVD and choose Not required. Save. In Copy Editor open the cartridge and disc groups using Space and Enter. Save case stamp 001 and volume ID V1.
- At 390 px in Modern Dark, check the picker, disc fields and cartridge stamp fit. Enter disc under Custom, verify the validation message and cancel. Check Copy Editor Help. Restart the browser and backend on the same data and reopen the saved choices and readings. The first read-only view assertion looked for 001 alone. The rendered line includes the label Case stamp. The corrected walkthrough passed, including Download not required and Case stamp 001 in Explorer and Layout preview after restart.
- No backend, API or storage changes. Backend suites and backup restore were not rerun for this UI change.

### Contextual guidance

2027-01-01 · Same working tree. In Chrome, switch the primary platform from Game Boy Advance to blank, Nintendo DS and back. Only Game Boy Advance shows cartridge advice. Switch Catalog between Optical Disc, Digital and blank. Each hint follows its format. Passed at 1200 px. Clearing the platform also removed the hint at 390 px in Modern Dark. Repeated the two-editor save, Help, restart and read-only checks above successfully. From frontend, `npm test` passed 221 tests including the GBA alias and switching to hardware. Lint and build passed with the existing chunk size advisory.

The Expected contents picker now previews choices only before selection. Chrome checks at 1200 px covered a new Cartridge, a legacy Game part and switching to Manual and Disc. The cartridge hint fit at 390 px and omitted disc guidance at both widths. Save, Help, restart and read-only checks passed again. All 221 frontend tests, lint and build passed with the same chunk advisory.

## Observed game disc track layout

2027-01-01 on `hoarder-alpha-0.2` at `36b0635` with local changes. Copy Editor stores one [track layout transcription](../../specs/CATALOG_DATABASE.md#observed-game-disc-track-layout) per observed disc in the counted Disc pressing group.

- In Chrome at 1200 px with a disposable collection, selected the expected Disc in Page Editor, checked its guidance and switched the draft to Manual to see the guidance disappear. Opened contextual Help in both editors. Used the keyboard to open Disc pressing and read the Track layout hint. Saved `01 Data (Mode 1), 02–05 Audio` on the game disc and `01 Audio` on the bonus disc. Collapsing the game disc group kept the draft. Retrying after a lost response sent the same inventory data.
- At 390 px in Modern Dark, checked that the inputs fit, rejected whitespace in Track layout and cancelled edits. After reordering parts and switching formats, both readings were still present. Reclassifying the game disc made its reading read-only and editing the part notes preserved it. Cleared the game disc’s pressing and restored a full archive. Copy Editor, Explorer and Layout preview displayed both readings after the backend and browser restarted.
- The [inventory regressions](../../../backend/tests/test_inventory.py) cover exact transcription, invalid values and owners, independent clearing, upgraded collections, row IDs, photo links and bytes, retries and full restore. The [Copy Editor regression](../../../frontend/tests/owned-copies.test.mjs) checks the exact inventory write when clearing only Track layout with the group collapsed.
- Build `36b0635` reopened a disposable copy of the collection and exported a full archive. Restoring it with the current build recovered both layouts. A pressing-only submission produced identical receipt input on both builds.
- Backend `python -m unittest discover -s tests` ran 171 tests with one Windows-only skip. Frontend `npm test` passed all 222 tests. Lint, build, type generation and the API drift check passed. Vite reported its existing chunk size advisory. Local documentation links, fragments and `git diff --check` passed.

## Expected cartridge family

2027-01-01 on `hoarder-alpha-0.2` at `8a84f7e` with local changes. See [expected cartridge family](../../specs/CATALOG_DATABASE.md#expected-cartridge-family).

- In Chrome at 1200 px, used the keyboard to open Cartridge details and read the field hint. Recorded Game Boy Advance Game Pak on a legacy Game part and entered a custom family on a new Cartridge part. Changing the new part to Manual kept the draft and blocked saving the new family with focus on Part type. Choosing Cartridge again enabled a save from the collapsed group. Contextual Help in both editors explained where the shared fact belongs.
- At 390 px in Modern Dark, the family input fit and Cancel preserved the saved value. Moved the bonus part ahead of the main cartridge, reclassified it, cleared its retained family and restored a full archive. Explorer, Layout preview and Copy Editor showed both families after backend and browser restart. The linked GBA case stamp remained on the original copy throughout.
- The [edition regression](../../../backend/tests/test_editions.py) covers exact transcriptions, invalid inputs and owners, unchanged copy observations, retries, ordering, independent clears, unused part cleanup and backup validation. A separate schema 4 fixture upgraded, accepted a family and reopened with its original copies intact. The [Page Editor regression](../../../frontend/tests/editor-controls.test.mjs) checks focus on a type mismatch and the exact accepted write after switching back.
- Build `8a84f7e` updated a part’s purpose and exported a full archive from a disposable copy of this collection. The current build restored that edit, both families and the original case stamp.
- Backend `python -m unittest discover -s tests` ran 172 tests with one Windows-only skip. All 223 frontend tests passed. Lint, production build, API type generation and the drift check passed. Vite reported its existing chunk size advisory. Documentation links, fragments and `git diff --check` passed.

## Expected cartridge territory code

2027-01-01 on `hoarder-alpha-0.2` at `740fcc9` with local changes. See the [territory field contract](../../specs/CATALOG_DATABASE.md#expected-cartridge-territory-code).

- In Chrome at 1200 px, opened Cartridge details by keyboard on a legacy Game part with a saved family and no territory. Read the Territory code hint and entered `007 / USA`. Added a Cartridge part and entered `JPN`. Changing it to Manual retained the draft and blocked saving the new code with focus on Part type. After switching back, saved with Cartridge details collapsed. The request kept the first part’s family and Printed code. Contextual Help in both editors described the shared field.
- At 390 px in Modern Dark, checked input fit and cancelled a territory edit. Moved the bonus part up, reclassified it, and cleared its territory without clearing its family. A full restore recovered both codes. Explorer, Layout preview and Copy Editor reopened the territories and original copy case stamp after backend and browser restart.
- The [edition regression](../../../backend/tests/test_editions.py) checks family-only records, exact transcriptions, invalid values and owners, retries, preservation of existing copy records, cleanup and full restore. The [Page Editor regression](../../../frontend/tests/editor-controls.test.mjs) checks the exact territory-only clear of a retained code.
- Build `740fcc9` reopened and edited a part’s purpose in a disposable copy of the collection, then exported a full archive. The current build restored that edit, both territory codes and the original copy case stamp.
- A schema 4 fixture upgraded, accepted a territory-only part, and reopened with its original copies intact.
- Backend `python -m unittest discover -s tests` ran 172 tests with one Windows-only skip. All 224 frontend tests passed. Lint, production build, API type generation and the drift check passed. Vite reported its existing chunk size advisory. Local links, fragments and `git diff --check` passed.

## Expected cartridge specifications

2027-01-01 on `hoarder-alpha-0.2` at `c9b59d3` with local changes. The [game checklist](../../specs/ALPHA_0_2.md#format-implementation-checklist) now covers the expected cartridge product code and specifications.

- In Chrome at 1200 px, opened Cartridge details using the keyboard. Started with an existing family and territory, an unknown clock and blank technical fields. Saved a printed revision, expected board, EEPROM, an explicit Absent clock, no sensors and link cable support. Used Printed code for the product code. The GBA copy kept its separately observed PCB revision, software revision and save report. Help in both editors identified where to record each fact.
- Changed a second Cartridge to Manual and verified that the draft remained read-only and Save focused Part type. Switched it back and retried an interrupted save from the collapsed group with the same request. In Modern Dark at 390 px, all six new controls fit and Cancel preserved the saved revision and clock.
- Reordered and reclassified the second part, cleared just its clock and restored a full archive. Explorer, Layout preview and Copy Editor reopened the saved specifications after backend and browser restart. Both editors retained the original copy and inventory IDs.
- The [backend regression](../../../backend/tests/test_editions.py) checks family-only records, strict clock values, invalid inputs, independent clears, cleanup, retries, preserved copy evidence and full restore. The [frontend regression](../../../frontend/tests/editor-controls.test.mjs) checks the exact request, a counted false value and validation focus when an edited clock becomes read-only.
- A schema 4 fixture upgraded and reopened a printed revision and Absent clock with the original copies intact. Build `c9b59d3` edited an unrelated part field in the disposable collection and exported a full archive. Restoring it with the current build recovered those specifications and the copy’s own PCB reading.
- Backend `python -m unittest discover -s tests` ran 172 tests with one Windows-only skip. All 225 frontend tests passed. Lint, production build, type generation and the API drift check passed. Vite reported its existing chunk size advisory. Local links, fragments and `git diff --check` passed.

## Window redesign

2027-01-01 on `hoarder-alpha-0.2` at `b87c028` with local changes. [Before and after screenshots](../../development/windows/index.html) show the five updated windows. The main menu and Collection Manager stay expanded by owner request. On narrow screens, scroll past them to reach Copy Editor.

Chrome used a disposable seeded collection at 1200 × 800 in Brick and 390 × 844 in Modern Dark. A new browser and restarted backend reopened the same disposable storage.

- Tracker required a selection in the new picker. Added Lighthouse Lines, opened search editing and cancelled. Shopping List showed the edition, platform and format. The Unchecked filter had two searches before Mark checked and one afterward. The saved change and added item reopened after restart. Expanded a hostname with Enter. No live marketplace tabs were opened.
- Page Editor opened contextual Help. Set separate IDs and accessories on both Lighthouse Lines discs. Alt+Down moved Game disc to second place. Saving kept the original part ID and the complete owned copy response. Layout preview reads saved data, so the initial attempt to find an unsaved ID there timed out. After saving, Layout preview and Explorer showed the IDs. At 390 px, clearing the bonus disc requirement and cancelling preserved the saved value. After restart the bonus disc still had 0123-B and “None”, and the game disc had 0123-A and “USB adapter”. Cleared the bonus requirement and saved. It reopened blank with the ID intact.
- Copy Editor showed the copy number, part statuses and quantities. Expanded the first cartridge’s options, edited its notes, closed the group and switched to Photos and back. The draft survived. Cancel preserved the original note after restart. Service & tests exposed Add test result.
- Used Enter to clear and select all ten text-only barcode entries. Space excluded one. Print media emulation showed nine entries and hid the controls. Reopening selected all ten. This check did not repeat the earlier [PDF decoding](BARCODES.md#barcode-printing) or use a physical printer or scanner.

From backend, `../.venv/bin/python -m unittest discover -s tests` ran 173 tests with one skip and no failures. The first run exposed old response expectations. Upgrade tests now check the three additional fields are null for the original fixture. Starlette reported its TestClient deprecation warning. From frontend, `npm test` passed 232 tests. Lint, build, API generation and the generated type check passed with the existing Vite chunk size warning. Only the wanted item summary changed in the generated contract.

## Game platform and format choices

2027-01-02 · Local changes on `hoarder-alpha-0.2` at `a65aae2`. [Matrix](../../specs/ALPHA_0_2.md#game-platform-and-format-matrix) · [Regression tests](../../../backend/tests/test_game_matrix.py)

- From `backend`, run `python -m unittest discover -s tests -p test_game_matrix.py`. A fresh collection offered the 30 expected platforms and three game formats. With Harbor Console, Data tape and a blank choice on each axis, all 32 × 5 combinations reopened under their original item numbers through the API. This checks storage and independent selection. It makes no claim about hardware compatibility.
- A second game changed from Game Boy Advance and Cartridge to Nintendo DS and Digital, then to both blank. The same copy retained its inventory row, case stamp 007 and AXVE header at revision zero through both changes and restart.
- In Chrome at 1200 px, open example #15 in Page Editor on disposable storage. Select Nintendo DS on General and Cartridge on Catalog. Check the directions to Cartridge details, open Help with Enter and save with Enter. The expected discs and owned copies remained identical. Restart FastAPI and reopen at 390 px in Modern Dark. Both choices and the directions returned. Open Help, clear Format and check the directions disappear. Cancel kept the saved item unchanged. The document fit both widths.

## Required game parts

2027-01-02 · Follow-up on `a65aae2`. This supersedes the earlier Catalog directions. [Editor rules](../../specs/CATALOG_DATABASE.md#choosing-a-game-part-type)

- In Chrome at 1200 px with disposable example #15, use Right Arrow from General to Catalog, choose Optical Disc and then Cartridge, and use Right Arrow to Edition. Expected contents opened with the cartridge selected. Its type, optional checkbox and Remove part were disabled. Rename the cartridge and open Help and Save with Enter.
- The first check missed the sample manual. After checking the seed, repeat the format switch and rename. The saved record contained the two original discs, manual and one cartridge. Copy inventory stayed identical. After restarting FastAPI, reopen at 390 px in Modern Dark, check the name, controls and Help, clear Format and cancel. The saved response stayed identical. Both document widths matched their viewports.
- Frontend tests cover an untouched suggestion, edited mixed media, required controls, a legacy Game part linked to inventory, retry payloads, setup on older records and tab navigation.

## Multiple game editions

2027-01-02 · Uncommitted changes on `hoarder-alpha-0.2` at `a65aae2`. [Current edition contract](../../specs/CATALOG_DATABASE.md#multiple-item-editions) · [Storage tests](../../../backend/tests/test_item_editions.py) · [Editor tests](../../../frontend/tests/editor-controls.test.mjs)

The game format and platform controls moved to Edition after the earlier single-release walkthroughs. Catalog now holds game classifications. All walkthroughs used disposable storage.

1. Seed examples with `python -m app.db.seed --examples`. Lighthouse Lines has one boxed PC copy and one Nintendo Switch download. In Chrome at 1200 px, use Right Arrow from General through Catalog to Edition. Select the second release and verify Harbor Store. Add Handheld blue on Game Boy Advance with Cartridge, printed code ABCD-99, and a fourth Digital edition with Blue store. Switch back with the keyboard and save. One game now has four releases.
2. Reopen Page Editor. Check Help and select the cartridge in Layout preview. Open Copy Editor, select the cartridge, verify the expected code in Inventory and save a copy with the note Travel unit. The cartridge copy returned its release ID. The original inventory was unchanged. Explorer showed the note on the cartridge only.
3. Restart FastAPI and open at 390 px in Modern Dark. Check the stored code, cancel a rename and repeat Help, preview, copy and Explorer comparisons. The edition list measured 68 px high with 98 px of scrollable content at both widths. The document matched each viewport.
4. Edit only the cartridge barcode and date. Switch to another draft before saving. Check the prior copy and other editions, open Print barcodes from the cartridge and switch back to the empty barcode list on the first release. No physical printing.

**Checks** — From backend, `python -m unittest discover -s tests` ran 177 tests with one Windows-only skip. The focused suite `python -m unittest discover -s tests -p test_item_editions.py` passed again after adding schema 5 database ZIP restore. The example suite compared the two editions after full restore. Two historical test builders initially retained the schema 6 link table. They now recreate the correct older shapes. The seed uses the digital provider field.

From frontend, `npm test` passed all 237 tests. `npm run lint`, `npm run build`, `npm run generate:types` and `npm run check:types` passed with the backend interpreter used for type generation. Vite reported a large bundle warning. The draft tests cover switching releases, exact writes, retry identity and component undo. A barcode-only regression exposed an unnecessary null platform write. The editor now treats a missing platform and blank selection alike.

## Editions for every item type

2027-01-02 · Local changes on `hoarder-alpha-0.2` at `a65aae2`. [Schema 7](../../specs/CATALOG_DATABASE.md#multiple-item-editions) · [Storage tests](../../../backend/tests/test_item_editions.py) · [Editor tests](../../../frontend/tests/editor-controls.test.mjs)

- The three-row list and edition-specific form now apply to books, games, films, board games, journal issues, figurines, miniatures, LEGO sets and hardware. Tests exercised all nine types with separate copies, updated edition facts and reopening. Wrong subtypes and incomplete hardware were rejected. A schema 6 fixture retained its game edition key, ID and copy. The schema 5 database ZIP restored into schema 7. The full demo restore compared both book and game releases.
- In Chrome at 1200 px on disposable seed data, use arrow keys to open Edition for Dune. Compare the paperback (544 pages) and illustrated hardcover (600). Add a pocket edition (718) and a digital edition. Return to the pocket draft, check its page count and save. Four entries scrolled in a 68 px list. Open Help, compare the pocket edition in Layout preview and add a copy to it in Copy Editor. Explorer showed its note only on that edition.
- Restart FastAPI on the same disposable root. Repeat at 390 px in Modern Dark. Cancel a change to the pocket page count and verify the saved value, other editions and original copy. The document fit both viewport widths.
- From backend, `python -m unittest discover -s tests` ran 180 tests with one Windows-only skip. From frontend, all 238 tests passed with `npm test`. Lint, production build, type regeneration and `npm run check:types` passed. Vite reported its large bundle warning.
