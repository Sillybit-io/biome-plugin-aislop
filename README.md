# biome-plugin-aislop

> *Work in Progress*

Biome plugin rules that catch common AI slop in JavaScript and TypeScript: comments that narrate a
change, chat assistant leftovers, comments that stand in for missing code, not-implemented stubs,
placeholder values, tests that always pass, catch blocks that drop the error or report success,
vague error messages, and unchecked fetch responses.

The package is a Biome plugin package: a `biome-manifest.json` with its rules and two presets,
`recommended` and `strict`. It has no CLI, no config file and no build step. You run it with plain
`biome lint`. The rules read only the syntax tree Biome gives them. They use no network, no LLM and
no telemetry, and they write nothing.

## Install

The rules are tested with Biome 2.6.10. Biome's JavaScript plugin API is a Developer Preview that
can change in patch releases, so pin Biome exactly and install the plugin from a release tag:

```sh
bun add --dev --exact @biomejs/biome@2.6.10 github:Sillybit-io/biome-plugin-aislop#v<version>
```

With pnpm:
`pnpm add --save-dev --save-exact @biomejs/biome@2.6.10 github:Sillybit-io/biome-plugin-aislop#v<version>`.

## Use

Add a preset to `plugins` in your `biome.json`:

```json
{
  "plugins": ["biome-plugin-aislop/presets/recommended"]
}
```

Use `biome-plugin-aislop/presets/strict` for every rule.

Lint the whole project:

```sh
biome lint
```

Lint only the files changed since your default branch, with Biome's own `--changed`:

```sh
biome lint --changed
```

`--changed` picks whole files, not changed lines. A finding on an old line of a file you touched
shows too. Biome reads committed changes only, so commit first, or pass `--since=<ref>`.

To see only these rules, add `--only=plugin`.

### Silence one finding

Put a `biome-ignore` comment above the line, with the rule name and a reason:

```ts
// biome-ignore lint/plugin/biome-plugin-aislop/noPlaceholderValue: sample value in the docs
export const token = "replace-me"
```

`biome inspect plugins` prints the rule names Biome uses.

### Keep rules out of some files

In Biome 2.6.10, a `plugins` entry may be an object with `path` and `includes`. Biome then runs
that entry only on the files `includes` matches. Put a positive pattern such as `**` before an
exclusion. This keeps every rule of the strict preset out of test files:

```json
{
  "plugins": [
    {
      "path": "biome-plugin-aislop/presets/strict",
      "includes": ["**", "!**/*.test.ts"]
    }
  ]
}
```

A preset is one entry, so its `includes` covers all of its rules: a preset cannot drop one rule. To
scope one rule, list its rule file by its path under `node_modules` and give that entry its own
`includes`. `biome-manifest.json` names the file of each rule. This keeps `recommended` on every
file and adds `noDoubleAssertion`, which is in `strict` only, outside test files:

```json
{
  "plugins": [
    "biome-plugin-aislop/presets/recommended",
    {
      "path": "./node_modules/biome-plugin-aislop/rules/no-double-assertion/no-double-assertion.grit",
      "includes": ["**", "!**/*.test.ts"]
    }
  ]
}
```

A rule listed this way must not also come from a preset, or the preset still runs it on every file.

The files of two rules are now `.ts` files. If you list one of these rules by its path, change the
file name. Presets need no change.

- `noSwallowedRejection`: `no-swallowed-rejection.grit` is now `no-swallowed-rejection.ts`.
- `noFallbackInAssertion`: `no-fallback-in-assertion.grit` is now `no-fallback-in-assertion.ts`.

### Biome rules that pair well

These Biome rules report code-quality problems that this package leaves to Biome. None of them is
in Biome's `recommended` set, so switch them on under `linter.rules`:

- `suspicious/noConditionalExpect`: an assertion inside a condition.
- `suspicious/noSkippedTests`: a skipped test or suite.
- `suspicious/noMisplacedAssertion`: an assertion outside a test.
- `style/noNestedTernary`: a ternary inside another ternary.
- `complexity/noExcessiveLinesPerFunction`: a function longer than a set number of lines.
- `nursery/noUnsafeTypeAssertion`: a type assertion that narrows a type without a check.
- `nursery/useExpectToContain`: an `.includes` call wrapped in `expect(...).toBe(true)`.

The package repeats none of them. `noBooleanWrappedAssertion` leaves a wrapped `.includes` to the
last one.

## Rules

Every message starts with `aislop/<rule>:` and ends with a one-line fix. The preset column names the
smallest preset that holds the rule; `strict` holds every rule.

| Rule | Preset | Severity | Risk | What it reports | False-positive guard |
| --- | --- | --- | --- | --- | --- |
| `noChangeNarration` | recommended | warning | 🟡 | A comment that starts with a change verb (Added, Updated, Fixed, Removed, ...) or with "Now uses", "New:" or "Previously". | Skips JSDoc blocks and the wrapped lines of a comment. The verb must end the comment or come before "to", an article or an object word, so `// Removed items stay in the trash` passes. |
| `noAssistantLeftover` | recommended | error | 🟢 | A comment that holds a chat assistant phrase: a reply opener, a sign-off, a refusal or an apology addressed to the reader. | Reads comments only, never string literals, and skips quoted text inside a comment. |
| `noElidedCode` | recommended | error | 🟢 | A comment that stands in for code: "... rest of the code", "existing code here", "implement this", "fill in", "same as above", or only dots. | The placeholder must open the comment and end it, so `// see the rest of the docs` passes. Skips JSDoc examples. |
| `noNotImplementedStub` | recommended | error | 🟢 | `throw new Error(...)` whose message says not implemented, implement me or TODO. | Skips members of abstract classes, messages that name a subclass or an override, and functions named `noop*`, `mock*`, `fake*`, `stub*` or `dummy*`. |
| `noSilentCatch` | strict | warning | 🟡 | A catch that logs a message but never reads the error and does not rethrow. | Skips empty catches (Biome's own rule), rethrows, errors passed on, `_` bindings, `process.exit` and debug or info logs. A deliberate fallback with a warning still reports. |
| `noPlaceholderValue` | recommended | warning | 🟢 | A string that is a placeholder: `YOUR_API_KEY`, `your-api-key-here`, `<your token>`, `changeme`, `replace-me`, `xxx`, an `example.com` URL or a `/path/to/` path. | Matches the whole string only, so `"your account"` passes. Skips `placeholder`, `example`, `hint`, `label` and `description` values. In a test file (a `.test.` or `.spec.` name, or a `__tests__`, `test`, `tests` or `e2e` folder), an `example.com` URL passes; every other placeholder still reports. |
| `noTautologicalAssertion` | recommended | error | 🟢 | `expect(x).toBe(x)`, `toEqual` or `toStrictEqual` with the same literal on both sides. | Literals only, so `expect(a).toBe(1)` passes. |
| `noDoubleAssertion` | strict | warning | 🟡 | `x as unknown as T` and `x as any as T`. | Single assertions, `as const`, and object, array and function sources pass. A generic helper that widens a type on purpose still reports. |
| `noBannerComment` | strict | information | 🟢 | A decorative comment made of separator runs (`====`, `----`, `****`, ...), or text wrapped in them. | Skips the leading `*` of JSDoc lines and a separator under a heading line; `// a - b` passes. |
| `noEmojiInComment` | strict | information | 🟢 | An emoji in a comment. | Ignores ©, ®, ™ and ⚠, and emoji inside quotes. |
| `noUntrackedTodo` | strict | information | 🟢 | `TODO`, `FIXME`, `HACK` or `XXX` that names no issue. | Passes with an issue key (`ABC-12`), a `#123` reference or a URL. Skips `XXX-` formats and file names such as `TODO.md`. |
| `noAiAttribution` | recommended | warning | 🟢 | A comment that credits a named AI tool or vendor with the code, calls the code AI-made, or is a co-author line that names one. | Reads comments only. Skips comments that say example, fixture or test case. |
| `noStepComment` | recommended | information | 🟡 | A comment that starts `Step <n>` followed by `:`, `.` or `-`. | Skips JSDoc blocks. |
| `noHedgingComment` | strict | information | 🟡 | A comment that hedges about the code: "should work", "hopefully", "not sure if", "might not be the best", "probably not the right". | "should work around" passes. A plain statement of intent with "should work" still reports. |
| `noNarratorComment` | strict | information | 🟡 | A `//` or `/*` comment that starts "This function", "This class", "This hook" and the like, followed by a verb such as handles, returns or is used to. | Skips `/**` blocks. A comment that goes on to explain why still reports. |
| `noFillerJsDoc` | recommended | information | 🟡 | In a `/**` block: an `@param` whose text only repeats its name, an `@returns` of only "the result", "the value" or "the data", or a first line that starts "This function is used to". | An `@param` with any word beyond its name and "the" or "a" passes. |
| `noCommentedOutCode` | strict | information | 🟡 | Four or more stacked `//` lines that read as code. | Skips a run whose first line ends in `:`, and JSDoc examples. A usage example under a plain heading still reports. |
| `noRestatingComment` | strict | information | 🔴 | A short `//` comment that starts with a plain action verb and only repeats the names in the next statement, such as `// Increment counter` above `counter++`. | Skips wrapped lines and comments with because, since, if, when, unless, only, must, should, avoid or ensure. A label above a group of lines still reports. |
| `noVagueErrorMessage` | recommended | warning | 🟢 | `throw new XError("...")` or `Promise.reject(new XError("..."))` whose whole message is generic, such as "Something went wrong", "Unknown error", "Operation failed" or "Oops". | The whole message must match, so `"Failed to parse config"` passes. |
| `noGenericName` | recommended | information | 🟡 | A binding named `data`, `temp`, `tmp`, `result`, `value`, `item`, `obj`, `arr`, `str`, `num` or `val` plus digits, or `helper`, `util`, `handler`, `handle`, `process`, `do`, `execute` or `perform` plus digits. | Needs the digits, so `data`, `result` and `sha256` pass. |
| `noCatchReportsSuccess` | recommended | warning | 🟡 | A catch with no `throw` that never reads its error and returns `true`, or an object with `success: true`, `ok: true`, or `status` set to `"ok"` or `"success"`. | A catch that reads its error or rethrows passes. A plain `return true` passes in a predicate whose try block returns something other than `true`, such as `false` or a comparison. |
| `noUncheckedFetchResponse` | strict | warning | 🔴 | In one function, a global `fetch` response read with `.json()`, `.text()`, `.blob()` or `.arrayBuffer()` while the function reads no `.ok` or `.status`. | Any `.ok` or `.status` read in the same function passes. A helper that checks the status in another function still reports. |
| `noDatedHistoryComment` | recommended | information | 🟡 | A comment that holds an ISO date (`YYYY-MM-DD`) next to an event or decision word: CI, production, incident, outage, decision, broke, failed, regression and the like. | A date alone passes. Skips copyright and license lines, `@since` and `@deprecated` tags, and dates inside URLs or quotes. |
| `noValueHistoryInComment` | recommended | information | 🟡 | A comment that records an earlier value or version: "was" before a number or quoted value, "(was ...)", "used to be", "changed from ... to", "previously" before a value, or a version followed by did, checked, returned or sent. | "was" before a word passes, so `// the token was validated above` passes. |
| `noFallbackInAssertion` | recommended | warning | 🟡 | A `??` fallback, or a ternary with a literal arm, inside an `expect(...)` assertion: the `expect` argument or the matcher argument of the same chain. | The only rule that looks at `??`. Fallbacks in test setup, in helpers and in `const` lines before `expect` pass. A matcher argument that picks one of two literals by a fixed test case passes too: the choice reads a `const` item, or a tuple slot, of a `for...of` over an inline array whose items for that name are all literals. It may read the value itself, compare it with a literal, or read a `const` that holds that comparison. A named case list, an object case and `test.each` still report. |
| `noFilePathInComment` | recommended | information | 🟡 | A comment that names a source file by a relative path with an extension (`.ts`, `.tsx`, `.js`, `.jsx`, `.mjs`, `.cjs`, `.json`), or a backticked file name with one of those extensions, or a bare file name ending in `.ts`, `.tsx`, `.jsx`, `.mjs` or `.cjs`, such as `(format-date.ts)`. | Skips `@see` and `{@link}` tags, URLs, `/// <reference>` directives, tool directives, JSDoc examples and package names such as `@scope/pkg`. A bare `.js` or `.json` name, a quoted name and a glob such as `*.ts` pass, so `Node.js` and `package.json` pass. |
| `noConstantAlias` | recommended | information | 🟡 | A `const` whose name and value are both SCREAMING_CASE identifiers, so it only renames another constant. | Member access, calls, other expressions, destructuring and lower-case names pass. |
| `noProcessEnvWrite` | recommended | warning | 🟡 | A runtime write to `process.env`: `=`, `\|\|=`, `??=` or `&&=` on a key, `delete process.env.X`, or `Object.assign(process.env, ...)`. | Reads pass. Skips writes inside `beforeAll`, `beforeEach`, `afterAll` and `afterEach` callbacks. |
| `noShoutingComment` | strict | information | 🟡 | A comment that stresses a word in capitals, such as NOT, NEVER, ALWAYS, ONLY, MUST or IMPORTANT, or a plain word such as SAME, ONCE, THIS, BEFORE, FIRST, LAST, CURRENT or LATEST. | Acronyms, TODO, FIXME, HACK, XXX, NOTE, constant names such as `LAST_SEEN`, quoted words and JSDoc examples pass. A generated-file header or an SQL term such as NOT NULL or NULLS LAST still reports. |
| `noHandRolledEnvParser` | strict | information | 🔴 | In one function, a `readFileSync` or `Bun.file(...).text()` read of a `.env` path, split into lines and written to `process.env` or a key-value map. The runtime already loads `.env` files. | Other files and `.env.example` pass. A loader the project needs on purpose still reports. |
| `noLongCommentWall` | strict | information | 🔴 | A run of five or more stacked `//` lines, reported once on its first line. | Skips a header at the top of the file, `/**` blocks and commented-out code. A long note on a real trap still reports. |
| `noFileSummaryComment` | strict | information | 🟡 | A `//` header at the top of a file that is one sentence and only says what the file does: it opens with a verb such as Reports, Checks, Runs or Provides, with a label such as "Release helper:" or "Helpers for", or with "This file". | Only a block before the first `import`, or one with a blank line under it. Skips headers with more than one sentence or with because, since, so, unless, must, do not, needs, why or note, plus license and tool lines. A one-sentence header that states a useful fact still reports. |
| `noSingleLetterName` | strict | information | 🟡 | A variable, function, parameter, catch binding or destructured name whose whole name is one letter, callbacks and loop counters included. | Import names, type parameters, `_` and `$` pass. Loop counters, sort comparators and coordinates such as `i`, `a`, `b` and `x` still report. |
| `noPlanIdInComment` | strict | information | 🔴 | A comment that cites a plan step id in parentheses, such as `(T27)` or `(MH2, MH3; G2)`, or opens with one before `:` or `(`, such as `T27: cache the token`. The parentheses may span `//` comments on adjacent lines; the finding is then on the line of the first id. An id is `T`, `F`, `G`, `B`, `S`, `P`, `X`, `MH`, `MN` or `FL` and one to three digits. | A blank line, an empty `//`, code or a block comment ends a run of lines. An issue key alone, an id inside a name such as `S3Client`, an id outside parentheses, quoted text and JSDoc examples pass. Test titles are not comments. A short label in parentheses such as `(S3)` or `(P1)` still reports. |
| `noBooleanWrappedAssertion` | recommended | information | 🟢 | An `expect(...)` whose argument is a `.startsWith`, `.endsWith` or `.has` call, matched with `toBe`, `toEqual` or `toStrictEqual` against `true` or `false`, with or without `.not`. A failure then prints only "expected false to be true". | `.includes`, `.some`, `.every` and a plain boolean pass; Biome's `nursery/useExpectToContain` reads a wrapped `.includes`. |
| `noLengthAboveZeroAssertion` | strict | information | 🟡 | An `expect(<value>.length)`, with or without a message argument, matched with `toBeGreaterThan(0)` or `toBeGreaterThanOrEqual(1)`: the test only says the list is not empty. | Any other number, `toHaveLength` and checks on the items pass. A search whose result count nobody can know ahead still reports. |
| `noSwallowedRejection` | strict | warning | 🟡 | A `.catch(...)` whose callback is an arrow function that only returns `undefined`, `null`, `false`, an empty string, an empty array or an empty object, whatever its parameters: the rejection becomes an empty value and the error is lost. | An empty block body (Biome's `noEmptyBlockStatements` reads it), a named value, a function call and a real value pass. On a local `const` promise, two shapes pass: `original.catch(...)` as its own statement when `return original` ends the function and is its only return, and `await original.catch(...)` when the next statement is `await expect(original).rejects.<matcher>(...)`. A read whose missing answer the next line checks still reports. |
| `noCatchReturnsFallback` | strict | warning | 🟡 | A catch with no `throw` that never reads its error, makes no logging call and returns `undefined`, `null`, `false`, an empty string, an empty array or an empty object. A logging call is any `console` method, or `error`, `warn`, `log`, `debug` or `info` on `logger` or `log`; any other call, such as cleanup, does not count. | A try block that calls `JSON.parse` or builds `new URL` passes, and so does a bare `return`. `return true` and success objects belong to `noCatchReportsSuccess`. A best-effort read that returns an empty list still reports. |
| `noMissingMatchEquality` | strict | warning | 🟡 | An `expect(...)` matched with `toBe`, `toEqual` or `toStrictEqual` where both sides read a numbered capture straight from a regex literal, such as `/id=(\d+)/.exec(page)?.[1]`. When neither text matches, both sides are `undefined` and the test passes. | `.not`, index 0, a named or dynamic index, a saved capture and `.match(...)` pass, and so does a comparison where only one side is such a capture. To fix one, save a capture in a `const`, assert that it is defined, then compare. A test that wants both captures to be missing still reports. |
| `noUnguardedAssertionLoop` | strict | information | 🔴 | A `for...of` directly in a `test` or `it` callback, `.each` included, over a name or a member path such as `report.items`, whose body asserts on the loop item. When the collection is empty, the loop skips its checks and the test still passes. | An array literal with at least one item passes, inline or in a `const` that still has its items at the loop. So does a loop after a check on the same collection, directly in the same test: an exact `length`, `size` or `toHaveLength` above 0, a lower length bound that excludes 0, `.not.toEqual([])`, `toContain`, `toContainEqual`, or `toEqual` or `toStrictEqual` with a filled array literal. `toEqual` does not count when each item is `undefined` or a lookup in the collection itself, such as `rows[0]`, because an empty list equals it. The check may read `<collection>.map(...)`. It stops counting when the test replaces the collection or changes its size, also through a call such as `Object.assign` or a chain such as `rows.sort().pop()`. Checks in nested callbacks, on values built from the item, or on `Object.entries(...)` and other calls are not read. To fix one, assert the exact count before the loop. A collection that may be empty on purpose still reports. |
| `noMixedStatusAssertion` | strict | warning | 🟡 | An `expect(...)` on a template literal that holds both `status`, or a member such as `run.status`, and a `JSON.stringify(...)` call, matched with `toContain` against one word with a space on each side, such as `" completed "`. Text in another field can hold the word, so the test passes with the wrong status. | `.not`, a tagged template, a text saved in a variable, joined strings, a list and any other needle pass, and so does a template that lacks one of the two parts. To fix one, compare the status and keep the context as the message: `expect(run.status, JSON.stringify(run)).toBe("completed")`. A test of the text itself, such as a rendered log line, still reports. |

Risk is the chance of a false positive:

- 🟢 low: the rule matches a narrow shape; false positives are rare.
- 🟡 medium: some ordinary code can trip it. A rule with a known false positive in its fixtures is at least 🟡.
- 🔴 high: expect false positives. A 🔴 rule, and every rule with a known false positive, ships in `strict` only.

Each rule has an invalid fixture and a valid fixture with its known false positives, run through the
real Biome binary.

What the package does not do, on purpose: no score or badge, no auto-fixes, no baseline file, no
languages other than JavaScript and TypeScript, and no rule that repeats a Biome, knip or jscpd
check.

## Dogfood

The rules were run on recent changes of a private TypeScript project. Counts and verdicts are in
[docs/dogfood/first-run.md](docs/dogfood/first-run.md). A second run, on one large pull request
of a private TypeScript project, is in [docs/dogfood/second-run.md](docs/dogfood/second-run.md).

## Development

Install the reviewed lock without running install scripts, then run the checks:

```sh
bun install --frozen-lockfile --ignore-scripts
bun run typecheck
bun run lint
bun run slop
bun test
bun run knip
bun run dup
bun run check
```

`bun run slop` runs every rule on the package's own code, fixtures left out, and fails on any
finding. `bun run check` runs the six checks in order. Every dependency is pinned exactly and
reviewed in [SECURITY-REVIEW.md](SECURITY-REVIEW.md).

### Release

In GitHub, open Actions, pick the `release` workflow, choose **Run workflow** on `main`, and pick
`patch`, `minor` or `major`. The workflow runs `bun run check` and takes the highest
`v<major>.<minor>.<patch>` tag, or `0.0.0` when there is none. It raises the part you picked and
writes the new version into `package.json` in a `chore(release): <version>` commit. It pushes only
the tag `v<version>` for that commit, then creates a GitHub release with generated notes. Nothing
is pushed to `main`, so `package.json` on `main` keeps `0.0.0`; the released version is in the tag.

## License

© Sillybit. Licensed under CC BY-ND 4.0 (Creative Commons Attribution-NoDerivatives 4.0
International). The full text is in [LICENSE](LICENSE); the limits are in [NOTICE](NOTICE).

Read this before you use it:

- The source is public, but CC BY-ND 4.0 bans sharing modified versions. You may use and copy the
  package as it is, with attribution. You may not publish a changed copy, a fork with changes, or a
  pull request that carries changes, without written approval from Sillybit.
- CC BY-ND 4.0 is not an OSI-approved open-source license. Treat this package as source-available.
- Creative Commons advises against using its licenses for software.
