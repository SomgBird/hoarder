# Barcode verification

## Barcode display

2027-01-01 · `hoarder-alpha-0.2` · local changes based on `9e4c2b9`.

- The shared item view shows the saved value and type with each supported symbol. [JsBarcode](https://github.com/lindell/JsBarcode/wiki/EAN) encodes EAN-13, EAN-8 and UPC-A locally. ISBN-13 uses EAN-13 with the 978 or 979 prefix, excluding the [979-0 ISMN range](https://ismn-international.org/wp-content/uploads/2025/12/Web_ISMN_Users_Manual_2016.pdf#page=7). Spaces and hyphens are ignored for rendering. The saved text keeps its separators and leading zeroes. An invalid or unsupported value stays visible with a text-only explanation.
- The [item layout regression](../../../frontend/tests/item-layouts.test.mjs) covers all four symbol types, incorrect and missing check digits, an invalid ISBN prefix, unsupported and unset types, a missing Languages section, and matching Explorer and Layout previews. Moving the section writes only the layout.
- In a disposable collection, used Page Editor → Catalog to save seven entries by keyboard, including a hyphenated ISBN-13, a UPC-A beginning with zero and three text-only values. Opened Explorer at 1200 px and checked the default order below Languages. In Layout, moved Barcodes to the main column, applied Midnight and saved. At 390 px with Modern Dark, verified the saved page fit and the symbols were visible. Opened contextual Help in both Explorer and Page Editor. Restarted the API and Chrome and confirmed the saved values, symbol count, position and theme.
- ZXing-C++ 3.2.3 decoded screenshots of all four supported symbols at both viewport sizes. It reported the UPC-A using its equivalent EAN-13 value with an extra zero. The first desktop capture exposed a sidebar width of 99 px and failed decoding. The adjusted sidebar gave the widest symbols 212 px in the final desktop capture and kept all sections in their current columns. Barcode printing and physical scanner checks are pending.

From `frontend`, `npm test` passed all 228 tests. Lint, build and `PYTHON=../.venv/bin/python npm run check:types` passed. Vite reported its main chunk size warning. In the repository root, the documentation links, fragments and `git diff --check` passed. The barcode slice changed frontend code and used the existing API.
