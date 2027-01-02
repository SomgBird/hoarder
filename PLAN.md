# Current plan and handoff

Alpha 0.1 is the last verified release. [VERSION](VERSION) already reads `0.2.0-alpha` on this branch. See the [release evidence](docs/releases/alpha-0.1/README.md), [backup specification](docs/specs/BACKUP_RESTORE.md) and [pre-alpha history](docs/history/PRE_ALPHA_PLAN.md). Follow the [agent workflow](docs/development/WORKFLOW.md) and [alpha roadmap](ROADMAP.md).

## Active task — Alpha 0.2 expected contents and edition selection

- **Owner requirement** — Update expected contents by edition and format across all types, require only essentials and let collectors choose an item then an edition for a new copy. Align the seed and reset the local database.
- **Existing support** — [Schema 7](docs/specs/CATALOG_DATABASE.md#multiple-item-editions) already scopes inventory and copies to release IDs. Only games prepared parts. Add copy hid the edition picker.
- **Implemented defaults** — [Required parts by edition](docs/specs/CATALOG_DATABASE.md#choosing-a-game-part-type) apply in Page Editor. Extra parts start optional. Keep saved and edited rows. Older partial records retain explicit setup. Lock the copy’s edition after entry starts.
- **Collector check** — Add a paperback and digital edition to one book. Switch drafts and save. Open the book in Copy Editor, choose Add copy and select the paperback. After reopening, only that edition shows its Volume and copy.

## Acceptance checks

- [x] Switch releases, reopen after restart and full restore, compare Explorer and Layout preview. Check keyboard, Help, Cancel, desktop and narrow screens.
- [x] Verify the selected release ID and retry identity on a failed copy save.
- [x] Verify the installed seed through catalog reads, SQLite integrity and foreign key checks, and a full backup export. All 24 copies belong to the expected releases across 15 items and 17 editions.

## Decisions and invariants

- Preserve React95 and read-only Explorer item pages. Use Page Editor and Copy Editor for edits.
- Preserve reserved item and copy numbers, retry identities, block IDs and collection addresses. Copies imply ownership. Otherwise preserve the stored ownership flag, including unset. Keep shared images while any supported owner references them.
- Keep the six built-in layout sections exactly once with saved order and theme. Render barcodes within their existing section. Retain the owner’s disabled-control visibility decision.
- Browser preferences stay local. Collection-owned layouts, themes and wanted data belong in collection backups.
- Release dates and wording belong on Edition for every type. Use [type-specific defaults](docs/specs/CATALOG_DATABASE.md#edition-form) and review [new fields](docs/development/CODING_GUIDELINES.md#keeping-catalog-forms-compact) before expanding forms.
- See [pre-alpha decisions](docs/history/PRE_ALPHA_PLAN.md#decisions-to-carry-forward) for rationale.

## Session handoff

| Field | Checkpoint |
| --- | --- |
| Date, branch, revision | 2027-01-02 on `hoarder-alpha-0.2`, based on `8d652aa`. |
| Outcome | Editor rules, copy picker, [seed examples](backend/README.md#backend), Help, tests and docs in this commit. No schema or API changes. Local commit only. |
| Automated checks | Backend discovery ran 180 tests with one skip. All 242 frontend tests, lint, build, documentation links and `git diff --check` passed. Vite warned about bundle size. |
| Walkthrough | Disposable four-edition book passed in Chrome at 1200 px and after restart at 390 px with modernDark. Full ZIP restore and reopen matched the entire item. |
| Open issues | Tracker summarizes the first release. No merge, individual saved-edition deletion or copy reassignment. [Catalog and release gaps](docs/specs/ALPHA_0_2.md), including other formats, broader theme review and physical printing/scanning. Closing the restore tab can lose its pending token. See [navigation and manual create retry findings](docs/development/CODE_REVIEW.md#remaining-findings). |
| Next action | Add shared binding details for [hardcover books](docs/specs/ALPHA_0_2.md#book-and-journal-checklist) in Page Editor and reopen them in Explorer and Layout preview. |
