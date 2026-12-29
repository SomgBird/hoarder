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

Service information here is free text in Part notes. Structured service events, private identifiers and verification of the remaining backup scopes are still open. The walkthrough did not compare photo bytes or exercise Tracker searches.
