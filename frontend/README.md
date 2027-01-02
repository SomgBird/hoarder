# Hoarder frontend

React, TypeScript and Vite with React95 components. Read the root [agent instructions](../AGENTS.md) and [active plan](../PLAN.md) before changing the UI.

## Item editions

[Page Editor](src/pages/PageEditor/PageEditorWorkspace) keeps a three-row edition list and independent drafts. Edit the title and classification once. Choose a release on Edition for dates, platforms, formats, supported languages, barcodes and contents. Copy Editor, Explorer, Layout preview and barcode printing share the [edition selector](src/components/EditionSelect.tsx). Keep the collection URL on the item and use the release ID for copy requests. See the [data contract](../docs/specs/CATALOG_DATABASE.md#multiple-item-editions).

## Run locally

From this directory:

```sh
npm ci
npm run dev
```

Start the backend separately using its [guide](../backend/README.md). The API defaults to `http://127.0.0.1:8000`. Set `VITE_API_BASE` before starting Vite or building when using a different backend. Vite's normal dev port is 5173; backend CORS currently permits localhost/127.0.0.1 on 5173 and 3000.

## Verify

```sh
npm test
npm run lint
npm run build
```

Tests use Node's test runner and jsdom with helpers under `tests/helpers/`. Browser verification is still required for a changed user flow, keyboard operation, narrow layouts and print output.

API types in `src/types/api.generated.ts` come from backend OpenAPI. With the backend Python environment active, point `PYTHON` to its interpreter and run:

```sh
npm run generate:types
npm run check:types
```

The generator defaults to `python3`; see the [workflow](../docs/development/WORKFLOW.md#verification-matrix) for PowerShell/POSIX setup. Do not manually edit generated types.

## Find the code

| Area | Location |
| --- | --- |
| Navigation and routes | `src/config/navigation.tsx`, `src/App.tsx` |
| Collection browsing and Explorer | `src/components/CollectionManager/`, `src/components/Explorer/` |
| Shared item rendering and preview | `src/components/Explorer/explorer_pages/ItemPage/ItemView.tsx` |
| Item/copy/page editing | `src/pages/PageEditor/`, `src/pages/CopyEditor/` |
| API calls/errors | `src/services/` |
| Appearance, layouts and columns | `src/config/`, `src/components/AppearanceProvider/` |
| Contextual Help | `src/pages/Help/`, `src/config/help.ts` |

Follow the [React95 interface guidelines](../docs/development/CODING_GUIDELINES.md#react95-interface) and preserve shared preview rendering, stable Explorer addresses and unsaved-draft behavior. Desktop preferences live in browser local storage; catalog records and item layouts/themes live in the backend. VERSION at the repository root supplies the About version during the build.

Inside `src/pages/PageEditor/PageEditorWorkspace/`, `PageEditorWorkspace.tsx` composes the window, `ItemMetadataPanels.tsx` renders catalog fields, and `useItemEditor.ts` owns draft state and save/image-retry checkpoints. `pageEditorFields.ts` defines labels and controls; `itemForm.ts` converts between API records and editable values and builds partial updates. Keep API calls in the existing services and `saveNewItem.ts` orchestration. Tests use the shared source loader before dynamically importing modules with source aliases.

Use disposable data for walkthroughs as described in the workflow. The root `launch.sh` uses macOS Terminal/conda; it is not a portable Windows launcher.
