# Pre-alpha 0.10 verification evidence

Pre-alpha **0.10 is complete** on **2026-11-30**, branch `hoarder-pre-alpha-0.10`, release version **`0.10.0-pre-alpha`**. Both disposable-collection walkthroughs passed: all five build steps, connected restart, keyboard/contextual Help and older-collection upgrade. No blocking defect or missing Help was found. Application behavior was verified at `7e04188` with frontend version `0.9.0-pre-alpha`; closeout adds the release version and a newline-portable API type checker. Final checks and rebuilt About verification passed. The final pre-alpha commit includes the release changes and evidence together; integration and publication revisions are recorded in PLAN.md.

## Release closeout

| Check | Result |
| --- | --- |
| Backend: `python -m unittest discover -s tests` from `backend/` | 81 run, 80 passed, 1 skipped for Windows symlink privilege error 1314; covers fresh/upgraded storage and shared media |
| Frontend: `npm test` from `frontend/` | All 144 passed |
| `npm run lint` | Passed, including after the API-checker fix |
| `npm run check:types` with backend environment Python in `PYTHON` | Passed; generated API content unchanged |
| `npm run build -- --outDir ../data/demo-0.10/frontend-dist` with `VITE_API_BASE=http://127.0.0.1:8010` | TypeScript and production build passed |
| About in rebuilt production app | Shows `Version 0.10.0-pre-alpha` at 1200 px and 390 px; no horizontal overflow |
| `git diff --check` and retained evidence links | Passed |

The first API type check falsely reported stale types because Git had checked out the generated file with CRLF. Regeneration showed no semantic diff. The checker now normalizes CRLF to LF for comparison. Focused verification accepted a CRLF checkout, rejected an intentionally changed disposable file and passed after restoring it. Generated content was restored; the fix changes only newline comparison in `frontend/scripts/generate-types.mjs`.

The full collector path passed on the fresh collection: game/book cataloging and search, two graded copies with a shared photo, article/gallery, franchise membership, book layout/note/Paper theme and gallery-first exhibit with article/franchise links. All records and originals survived restart. Keyboard navigation and contextual Help preserved a three-field unsaved draft; Cancel restored the original exhibit. A copied actual 0.8 collection preserved its complete original item fields, explicit false ownership and cover bytes, then retained a newly authored article/link across restart.

Final fingerprints still match all **863** user collection files, **two** original 0.8 fixture files and **six** fresh-walkthrough files. The upgraded copy's original cover and item fields also match its pre-upgrade snapshot. No application behavior code changed during this release's walkthrough; closeout changed VERSION and the API-checking tool only.

Known limitations: the existing Windows symlink test skip, Starlette TestClient deprecation and Vite large-chunk warning remain. The native browser bridge was unavailable, so inspected screenshots and keyboard evidence came from isolated headless Chrome via local DevTools. Runtime databases/media are ignored and must be recreated or transferred separately between machines. Branch integration and publication are tracked in PLAN.md; no release tag was requested.

- [About with release version, desktop](about-release-desktop.png)
- [About with release version at 390 px](about-release-mobile.png)
- [Final commands, counts, version observations and preservation results](release-verification.json)

## Collection and results

| Record | Explorer address | Saved details |
| --- | --- | --- |
| Harbor Routes | `collection://item/1` | Video game, PC, uploaded game cover |
| Harbor Routes: Field Guide | `collection://item/2` | Book, 224 pages, uploaded book cover |

Both records belong to the **Harbor Routes** franchise. At the first-step checkpoint neither had recorded copies. Step 2 added the game's two copies described below; the book still has none. The names and covers are fictional disposable fixtures.

Created both items through the New Page Wizard and Page Editor, including creating the franchise by name, selecting it for the second item and uploading each cover. The default icon generation also succeeded.

- Searching **Field Guide** returned only the book. Opened the result and read its page count, franchise, description and cover.
- Cleared the search and used **View → Categories → Video game**. Only the game appeared. Opened it and read its PC platform, franchise, description and cover.
- Inspected the production app at 1200 px and 390 px. Mobile document width stayed at 390 px; the collection and Explorer stacked vertically and item sections remained readable.
- Stopped and restarted the isolated backend, reloaded Chrome and reopened both addresses. Compared complete item responses and SHA-256 hashes of both covers and both generated icons with the pre-restart snapshot; all matched. Search/category results remained correct.
- Compared every file in the user's `backend/data/` with its initial fingerprint: all **863 files** were unchanged.

No application defect was found. The production build and `git diff --check` passed. Application source was unchanged; this checkpoint adds documentation, fixtures and evidence only. The build retained the existing large-chunk warning.

## Retained evidence

- [Book found by title, desktop](book-search-desktop.png)
- [Game found by category, desktop](game-category-desktop.png)
- [Category result at 390 px](game-category-mobile.png)
- [Book page at 390 px](book-mobile.png)
- [Game page at 390 px](game-mobile.png)
- [Exact saved item responses and cover/icon hashes](step-1-snapshot.json)
- Fixture covers: [game](fixtures/game.png), [book](fixtures/book.png)

The standard browser bridge returned Windows error 2, “Computer Use native pipe is unavailable.” A separate headless Chrome 158 profile and local DevTools connection performed the browser checks. The isolated production build used `VITE_API_BASE=http://127.0.0.1:8010`.

## Owned copies: step 2

Opened **Copies** from the game's Explorer toolbar, keeping Collection Manager beside Copy Editor. All changes below were made through the app.

| Copy | Grade | Condition notes | Copy notes | Photo |
| --- | --- | --- | --- | --- |
| #1 | Good | Worn box: split at the lower-left corner. | Demo copy A - boxed edition. | `worn-box.png`, caption “Split lower-left box corner (disposable demo image).” |
| #2 | Like New → Very Good | Empty | Demo copy B - spare copy. | None |

Saved copy #2 as Like New, reopened it and changed its grade to Very Good. Copy #1's full API response, including its condition, photo identity/path and caption, remained identical across that edit. The worn-box image is a [synthetic fixture](fixtures/worn-box.png), visibly labeled as disposable test imagery.

- **Owned** returned only the game, with a recorded-copy count of **2**. The game's stored manual `is_owned` flag stayed false, confirming that the recorded copies supply its effective ownership. **Not owned** returned only the book.
- Reopened each copy's General tab and copy #1's Photos tab. Checked grades, separate condition/copy notes, filename and photo description. Cancelled these unchanged forms. Opened the original in Image Viewer and checked its filename and caption.
- Used **View in Explorer** and read both copies, the revised grade, worn-box note and captioned image in the read-only item page.
- Checked Copy Editor's list/details and General form at **390 px**. Document width remained 390 px with no horizontal overflow; the form and detail panels scroll within their available space. Desktop checks used 1200 px.
- Restarted the backend and reloaded Chrome. Reopened copy #1 with Enter, moved to copy #2 with ArrowDown and opened it with Enter, then opened copy #1's saved photo again. Both grades, all notes and the image/caption survived.
- Compared the full saved item/filter responses and all **five** media hashes with the pre-restart snapshot: exact match. Both items' original catalog fields and the four cover/icon hashes from step 1 were preserved. All **863** user collection files and every file of the separate older fixture were unchanged.

No application defect was found or source changed. Reused the existing production build; no new automated suite run was needed for documentation/evidence-only changes. `git diff --check` passed.

Step 2 evidence:

- [Owned filter and both copies, desktop](copies-owned-desktop.png)
- [Original image and caption in Image Viewer](copy-photo-desktop.png)
- [Copy list and details at 390 px](copies-mobile.png)
- [Copy form at 390 px](copy-form-mobile.png)
- [Saved responses, ownership results, grade change and five media hashes](step-2-snapshot.json)
- [Synthetic worn-box fixture](fixtures/worn-box.png)

## Article: step 3

Created **Harbor Routes: Copy notes** at `collection://article/1` through **Authored pages → Create an article…**, the Article wizard and Page Editor. All authoring and link/image selection used the app.

The saved text is:

> Harbor Routes is represented here by a PC game and its illustrated field guide.
>
> Copy #1 has a split at the lower-left box corner. The shared image records that detail; copy #2 is graded Very Good.

The article's three blocks are text, an item link to **Harbor Routes** (#1), and a gallery. Chose the game by title in the item picker. Found `worn-box.png` in the existing-image picker by filename and selected the image attached to copy #1. Its gallery caption is **Copy #1 - split lower-left box corner. Shared with the copy record.** The gallery references exactly the existing photo path, with no new upload. The copy retains its original, separate caption.

- Opened the saved article from **Authored pages**, followed its game link and returned using **Back**. The game page still showed both copies, their grades and the worn-box note/photo.
- Checked two-paragraph rendering, the gallery caption and opening the original in Image Viewer. Reopened Page Editor, checked the saved title/text/link/caption, then cancelled without changes.
- Inspected the article/list at **1200 px** and the article, gallery and Image Viewer at **390 px**. The mobile article and reopened editor had document width 390 px, with no horizontal overflow. Image Viewer kept its original-size image in a scrollable viewport.
- Restarted the backend and reloaded Chrome. Opened the article from Authored pages with Enter, followed the game link with Enter, returned with Back and opened the gallery original with its article caption again.
- Compared complete article/list responses, block IDs and all five original media hashes with the pre-restart snapshot: exact match. Both catalog/copy responses and the source photo caption were unchanged. All **863** user collection files and every file of the separate older fixture remained unchanged.

No application defect was found or source changed. Reused the existing production build; no new automated suite run was needed for documentation/evidence-only changes. `git diff --check` passed.

Step 3 evidence:

- [Article text, game link and captioned gallery, desktop](article-desktop.png)
- [Article in Authored pages, desktop](authored-article-desktop.png)
- [Article at 390 px](article-mobile.png)
- [Gallery and caption at 390 px](article-gallery-mobile.png)
- [Gallery original and article caption in Image Viewer at 390 px](article-image-mobile.png)
- [Saved article/list responses, item/copy preservation and five media hashes](step-3-snapshot.json)

## Franchise and book layout: step 4

Opened the existing **Harbor Routes** franchise from its link on game #1, then used Explorer's **Edit** command to author its introduction. The saved page keeps the existing identity, `collection://franchise/1`, and has both the game and book as members.

The saved introduction is:

> Harbor Routes brings together a coastal exploration game and its illustrated field guide.
>
> This collection pairs the PC release with the companion book, with copy notes documenting the condition of each game copy.

Followed the franchise's book link to **Harbor Routes: Field Guide** (#2) and returned with **Back**. Opened the book again, entered Page Editor's **Layout** tab and focused the Owned copies block. Pressing **Alt+Up** moved it above Description. Added a text block, moved it between Owned copies and Description, and selected **Paper**.

The saved note is:

> Collector note
> Read this field guide alongside the PC game. Keep the illustrated pages with the boxed edition.

The main column's order is **Info → Owned copies → Collector note → Description**. The sidebar retains **Cover → Languages → Barcodes**, with empty sections omitted from rendering as before. All six built-in sections are stored once; the new note adds a seventh block.

- Compared the preview with the saved Explorer page: block order, note/catalog text, Paper theme and computed background matched exactly. The book's original address remains `collection://item/2`.
- Opened the game through the franchise member list and confirmed it retained **Classic**. The book's Paper appearance is independent.
- Inspected the franchise, layout preview and saved book at **1200 px**; inspected the franchise, saved book and reopened Layout controls at **390 px**. Document width remained 390 px with no horizontal overflow. Checked the saved theme/note/order in the editor and cancelled without changes.
- Restarted the backend and reloaded Chrome. The book still matched its original preview. Opened the franchise from **Authored pages** with Enter, followed the book member with Enter and returned using Back; the introduction and both members remained present.
- Exact saved responses, all **seven block IDs** and all five original media hashes matched the pre-restart snapshot. The book's page count, catalog description, cover and all other catalog fields were unchanged. The game/copies and article were unchanged. All **863** user collection files and every file of the older fixture were unchanged.

No application defect was found or source changed. Reused the existing production build; no new automated suite run was needed for documentation/evidence-only changes. `git diff --check` passed.

Step 4 evidence:

- [Franchise introduction and members, desktop](franchise-desktop.png)
- [Book layout preview, desktop](book-layout-preview-desktop.png)
- [Saved book with Paper theme and note, desktop](book-paper-desktop.png)
- [Franchise introduction and members at 390 px](franchise-mobile.png)
- [Saved book and note at 390 px](book-paper-mobile.png)
- [Reopened Layout controls at 390 px](book-layout-mobile.png)
- [Saved franchise/layout responses, preserved records and five media hashes](step-4-snapshot.json)

## Custom exhibit: step 5

Created **Harbor Routes: Collection exhibit** at `collection://custom/1` through **Authored pages → Create a custom page…**, the Custom page wizard and Page Editor.

Added the text first, followed by a gallery and two links. Selected the existing game cover and `worn-box.png` from the image picker, in that order. Selected the article and franchise by kind and title in the link picker. Focused the gallery block and pressed **Alt+Up** to move it above the text; keyboard focus stayed on the moved block. Saved this sequence:

| Position | Block | Saved content |
| --- | --- | --- |
| 1 | Gallery | Game cover, caption **Harbor Routes PC game cover.**; worn-box image, caption **Copy #1 - worn lower-left box corner.** |
| 2 | Text | Two paragraphs shown below |
| 3 | Article link | **Harbor Routes: Copy notes**, article #1 |
| 4 | Franchise link | **Harbor Routes**, franchise #1 |

The saved text is:

> Explore Harbor Routes through its PC game, companion field guide and individual game copies.
>
> The copy-notes article documents condition, while the franchise page connects the game and book.

- Opened the saved exhibit from **Authored pages**, followed both page links and returned with **Back**. The article retained its text/photo/game link; the franchise retained its introduction and both members.
- Reloaded Chrome and verified the gallery still renders immediately after the title, before the text and page links. Reopened the editor and checked all four block UUIDs, sequence, image order, captions and targets; cancelled without changes.
- Inspected the exhibit/list at **1200 px** and the exhibit gallery, lower text/links and editor at **390 px**. Mobile gallery images stack above the text and the document width remained 390 px with no horizontal overflow.
- Compared complete custom-page/list responses with the first saved snapshot: exact match. The four editor-assigned UUIDs were preserved by the reorder and reopening. Both entries reuse existing originals; exhibit captions are independent of the article and copy captions.
- Existing item/copy/article/franchise responses, including the book's Paper layout and note, were unchanged. All five original media hashes, **863** user collection files and every file of the older fixture were unchanged. No new image upload was made.

No application defect was found or source changed. Reused the existing production build; no new automated suite run was needed for documentation/evidence-only changes. `git diff --check` passed. This checkpoint verifies exhibit save/reload; the full connected-workflow backend restart is the next roadmap check.

Step 5 evidence:

- [Saved exhibit with gallery above text and both links, desktop](exhibit-desktop.png)
- [Exhibit in Authored pages, desktop](authored-exhibit-desktop.png)
- [Exhibit gallery at 390 px](exhibit-mobile.png)
- [Exhibit captions, text and links at 390 px](exhibit-links-mobile.png)
- [Reopened exhibit editor at 390 px](exhibit-editor-mobile.png)
- [Saved exhibit/list responses, preserved records and media hashes](step-5-snapshot.json)

## Connected restart verification

Started the stopped disposable backend on port 8010 with a new process (6772), served the existing production build and reloaded Chrome with cache bypass. Through the interface, opened **Home → Authored pages → Harbor Routes: Collection exhibit**. Followed this connected path:

1. Exhibit → **Harbor Routes: Copy notes** → game #1. The article retained its paragraphs, shared photo and independent gallery caption. The game retained its PC platform, cover, Good copy #1, Very Good copy #2, separate notes and loaded worn-box photo.
2. **Back → Back** to the exhibit → **Harbor Routes** franchise → book #2. The introduction and both franchise members remained. The book retained its cover, 224 pages and **Info → Owned copies → Collector note → Description** main-column order.
3. **Back → Back** returned from the book through the franchise to the exhibit.

The exhibit still places its game-cover/worn-box gallery and two captions above its text, article link and franchise link. All originals loaded. The reopened book's rendered text, block order, Paper theme and computed background (`rgb(233, 221, 196)`) matched the original pre-save preview exactly. Checked the reopened book and exhibit at a 390 px viewport: document content width was 373 px with the vertical scrollbar, with no horizontal overflow. Inspected the gallery, lower text/links and book's upper sections.

Ran the existing disposable verifier (`python data/demo-0.10/verify-step-5.py` from the repository root, using the backend Python environment). Complete custom-page/list, item/copy, article and franchise responses matched [step-5-snapshot.json](step-5-snapshot.json), including every block ID, sequence, caption and link target. All five original media SHA-256 hashes matched. All **863** user collection files and every file of the older fixture remained unchanged, compared with their pre-walkthrough fingerprints.

No application defect was found or source changed. Reused the existing production build and application test baseline; `git diff --check` passed. The native browser bridge and Windows automation helper still returned Windows error 2. The walkthrough used the existing local DevTools helper with an isolated headless Chrome profile; Chrome required launch outside the restricted shell because its GPU process crashed inside it.

Restart evidence:

- [Exhibit after restart, desktop](reopen-exhibit-desktop.png)
- [Article reached from the exhibit, desktop](reopen-article-desktop.png)
- [Game reached from the article, desktop](reopen-game-desktop.png)
- [Franchise reached from the exhibit, desktop](reopen-franchise-desktop.png)
- [Book with saved Paper layout, desktop](reopen-book-desktop.png)
- [Reopened exhibit gallery at 390 px](reopen-exhibit-mobile.png)
- [Reopened exhibit captions, text and links at 390 px](reopen-exhibit-links-mobile.png)
- [Reopened book at 390 px](reopen-book-mobile.png)
- [Browser observations and exact book/preview comparison](reopen-verification.json)

## Keyboard navigation and contextual Help

Used real browser keyboard input through DevTools: Tab, Shift+Tab and Enter, without pointer clicks or scripted focus. From Explorer Home, reached **Authored pages**, opened **Harbor Routes: Collection exhibit**, followed **Harbor Routes: Copy notes**, then reached Explorer's **Back** button with Shift+Tab and activated it with Enter. The exhibit returned at `collection://custom/1`, with its gallery and both page links intact. From the Home toolbar button, the path used 4 Tabs to Authored pages, 3 to the exhibit, 3 to the article link, and 6 Shift+Tabs to Back. These counts describe this disposable session, not an application shortcut.

Keyboard-opened the exhibit editor and changed three unsaved fields:

| Field | Disposable draft value |
| --- | --- |
| Title | Harbor Routes: Collection exhibit - unsaved Help check |
| First image caption | Unsaved caption - keyboard and Help check. |
| Text | Unsaved collector draft. **(paragraph break)** Keep this text while contextual Help is open. |

Reached the title-bar question mark with Shift+Tab and pressed Enter. A separate Help window opened `/help?topic=edit-item&window=1`. The **Editing an item** topic covers custom-page text/gallery/link blocks, reordering with Alt+Up/Down, Save and Cancel. Returning to the original editor preserved the complete form values, original URL and all four block IDs exactly. The stored exhibit response still matched the saved baseline while the draft was open.

Inspected the focused exhibit link, unsaved editor and contextual Help at 1200 px. At 390 px, inspected Help and the returned editor's title, captions and text; document widths were 390 px for Help and 373 px for the editor with its vertical scrollbar. Neither had horizontal document overflow. Help's topic tree has its own scroll area. Keyboard Cancel discarded the unsaved edit and returned to the original exhibit address. Its complete saved response still matched [step-5-snapshot.json](step-5-snapshot.json).

The existing disposable verifier passed again: all saved page/item/copy responses and five media hashes matched the exhibit snapshot; all **863** user collection files and every older-fixture file were unchanged. No product defect or missing guidance was found, so no application source or Help text changed. Reused the existing production build and application test baseline; `git diff --check` passed. The native browser bridge again returned Windows error 2; the isolated headless Chrome/DevTools fallback performed the walkthrough.

Keyboard/Help evidence:

- [Keyboard-focused exhibit article link, desktop](keyboard-exhibit-desktop.png)
- [Unsaved title, caption and text before Help, desktop](help-draft-desktop.png)
- [Contextual editing Help, desktop](contextual-help-desktop.png)
- [Returned unsaved title and caption at 390 px](help-return-draft-mobile.png)
- [Returned unsaved text and Cancel at 390 px](help-return-text-mobile.png)
- [Contextual Help at 390 px](contextual-help-mobile.png)
- [Keyboard focus traces, exact draft comparison and cancellation result](keyboard-help-verification.json)

## Older-collection upgrade verification

Copied the original database and media created by **0.8 revision `9f08747`** into `data/demo-0.10/older-upgraded/backend/data/`, beneath backend code archived from **`7e04188`**. The copied files matched the original fixture byte for byte before first startup. The original `older-0.8/` fixture and [pre-upgrade snapshot](older-before-upgrade.json) remain unchanged. Ran the upgraded copy on port 8010 with the same isolated production frontend; the fresh-walkthrough backend was stopped.

Opened **Harbor Routes: Legacy Atlas** at its original `collection://item/1` address. The full original item response matched the snapshot after excluding the newly added `page_layout: null` field. This includes its 176 pages, title/language, description, cover path, empty copies and explicit **`is_owned: false`**. Its original cover SHA-256 remained `ab94a56e211d5d7c4017736a024da959bfd8418cd1aefcb4932e37cfe4644b57`. Explorer used **Classic**, with Info → Description → Owned copies in the main column and Cover in the sidebar. Empty Languages/Barcodes remain omitted from rendering.

Through **Home → Authored pages → Create an article…**, the Article wizard and Page Editor, created **Harbor Routes: Legacy Atlas reading note** at `collection://article/1`. Entered two paragraphs and selected the original book by title in the item picker. Saved, followed its link to item #1 and returned with Back.

Stopped and restarted the upgraded backend after capturing complete saved responses. Reloaded Chrome with cache bypass, found the article from Authored pages, opened it with Enter, followed the book link with Enter and returned using Back. Complete item/article/list responses, both article block IDs, text/order and resolved target title matched the pre-restart baseline. The original item fields and cover bytes still matched the 0.8 snapshot. SQLite `PRAGMA integrity_check` returned `ok`. Startup added exactly the six custom-page/item-layout tables while retaining all original tables.

Inspected the original item, linked-page editor and restarted item/article at 1200 px, then both reopened pages at 390 px. Document widths were 373 px with a vertical scrollbar; no horizontal document overflow. No product defect or missing guidance was found, so no source or Help changes were needed.

Ran `python data/demo-0.10/verify-upgrade.py` from the repository root with the backend Python environment. It verified the original fields/ownership/cover, exact saved responses across restart, new link/block IDs, schema additions, SQLite integrity and browser observations. All **863** user collection files, both original 0.8 fixture files and all **six** fresh-walkthrough files retained their pre-upgrade fingerprints. `git diff --check` passed. Reused the existing production build and application test baseline because no application source changed. The native browser bridge still returned Windows error 2; isolated headless Chrome/DevTools performed the walkthrough.

Upgrade evidence:

- [Original item opened with current code, desktop](upgraded-item-desktop.png)
- [New article linking the existing item in Page Editor](upgrade-link-editor-desktop.png)
- [New article before the verified restart](upgrade-article-desktop.png)
- [Article reopened after restart, desktop](upgrade-article-restarted-desktop.png)
- [Original item followed after restart, desktop](upgraded-item-restarted-desktop.png)
- [Original item at 390 px](upgraded-item-mobile.png)
- [New article and original item link at 390 px](upgrade-article-mobile.png)
- [Saved responses, cover hash, schema and preservation comparisons](upgrade-verification.json)

## Disposable runtimes and resuming locally

The ignored `data/demo-0.10/` directory is at the repository root, separate from the user's `backend/data/`. Runtime paths below are relative to the checkout, so the same layout works on either computer. Activate the backend Python environment before running Python commands. On Windows, use `npm.cmd` if PowerShell blocks `npm.ps1`.

The current backend was archived from `7e04188` into `data/demo-0.10/current/backend/`. To resume its saved collection, run from that directory:

```sh
python -m uvicorn app.main:app --host 127.0.0.1 --port 8010
```

The isolated frontend build is in `data/demo-0.10/frontend-dist/`. From `frontend/`, serve it with:

```sh
npm exec vite preview -- --outDir ../data/demo-0.10/frontend-dist --host 127.0.0.1 --port 5173 --strictPort
```

Open `http://127.0.0.1:5173/collection-view?itemId=1`. Keep the API on 8010 and frontend on 5173; the isolated build's API URL and backend CORS settings use those addresses. Servers and the disposable Chrome session were stopped after this checkpoint.

If the isolated frontend build is absent, set `VITE_API_BASE` to `http://127.0.0.1:8010` in the current shell and rebuild from `frontend/`:

```sh
npm run build -- --outDir ../data/demo-0.10/frontend-dist
```

Shell-specific environment assignment: PowerShell uses `$env:VITE_API_BASE = 'http://127.0.0.1:8010'`; a POSIX shell uses `export VITE_API_BASE=http://127.0.0.1:8010`.

## Older collection baseline and upgraded runtime

The second backend was archived from **`9f08747`**, the actual 0.8 release baseline, into `data/demo-0.10/older-0.8/backend/`. It ran independently on port 8011. Created **Harbor Routes: Legacy Atlas**, a 176-page book with an uploaded cover, description and explicit `is_owned: false`. Its address is `collection://item/1` in that separate collection.

[older-before-upgrade.json](older-before-upgrade.json) contains its complete original item response, original ownership flag, source revision and exact original cover hash. This original older backend/database remains untouched. The completed upgrade walkthrough used its copied database/media in `data/demo-0.10/older-upgraded/backend/` with current code. To revisit the upgraded copy, stop the fresh backend, then run from that directory:

```sh
python -m uvicorn app.main:app --host 127.0.0.1 --port 8010
```

Serve the same frontend build on 5173 with the earlier command. Open `http://127.0.0.1:5173/collection-view?articleId=1` to follow the new article to the legacy item. Only one disposable backend can use 8010 at a time. All demo servers and Chrome were stopped after verification.

Git does not transfer these ignored databases. If moving machines before continuing, recreate the fresh collection through the UI using the table and fixture covers above. Recreate the older backend from `9f08747`, seed the legacy item there and take a new snapshot before upgrading; generated media filenames will differ. Never substitute the user's collection for either fixture.

For a new disposable runtime, create the destination directories, archive the required backend revision, then extract it. For example, from the repository root:

```sh
python -c "from pathlib import Path; Path('data/demo-0.10/older-0.8').mkdir(parents=True, exist_ok=True)"
git archive --format=tar --output=data/demo-0.10/older-backend.tar 9f08747 backend
python -m tarfile -e data/demo-0.10/older-backend.tar data/demo-0.10/older-0.8
```

Start Python from the extracted `backend/` directory so its normal config points only to its own disposable `data/` directory. Do not overwrite an existing fixture database when recreating source code.

Next: review the later backlog with the owner and select one post-pre-alpha collector outcome. Expand the active card before implementation; keep unadopted decisions proposed. The final pre-alpha commit retains version/tooling/docs/evidence together for transfer through Git.
