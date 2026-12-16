# Second dogfood run on one pull request of a private TypeScript project

- Run date: 2026-12-15
- Biome version: 2.6.10
- Target: one large pull request of a private TypeScript project, with 400 changed TypeScript files and 27,946 added lines. The project was not changed.
- Setup: all 32 rules the package had before this run were run once on the changed files.

This record holds rule names, counts, verdicts and short reasons only. It holds no code, file paths or commit text from that project, because this repo is public.

## Totals

400 files, 428 findings, 110 of them on lines the pull request added. A finding can sit on an old line of a changed file, so the second count is the smaller one.

## Verdicts

Judged is the number of findings read one by one. True plus false equals judged; a finding that was not judged has no verdict.

| Rule | Findings | On added lines | Judged | True | False | Reason for the false ones |
| --- | --- | --- | --- | --- | --- | --- |
| noLongCommentWall | 196 | 57 | 3 | 3 | 0 | |
| noShoutingComment | 92 | 6 | 34 | 34 | 0 | |
| noFilePathInComment | 80 | 22 | 22 | 22 | 0 | |
| noFallbackInAssertion | 27 | 16 | 16 | 15 | 1 | An expected value computed per case in a looped test. |
| noPlaceholderValue | 8 | 1 | 8 | 0 | 8 | A reserved example-domain address in a test file. |
| noDoubleAssertion | 7 | 5 | 7 | 1 | 6 | Test code that fakes a typed value on purpose. |
| noProcessEnvWrite | 6 | 0 | 6 | 6 | 0 | |
| noBannerComment | 5 | 1 | 5 | 5 | 0 | |
| noDatedHistoryComment | 3 | 0 | 1 | 1 | 0 | |
| noConstantAlias | 2 | 1 | 1 | 1 | 0 | |
| noUncheckedFetchResponse | 1 | 0 | 1 | 1 | 0 | |
| noCatchReportsSuccess | 1 | 1 | 1 | 0 | 1 | A predicate whose try block returns a comparison. |
| noAiAttribution | 0 | 0 | 0 | 0 | 0 | |
| noAssistantLeftover | 0 | 0 | 0 | 0 | 0 | |
| noChangeNarration | 0 | 0 | 0 | 0 | 0 | |
| noCommentedOutCode | 0 | 0 | 0 | 0 | 0 | |
| noElidedCode | 0 | 0 | 0 | 0 | 0 | |
| noEmojiInComment | 0 | 0 | 0 | 0 | 0 | |
| noFileSummaryComment | 0 | 0 | 0 | 0 | 0 | |
| noFillerJsDoc | 0 | 0 | 0 | 0 | 0 | |
| noGenericName | 0 | 0 | 0 | 0 | 0 | |
| noHandRolledEnvParser | 0 | 0 | 0 | 0 | 0 | |
| noHedgingComment | 0 | 0 | 0 | 0 | 0 | |
| noNarratorComment | 0 | 0 | 0 | 0 | 0 | |
| noNotImplementedStub | 0 | 0 | 0 | 0 | 0 | |
| noRestatingComment | 0 | 0 | 0 | 0 | 0 | |
| noSilentCatch | 0 | 0 | 0 | 0 | 0 | |
| noStepComment | 0 | 0 | 0 | 0 | 0 | |
| noTautologicalAssertion | 0 | 0 | 0 | 0 | 0 | |
| noUntrackedTodo | 0 | 0 | 0 | 0 | 0 | |
| noVagueErrorMessage | 0 | 0 | 0 | 0 | 0 | |
| noValueHistoryInComment | 0 | 0 | 0 | 0 | 0 | |

## Preset changes

A recommended rule moves to `strict` when it has at least 3 findings and more false than true verdicts. noPlaceholderValue met that rule, with 8 findings and 8 false. It stays in `recommended` by the owner's decision: all 8 were in test files, and the rule now skips example-domain addresses in test files. noDoubleAssertion had more false than true too, and it is already `strict` only. noCatchReportsSuccess had 1 finding, so it stays in `recommended`; the rule now lets a predicate's catch return true.
