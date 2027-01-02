# Coding guidelines

Apply these defaults to new and changed code. A collector workflow should be understandable on a first read, including what happens when a step fails. Keep unrelated cleanup separate. Preserve public contracts, persisted names, generated types and framework signatures. When a rule makes the code harder to follow, explain the exception and revise the rule if the problem recurs.

## Names and files

- Name actions with specific verbs, types and components with nouns, and hooks with `use…`. Replace a vague `handleData` with the actual action, such as `buildItemUpdate`. Name callback parameters for their role or event (`onSaved`) and the implementing function for its action (`refreshItemList`).
- Keep verbs consistent. Use `parse` for text to values, `format` for display strings, `describe` for a summary of several facts, `build` for assembling a value and `waitFor` for a bounded wait. Reuse established domain terms so a search finds all uses.
- Include the owner, representation and state where they matter. Distinguish `coverFile`, `coverBytes` and `savedCover`. Keep names true through reassignment. Phrase booleans as questions (`isOwned`, `hasUnsavedChanges`). Name optional text for what disappears, such as `countSuffix`.
- Use full words even in lambdas, loops and catch clauses. Avoid single letters and invented abbreviations. Keep familiar domain terms and external spellings such as the API query field `q`. Treat acronyms as words in new mixed-case names (`ApiError`, `parseJsonBody`).
- Follow neighboring files. Python uses `snake_case` modules and functions, with `PascalCase` classes. Frontend components use `PascalCase.tsx`, helpers and hooks use `camelCase.ts`. Use `./` for siblings, existing `@services/…` and similar aliases across features, and short relative paths within a feature. Keep imports compatible with TypeScript, Vite and the test loader.

## Values and text

- Name limits, thresholds and other meaningful numbers near their consumer or type. Put the measured quantity before the unit, as in `IMAGE_MAX_SIZE_BYTES`. Group waits by event, such as `WAIT_FOR_UPLOAD_TIMEOUT_MS` and `WAIT_FOR_UPLOAD_INTERVAL_MS`. Use `uploadDeadline` for the instant when waiting ends.
- Capture a fact once and pass it along. Keep the same retry identity through retries. Give observations taken at different stages distinct names, such as `layoutBeforeSave` and `savedLayout`.
- Give repeated instructions, warnings and recovery advice one source per feature. Use `…_TEXT` for fixed messages and `format…Text` for substitutions. Keep short control labels near their controls. Separate sentences in source for review and translation while preserving intended display spacing. Share formatters for values that must look consistent across views.
- Compute substitutions before interpolation and complex fields before assembling a result. Split long templates into named parts. Revisit code lines over roughly 120 characters, allowing readable messages and test titles to stay intact.
- In TypeScript use string literal unions for closed choices. When runtime iteration is needed, use an `as const` array and derive `(typeof choices)[number]`. Reuse generated types for API values. Narrow unknown input with validation before use. A type assertion cannot validate a response.

## Functions and control flow

- Give each function one action and each file one responsibility. Search for existing helpers before adding one. Share genuinely repeated logic at the lowest layer its callers can use. Create modules when they have a caller.
- Write steps in execution order. Remove wrappers that just invoke a callback. Extract inner loops into named operations so the outer loop explains the workflow. Name complex results before returning them.
- In TypeScript use a named function declaration for multi-statement helpers. Reserve named arrows for single expressions. Inline callbacks can stay arrows. For three or more parameters or a boolean flag, take a named options object so the call explains each argument. Give a cohesive group its own type. In Python use keyword arguments for flags and easily confused values.

## Boundaries and failure handling

- Keep FastAPI routes thin. Delegate rules to services or CRUD and storage work to persistence or media modules. React views and hooks call services for HTTP. Keep reusable transformations independent of React, browser globals, FastAPI requests and database sessions so they can run in isolation. Where a shared module needs strict isolation, test its import boundary.
- Return structured data to the caller. Keep rendering and recovery advice in the UI. Lower layers report failures. The workflow decides which steps are optional and where to resume. For example, after a successful item save, retry a failed image upload using the saved item.
- Reuse [backend errors](../../backend/app/errors.py) and the [frontend client](../../frontend/src/services/client.ts). Distinguish failures by stable codes. Preserve the original cause when translating errors (`raise … from error` in Python or `cause` in JavaScript). For unknown failures retain safe context such as operation and status. Never silently discard an exception.
- Identify sensitive fields where they enter the system. Mask them by default in diagnostics and omit or redact them in logs. Keep raw payloads, private paths and exception dumps out of user messages. Log relevant events as they happen through the application's logging boundary so an interruption leaves an ordered trace.
- Enforce destructive-operation preconditions in code, including validation before mutation. Bound waits and handle cancellation, interruption and unexpected responses. Use context managers or guaranteed cleanup for sessions, files and temporary resources on every exit path.

### Adding an item operation

Start with a neighboring endpoint in [items.py](../../backend/app/routers/items.py). Define or reuse the schema and CRUD operation, then expose it through the router. Regenerate types for contract changes. Add the request to [itemService.ts](../../frontend/src/services/itemService.ts) and connect the relevant view or editor. Keep Explorer read-only. Follow the [backend guide](../../backend/README.md) for subtype registration and the [frontend guide](../../frontend/README.md) for editor responsibilities. Cover success, failure and retry where applicable.

## React95 interface

Hoarder uses `@react95/core` for components and `@react95/icons` for icons. Use the documentation and examples from the [React95 GitHub repository](https://github.com/react95/react95).

- Use React95 `Button`, `Checkbox`, `RadioButton`, `Fieldset`, `Input`, `TextArea` and `Dropdown` for new controls when they meet the interaction requirements. Check empty, focused, disabled and error states for browser-default styling as well as the main screen.
- Keep native behavior when it supports features such as date entry, list boxes or distinct option labels and values. Use a theme-aware surface and a visible keyboard focus indicator. Use the shared [SelectField](../../frontend/src/components/SelectField/SelectField.tsx) for single-choice selects whose option values differ from their display labels.
- Open file inputs with an accessible React95 **Browse…** or **Add…** button. Keep the native input hidden and display selected filenames or previews in the app. Give the button a specific accessible name when a screen has more than one picker.
- Build custom controls with React95 theme colors and bevels. Preserve semantic elements, keyboard behavior and system high-contrast support. Check desktop and narrow layouts and confirm that focus and disabled states are visible with the default scheme and another built-in scheme.

### Keeping catalog forms compact

- For [items with multiple editions](../specs/CATALOG_DATABASE.md#multiple-item-editions), keep title and classification on the item. Place type-specific fields, format, release date, supported languages, barcodes, applicable compatibility and digital details, and parts below the compact edition list. Use stable edition keys for writes and the selected release ID for copy operations. Keep retries and inventory links scoped to that release.
- Before adding an Edition or Copy Editor field, identify who supplies the fact and whether it belongs to the release, an expected part, a copy or its inventory. Explain shared context once above the group. Use short labels and offer editable suggestions for open vocabularies.
- For unfamiliar terms or similar fields, add a [shared hint](../../frontend/src/config/catalogHints.ts) with a concrete example. Check hover and keyboard focus in the editor and saved views. Keep the explanation out of the default form layout.
- Review the whole tab for the affected item types. Keep everyday entry short. Place specialist facts in a named, keyboard-accessible group. Show counts for filled fields or parts. Distinguish unknown from zero and explicit negative answers. Keep mixed and custom formats reachable.
- Collapsing a group must retain drafts and saved data. Make validation errors easy to locate. Test switching formats, clearing one field, cancelling and retrying, and verify linked copy inventory. Check narrow layouts, Help, Explorer and Layout preview. See the [Edition form](../specs/CATALOG_DATABASE.md#edition-form) for current defaults.

### Making conditional fields discoverable

Apply this review to every Page Editor and Copy Editor variation, including new formats, platforms, part types and observation states.

- Before adding a condition, list the controlling choice, the fields it affects and where collectors can change it. Check both editors and the save rules. Keep the choice visible before entry. Never make typing a particular word the way to discover or enable fields.
- Use a labeled picker for classifications. Offer relevant presets and **Custom…** for open vocabularies. Keep names and transcriptions independent. If a custom entry conflicts with a preset, explain the exact choice and return focus to the affected row. Preserve existing spellings, unknowns and legacy aliases.
- Show guidance only in the context where it helps. Use the current draft’s item type, platform, format and part as applicable. Remove it immediately when the collector clears or changes that choice. Keep existing evidence visible for review. Preview choices on an empty picker. Once a choice is made, explain only the selected option and give a concrete example of what to record here or elsewhere. Skip reminders where the selection has no special effect.
- Describe the effect next to the control. When it depends on another screen, name the editor, tab and choice there. Explain disabled states and how to enable them. Hints and Help supplement this guidance.
- Keep optional fields in named keyboard-accessible groups. Preview unfamiliar contents and count populated facts. A format may open a group by default while mixed, unknown and custom formats retain access. Make applicability rules consistent across the picker, draft, inventory and server.
- Changing a choice must preserve drafts, IDs, linked records and evidence. Indicate which facts remain, become read-only or require explicit clearing. Keep picker state out of writes. Check the actual payload, including an unrelated save on an older record.
- Test from a blank form without knowing any keywords. Cover each distinct condition, legacy and custom data, keyboard focus, narrow screens, failed saves, Cancel and reopening. Update both editors’ contextual Help. See [expected part choices](../specs/CATALOG_DATABASE.md#choosing-a-game-part-type).

## Comments and tests

- Improve unclear names and expressions first. Write complete sentences for non-obvious constraints, sources, empty-value semantics and tradeoffs. For example, explain why omitting a layout on PATCH preserves it while sending null resets it. Remove commentary that only repeats the code. Keep experiments and plans in project notes. Document module roles and connections in guides instead of duplicating function inventories.
- Name the failure each test catches. Assert observable results such as a request body, error code, saved record or visible message. Use independently known expected values. For a layout edit, check the exact PATCH payload against a literal fixture. Calling the production serializer to build the expectation would repeat its mistakes.
- Use disposable collections and offline fakes based on representative exchanges with fictional data. Exercise how the caller reacts to the response. A fake returning its own input proves little. When a test fails, check the contract before changing either the expectation or the implementation.

Use the [workflow](WORKFLOW.md#verification-matrix) for checks and handoff.
