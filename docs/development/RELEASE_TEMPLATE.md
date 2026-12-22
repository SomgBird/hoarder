# Alpha <version> release evidence

Copy to `docs/releases/alpha-X.Y/README.md` at closeout. Replace placeholders and use relative artifact links. This template is not evidence of passing checks.

## Outcome and scope

Collector action and post-restart result: <observable behavior>.
Branch: <branch>. Tested application revision: <hash and any uncommitted source changes>.
Release version: <VERSION>. Final release commit: <record when created; do not invent a self-referential hash>.

## Automated checks

| Directory | Command | Result/counts | Environment/limitations |
| --- | --- | --- | --- |
| backend | `python -m unittest discover -s tests` | <actual> | <interpreter; skips> |
| frontend | `npm test` | <actual> | <Node version> |
| frontend | `npm run lint` | <actual> | <warnings> |
| frontend | `npm run build` | <actual> | <flags/API endpoint> |
| frontend | `npm run check:types` | <actual> | <PYTHON interpreter> |
| root | `git diff --check` | <actual> | <scope> |

## Collector walkthrough

| Scenario | Fixture/setup | Action | Expected and actual result | Evidence |
| --- | --- | --- | --- | --- |
| Fresh | <disposable root> | <steps> | <result> | <artifact> |
| Upgrade | <source version/revision> | <steps> | <comparison> | <artifact> |
| Restart | <same fixture> | <backend/browser restart> | <IDs/fields/links/media> | <snapshots/hashes> |
| Fail/cancel/retry | <case> | <steps> | <preservation> | <artifact> |
| Keyboard/Help | <flow> | <steps> | <focus/drafts> | <artifact> |
| Desktop/narrow | 1200 px / 390 px | <changed path> | <readability/overflow> | <screenshots> |

For storage add scope matrix, hashes, concurrency and interrupted-recovery results. For barcodes include print-preview/decoding evidence. Explain fixture isolation/recreation; never commit private collections or backup archives.

## Closeout

- Open required checks: <none or list; incomplete release stays open>.
- Known warnings/limitations: <actual>.
- VERSION, Help/About, roadmap and PLAN updated: <result>.
- Temporary processes/data: <cleanup or disposable fixture location>.
- Publication: <not requested or actual commit/merge/push result>.
- Next task: <collector outcome and first missing piece>.
