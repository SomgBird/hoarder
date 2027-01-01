# Barcode verification

## Barcode display

2027-01-01 · `hoarder-alpha-0.2` · local changes based on `9e4c2b9`.

- The shared item view shows the saved value and type with each supported symbol. [JsBarcode](https://github.com/lindell/JsBarcode/wiki/EAN) encodes EAN-13, EAN-8 and UPC-A locally. ISBN-13 uses EAN-13 with the 978 or 979 prefix, excluding the [979-0 ISMN range](https://ismn-international.org/wp-content/uploads/2025/12/Web_ISMN_Users_Manual_2016.pdf#page=7). Spaces and hyphens are ignored for rendering. The saved text keeps its separators and leading zeroes. An invalid or unsupported value stays visible with a text-only explanation.
- The [item layout regression](../../../frontend/tests/item-layouts.test.mjs) covers all four symbol types, incorrect and missing check digits, an invalid ISBN prefix, unsupported and unset types, a missing Languages section, and matching Explorer and Layout previews. Moving the section writes only the layout.
- In a disposable collection, used Page Editor → Catalog to save seven entries by keyboard, including a hyphenated ISBN-13, a UPC-A beginning with zero and three text-only values. Opened Explorer at 1200 px and checked the default order below Languages. In Layout, moved Barcodes to the main column, applied Midnight and saved. At 390 px with Modern Dark, verified the saved page fit and the symbols were visible. Opened contextual Help in both Explorer and Page Editor. Restarted the API and Chrome and confirmed the saved values, symbol count, position and theme.
- ZXing-C++ 3.2.3 decoded screenshots of all four supported symbols at both viewport sizes. It reported the UPC-A using its equivalent EAN-13 value with an extra zero. The first desktop capture exposed a sidebar width of 99 px and failed decoding. The adjusted sidebar gave the widest symbols 212 px in the final desktop capture and kept all sections in their current columns. See the later [barcode printing verification](#barcode-printing).

From `frontend`, `npm test` passed all 228 tests. Lint, build and `PYTHON=../.venv/bin/python npm run check:types` passed. Vite reported its main chunk size warning. In the repository root, the documentation links, fragments and `git diff --check` passed. The barcode slice changed frontend code and used the existing API.

## Barcode printing

2027-01-01 · `hoarder-alpha-0.2` · local changes based on `eb13c40`.

- In headless macOS Chrome, opened **Print barcodes…** from Explorer at 1200 px and at 390 px with Modern Dark. Used the keyboard to deselect an entry, open contextual Help and invoke the print action. The standalone sheet uses the shared barcode renderer with a 0.33 mm module width in the print layout. [GS1 symbol dimensions](https://ref.gs1.org/standards/genspecs/24.0.0/#page=275)
- Captured Chromium print PDFs from both widths. Each PDF had three pages and included 14 selected entries with readable values, including two text-only entries and their explanations. The unselected entry, surrounding app windows and print controls were absent. Rasterized the pages at 300 DPI and independently decoded all 12 symbols (EAN-8, EAN-13, UPC-A and ISBN-13) with ZXing-C++ 3.2.3. Each symbol was on the same page as its saved value. Physical printing and scanner checks remain open.
- Edited a barcode in Page Editor. Restarted the API and Chrome with the same disposable collection and verified the new saved value, the restored default selection and the item's custom Midnight layout.
- [Frontend regressions](../../../frontend/tests/item-layouts.test.mjs) cover the selected set at print time, zero selected, text-only printing, re-opening the sheet, failed loads, retry and an empty item.

From `frontend`, `npm test` passed all 230 tests, lint and build passed, and `PYTHON=../.venv/bin/python npm run check:types` passed. Vite reported its main chunk size warning. Local Markdown links, fragments and `git diff --check` passed. The print sheet uses the existing item-read API.
