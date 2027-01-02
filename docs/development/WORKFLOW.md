# Agent development workflow

Use [AGENTS.md](../../AGENTS.md) as the entry point, [PLAN.md](../../PLAN.md) as the active task and [ROADMAP.md](../../ROADMAP.md) as release scope. This workflow works with any coding agent or human contributor and needs no external orchestration service. Default to one agent and one collector outcome at a time.

## Sources of truth

| File | Responsibility |
| --- | --- |
| ROADMAP.md | Release order, collector outcomes, backlog disposition and verified milestone status |
| PLAN.md | Current task, decisions, acceptance checks, branch/revision and next action |
| [Coding guidelines](CODING_GUIDELINES.md) | Readability, language conventions, layer boundaries, errors and test design |
| docs/specs/ | Contracts and design defaults labeled proposed or implemented |
| docs/releases/alpha-X.Y/ | Exact verification commands, revision, artifacts and limitations |
| docs/history/ | Preserved history, not current task instructions |
| TASK_TEMPLATE.md / RELEASE_TEMPLATE.md | Shapes for the next active card and release evidence |

Avoid duplicate live trackers. Use Planned, In progress, Blocked (with a concrete dependency) or Verified. Check boxes only for verified behavior. Documentation-only planning does not require product test runs, but must say they were not run.

## Execution loop

1. **Reconcile.** Read instructions, card, relevant spec and code. Run `git status --short`, `git branch --show-current`, `git log -5 --oneline`; compare with handoff. Inspect differences before editing, preserve unrelated changes and record corrected assumptions.
2. **Make the task ready.** State the collector action, post-restart result, existing support, first gap, affected files/contracts, exclusions and acceptance checks. Separate owner requirements from proposed design. Prefer a small end-to-end slice; avoid unrelated refactoring.
3. **Implement.** Follow router → service/CRUD → persistence and UI → service → generated types. Keep API types generated. Establish upgrade/failure behavior before dependent UI. Save/cancel/retry are part of the feature.
4. **Verify.** Use the matrix below. Cover fresh and pre-existing fixtures for storage changes, then try the real user path and restart. Add meaningful regression tests, not tests that merely repeat implementation details.
5. **Review.** Inspect `git diff --stat`, `git diff`, `git diff --check`; compare acceptance checks with evidence. Check API compatibility, generated types, media ownership, stable identities, drafts and UI states. Self-review is valid but must not be described as independent review.
6. **Hand off or close.** Update PLAN with changes, actual checks, failures/skips, outstanding work and one next action. At release completion, record evidence, update VERSION/Help/About as needed, check verified roadmap outcomes and prepare the next card. A blocked slice does not make a release complete.

Continue ordinary implementation and reversible fixes within the user's scope. Ask only when missing information prevents a sound choice; record reasonable defaults and reasons. Do not repeatedly ask approval for authorized work. Publication/merging and messages to others require task authorization. A planning request does not authorize implementing every roadmap feature.

## Refactoring and review

Apply the [coding guidelines](CODING_GUIDELINES.md) within the requested scope. Recheck files before editing if the tree may have changed. Preserve concurrent edits and report unrelated failures separately.

- For a broad refactor, read the affected paths end to end before editing. Record findings by category with file and line, observable risk, proposed change, rationale and priority. Look for redundant layers, unused exports and dependencies, unsafe writes, unbounded waits, unchecked casts, confusing names, stale guidance and missing tests.
- Capture current behavior with regression tests or reproducible before-and-after output where coverage is missing. Resolve structural duplication first, then safety and types, errors, naming and comments. Update documentation against the resulting code. Keep each change independently checkable.
- After each coherent change, run affected tests and applicable type checks. For frontend TypeScript use `npx tsc -b` with installed project dependencies. The separate `npm run check:types` checks generated API contract drift. Complete the matrix below before handoff.
- Reread changed comments and search code, tests and documentation for superseded names. Trace the workflow again, including interruption at each write, retry and reopening. Compare uncovered behavior with the baseline and explain any intended differences.
- Keep lengthy findings in the review document. Summarize consequential choices for the owner, explain recommendations and record assumptions. When a naming decision matters, say what each proposed name means.

## Verification matrix

| Change | Required checks |
| --- | --- |
| Documentation only | Local links/fragments, consistency against code/backlog, `git diff --check`; no product-suite claim |
| Backend/API | From backend with its Python environment: `python -m unittest discover -s tests` |
| Frontend | From frontend: `npm test`, `npm run lint`, `npm run build`; actual changed UI path |
| API contract | From frontend with backend interpreter in `PYTHON`: `npm run generate:types`, inspect diff, `npm run check:types` |
| Storage/media | Backend checks plus fresh/upgraded disposable fixtures, restart, identity/reference comparisons, media hashes and failure injection |
| Release | All backend/frontend checks, API check, release walkthrough, 1200 px/390 px, keyboard and contextual Help |

For [item editions](../specs/CATALOG_DATABASE.md#multiple-item-editions), check the first and an additional edition in one save. Switch drafts, retry, cancel, add a copy on the second edition, verify one collection entry and compare both inventories after restart and full restore. Test schema 5 and 6 upgrades without combining titles.

Frontend setup: `npm ci` in `frontend/`. Backend setup: `python -m pip install -r requirements-dev.txt` in its environment. Follow manifests/lockfiles and record interpreter/version when diagnosing differences. Do not install global dependencies to compensate for an inactive environment.

The type generator defaults to `python3`. With the backend environment active, confirm `python --version` works. PowerShell: `$env:PYTHON = (Get-Command python).Source`. POSIX: `export PYTHON="$(command -v python)"`. Then run frontend type commands. This planning session's Windows `python` alias was unusable; locate the actual environment instead of copying machine-specific interpreter paths into instructions.

Backend tests can use temporary engines/directories as existing tests do. For browser and seed checks, set `HOARDER_DATA_DIR` to a new absolute temporary directory before starting Python, then reuse that same path for restart checks. See [collection storage](../../backend/README.md#collection-storage-and-backups). Never seed, restore into or use the owner's collection for destructive tests. Keep databases, private media and backups out of Git.

If a check is unavailable, record the command, reason and uncertainty. Historical passing results are context, not a fresh pass. Repeat passing checks only after changes or new concerns. Keep walkthrough artifacts reproducible and limited to disposable data; stop temporary servers you started.

## Roles and optional delegation

Planning, implementation, review and integration are stages, not mandatory separate agents. One agent normally performs them sequentially. Delegate only when explicitly requested by the user or another applicable instruction; tool availability alone is not authorization.

When parallel work is authorized, the integrator assigns bounded tasks, acceptance checks, file ownership and contracts. Each worker needs a distinct branch **and worktree**; branches in one directory do not isolate edits. Give shared schemas/types one owner and PLAN/ROADMAP one integrator. Agree contracts before dependent edits. Workers return revision, changed files, checks and risks. The integrator reviews and checks the combined tree before recording what landed. Unintegrated worker output is not release completion.

## Handoff across chats or computers

PLAN must permit resumption without chat history: exact branch/revision, uncommitted work, verification, decisions, remaining issues and next action. Put long release evidence in its release folder.

When publication/transfer is requested, commit relevant code, plan and evidence together, push the branch, then fetch/pull on the second machine. Record actual final commit/push results. Git does not carry ignored `backend/data/`; before backup ships use separate deliberate collection transfer, afterwards use the app's documented backup flow. Old absolute paths/process IDs are not current facts.

## Reusable requests

- **Implement:** “Implement the active PLAN.md task using AGENTS.md. Reconcile the tree, complete the named slice, verify acceptance and update the handoff.”
- **Review:** “Review the diff against PLAN.md and its spec. Report concrete defects with locations and missing evidence; do not broaden scope.”
- **Resume:** “Read AGENTS.md and PLAN.md, compare the branch/tree with the handoff and continue the next action.”
- **Release:** “Verify the active release, record evidence with RELEASE_TEMPLATE.md and prepare the next card. Publication follows authorization in this request.”
