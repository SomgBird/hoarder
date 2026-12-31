# Active task template

Copy into PLAN.md when advancing a release. Replace placeholders; retain unresolved decisions/invariants and link previous evidence. Expand only the selected release.

## Active task — <release and collector outcome>

- **Status:** Planned / In progress / Blocked / Verified.
- **Authority:** owner scope and separately labeled proposed defaults.
- **Collector action:** one observable action in the app.
- **After reopening:** records, appearance, links and media that persist.
- **Existing support:** code paths and implemented behavior.
- **First missing piece:** concrete gap, not “implement the feature.”
- **Scope/exclusions:** boundaries and dependent contracts/spec links.

## Implementation slices

1. <Dependency-first slice and affected contracts/modules.>
2. <UI integration and error/retry/cancel behavior.>
3. <Verification and release evidence.>

## Acceptance checks

- [ ] Happy path with concrete inputs/results.
- [ ] Restart and pre-existing data behavior.
- [ ] Meaningful failure/cancel/retry cases.
- [ ] For catalog fields, review [default visibility and grouping](CODING_GUIDELINES.md#keeping-catalog-forms-compact) and test collapsed edits and linked copies.
- [ ] Applicable keyboard/narrow viewport/Help checks.
- [ ] Automated checks and evidence location.

## Decisions and invariants

| Status/date | Decision | Reason and affected behavior |
| --- | --- | --- |
| Proposed / Owner requirement / Implemented | <Choice> | <Reason/source/spec> |

## Session handoff

| Field | Checkpoint |
| --- | --- |
| Date, branch, revision | <Actual values; reconcile before continuing> |
| Outcome/tree | <Implemented/uncommitted work; unrelated edits> |
| Checks actually run | <Commands, directory, pass/fail/skip; no inherited claims> |
| Evidence | <Release folder, artifacts, tested revision> |
| Open issues | <Uncertainty/dependency/failing check> |
| Publication | <Actual commit/push or not performed> |
| Next action | <One concrete action> |
