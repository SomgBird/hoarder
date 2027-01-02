# Working on Hoarder

Hoarder is a personal collection catalog with a React95 frontend, FastAPI backend and local SQLite/media storage. Pre-alpha is complete; alpha develops backup/restore, barcode tools and the carried-forward backlog.

## Start or resume

Read [PLAN.md](PLAN.md) for the active outcome, decisions, acceptance checks and handoff, then the relevant [alpha roadmap](ROADMAP.md) milestone and [agent workflow](docs/development/WORKFLOW.md). The [project review](docs/development/PROJECT_REVIEW.md) maps implemented support and gaps. Read relevant specs linked by PLAN before implementation.

Check `git status --short`, `git branch --show-current` and `git log -5 --oneline` against the handoff before editing. Inspect differences and correct stale assumptions; preserve unrelated edits. Planning requests update documentation; implementation requests use the active card or named scope.

Use one agent by default. When parallel agents are explicitly authorized, assign distinct tasks, branches and worktrees; one integrator owns shared contracts and handoff updates. See the workflow for coordination/review requirements.

## Plan and implement

Pick one collector outcome. State what the collector can do, what they see after restarting, existing code support and the first missing piece. Label owner requirements, proposed defaults and verified implementation separately. Use the [task template](docs/development/TASK_TEMPLATE.md) to advance PLAN. Expand the next release as the current one finishes; do not implement the entire roadmap in one task.

Read and apply the [coding guidelines](docs/development/CODING_GUIDELINES.md) when writing or reviewing code. For Page Editor and Copy Editor, apply [conditional field guidance](docs/development/CODING_GUIDELINES.md#making-conditional-fields-discoverable) across affected variations. Follow the [refactoring workflow](docs/development/WORKFLOW.md#refactoring-and-review) for broader cleanup.

For [item editions](docs/specs/CATALOG_DATABASE.md#multiple-item-editions), preserve one catalog entry per item, the original first release, additional edition keys and each copy’s edition. Exercise switching drafts, adding a copy to another edition, and reopening both after restart and restore.

Preserve stable item/copy numbers, retry identities, authored block IDs, shared-media references and existing layouts. Explorer item pages remain read-only. Follow router/CRUD and UI/service boundaries. Never edit generated API types by hand. Add meaningful regression coverage and avoid unrelated rewrites.

## Find and verify

| Area | Start here | Required checks |
| --- | --- | --- |
| Backend/persistence/media | [Backend guide](backend/README.md), [routers](backend/app/routers), [CRUD](backend/app/db/crud) | From backend with its Python environment: `python -m unittest discover -s tests`; storage changes cover fresh and pre-existing collections |
| React95 UI | [Navigation](frontend/src/config/navigation.tsx), [pages](frontend/src/pages), [components](frontend/src/components), [services](frontend/src/services) | From frontend: `npm test`, `npm run lint`, `npm run build`; try the changed app path |
| API contract | [Schemas](backend/app/db/schemas), [generator](frontend/scripts/generate-types.mjs) | From frontend: `npm run generate:types` after changes, inspect diff, `npm run check:types`; set `PYTHON` to backend interpreter |
| Documentation | PLAN, ROADMAP, linked specs/history | Check links/fragments and consistency; `git diff --check`; do not claim product tests were rerun |

Use disposable sample collections for destructive tests/walkthroughs; never restore into or seed the owner's `backend/data/`. Before configurable storage exists, use a disposable checkout/archive for browser tests. Follow restart, keyboard, Help and desktop/narrow checks in the workflow. Record actual pass/fail/skip and distinguish historical evidence.

## Hand off and release

Keep PLAN concise: outcome, branch/revision, uncommitted changes, actual checks, decisions, remaining issues and one next action. Preserve rationale that affects future work. At release completion, use the [release template](docs/development/RELEASE_TEMPLATE.md) in `docs/releases/alpha-X.Y/`, update VERSION only for verified releases, check roadmap outcomes and replace the active card. Link older evidence instead of growing PLAN indefinitely.

For an authorized two-computer publication, commit relevant code/plan/evidence together and push the working branch, then fetch/pull on the second machine. Record actual results. Git carries code/plans; ignored collection DB/media need separate transfer, using app backup/restore once implemented. Do not commit personal databases, media or backups. Planning alone does not authorize commit/push or feature implementation.

Without repository access, provide the roadmap, active plan and relevant spec to the planning agent; bring revisions back for reconciliation against code.
