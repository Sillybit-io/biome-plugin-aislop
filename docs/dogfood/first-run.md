# Dogfood run on a private TypeScript project

- Run date: 2026-12-11
- Biome version: 2.6.10
- Target: a fresh scratch clone of the project's `main`. The real checkout was not changed.
- Setup: the clone's Biome config loaded all 11 rules through this repo's manifest. Nothing was installed in the clone.
- Command, for each of the 10 latest first-parent merges on `main`, with the merge checked out:
  `biome lint --only=plugin --changed --since=<merge>^1 --vcs-enabled=true --vcs-client-kind=git --max-diagnostics=none`

This record holds rule names, counts, verdicts and short reasons only. It holds no code, file paths or commit text from that project, because this repo is public.

## Runs

`--changed` checks whole changed files, so a finding can sit on an old line of a touched file. The last column counts the findings on lines the merge changed.

| Run | Files checked | Findings | On changed lines |
| --- | --- | --- | --- |
| 1 | 11 | 6 | 0 |
| 2 | 12 | 3 | 0 |
| 3 | 2 | 0 | 0 |
| 4 | 2 | 0 | 0 |
| 5 | 6 | 0 | 0 |
| 6 | 0 | 0 | 0 |
| 7 | 16 | 0 | 0 |
| 8 | 22 | 0 | 0 |
| 9 | 1 | 0 | 0 |
| 10 | 2 | 0 | 0 |

Run 6 changed only a file type Biome does not lint, so Biome reported that no files were processed and exited 1.

## Verdicts

| Rule | Findings | On changed lines | True | False | Reason for the false ones |
| --- | --- | --- | --- | --- | --- |
| noAssistantLeftover | 0 | 0 | 0 | 0 | |
| noBannerComment | 4 | 0 | 4 | 0 | |
| noChangeNarration | 2 | 0 | 0 | 2 | The second line of a wrapped comment started with a verb used as an adjective or in a plain description, not a change note. |
| noDoubleAssertion | 3 | 0 | 0 | 3 | Test code that fakes or widens a typed value on purpose. |
| noElidedCode | 0 | 0 | 0 | 0 | |
| noEmojiInComment | 0 | 0 | 0 | 0 | |
| noNotImplementedStub | 0 | 0 | 0 | 0 | |
| noPlaceholderValue | 0 | 0 | 0 | 0 | |
| noSilentCatch | 0 | 0 | 0 | 0 | |
| noTautologicalAssertion | 0 | 0 | 0 | 0 | |
| noUntrackedTodo | 0 | 0 | 0 | 0 | |

## Preset changes

None. A recommended rule moves to `strict` when it has at least 3 findings and more false than true verdicts. noChangeNarration had 2 findings, so it stays in `recommended`. noBannerComment and noDoubleAssertion are already `strict` only.
