# Dependency security review

This file records the review of every package in `bun.lock`. A row in the inventory is a record,
not an approval: the owner's yes on the exact `bun.lock` SHA-256 below is the approval.

## Core dev dependencies, before install

Written on 2026-12-10, before any install. Nothing from these packages has run on this host.

- Direct pins: `@biomejs/biome` 2.6.10, `@biomejs/runtime` 2.6.10, `@types/bun` 1.4.5,
  `typescript` 7.0.2; peer `@biomejs/biome` 2.6.10.
- Lock: `bun install --lockfile-only --ignore-scripts` (Bun 1.4.3) wrote `bun.lock` with 37
  `name@version` entries.
- `bun.lock` SHA-256: `63a1535745f6c862c4b2bb32a0c8a6ec48a62c00855dd74438a94be6dfc8b4e8`
- Install after the owner's yes: `bun install --frozen-lockfile --ignore-scripts`.
  `package.json` holds `"trustedDependencies": []`, so Bun's default trusted list is off. No
  package in the lock declares an install script (`hasInstallScript` is false for all 37).

### How the checks ran

- Registry metadata came from `https://registry.npmjs.org/<name>`. Each entry's
  `dist.integrity` was compared with the lock's SHA-512, and every `dist.signatures` entry was
  verified over `<name>@<version>:<integrity>` with the key from
  `https://registry.npmjs.org/-/npm/v1/keys` that has the same `keyid`.
- Provenance: the bundle from `https://registry.npmjs.org/-/npm/v1/attestations/<name>@<version>`
  was read. Its subject SHA-512 was compared with the lock, and the DSSE signature was verified
  with the leaf certificate's key. Partial: the Fulcio chain and the Rekor inclusion proof were
  not checked.
- The 11 archives that Bun installs on Linux x64 (glibc or musl) were downloaded into a new,
  empty directory outside the repository. Each archive's SHA-512 matched the lock before it was
  unpacked, into a separate directory. Nothing was executed: scripts were read as text and
  binaries inspected with `file`, `strings`, `cmp` and `sha256sum` only.
- Bun's global cache already held 8 of those 11 packages from earlier installs. Each cached
  directory has the same files and bytes as the reviewed archive (`diff -r`). The other three
  (`@biomejs/runtime@2.6.10`, `@types/node@26.6.12`, `undici-types@8.14.1`) are not cached yet.
- GuardDog 3.2.0 scanned each of the 11 archives as
  `uvx --offline --python 3.12 guarddog@3.2.0 npm scan <archive> --output-format=json --no-sandbox`
  inside bubblewrap with no network, a read-only root, an empty `/tmp`, and throwaway overlays on
  uv's cache and tool directories. A finding is any `risks` entry or any match of a rule whose
  name does not start with `capability-`. GuardDog's source rules do not analyse native
  binaries.
- OSV: `POST https://api.osv.dev/v1/query` with the name, version and ecosystem `npm`, for all 37.
  Only a clear HTTP 200 with no `vulns` counts as clean.
- The review's own network use: the npm registry, the OSV API, GitHub (API, raw files and
  release assets) and `packages.microsoft.com` for Microsoft's release key. Each request sent only
  package names, versions and paths. GuardDog came from uv's existing cache and ran offline.

### Packages whose code can run here

Bun installs an optional platform package only when its `os` and `cpu` match, so on this host
and on a Linux x64 CI runner these six packages hold code that can run.

#### `@biomejs/biome@2.6.10` (launcher)

- Source: npm; repository `biomejs/biome`, directory `packages/@biomejs/biome`. Licence
  `MIT OR Apache-2.0`. Six npm maintainers (ematipico, conaclos, dyc3, nhedger, dominionl,
  siketyan); published by GitHub Actions through npm trusted publishing.
- Archive: SHA-512 equals the lock; registry signatures verified.
- Provenance: SLSA v1 and npm publish attestations verified. Built from `biomejs/biome` commit
  `2bd04a2562b4930613dfdf6e394454fb67619f7a`, workflow `.github/workflows/release.yml` on
  `refs/heads/main`. The tag `@biomejs/biome@2.6.10` points to the same commit.
- Shipped files against source: `bin/biome` is byte-identical to
  `packages/@biomejs/biome/bin/biome` at that commit. The rest are README, licence and two JSON
  schema files.
- Behaviour: `bin/biome` runs `ldd --version` to detect musl, then spawns the platform binary
  (`@biomejs/cli-linux-x64/biome`, or the musl one) with the same arguments, and adds
  `BIOME_DISTRIBUTION=npm`, `JS_RUNTIME_VERSION`, `JS_RUNTIME_NAME` and, when set,
  `NODE_PACKAGE_MANAGER` to the environment. `BIOME_BINARY` overrides which binary it runs. It
  reads nothing else, writes nothing and opens no connection.
- GuardDog: exit 0, 0 issues, `no_risks_detected`. Partial: the rules matched nothing in the
  extensionless `bin/biome`, which does spawn processes, as read above.
- OSV: clean.
- History: first published 2023-08-17, 165 versions; all of the last 30 by the trusted
  publisher. Recent: 2.6.6 (2026-11-06), 2.6.7, 2.6.8, 2.6.9, 2.6.10 (2026-12-03), the current
  `latest`.
- Gaps: no reproducible build; the Fulcio chain and Rekor proof were not checked.

#### `@biomejs/cli-linux-x64@2.6.10` and `@biomejs/cli-linux-x64-musl@2.6.10` (native binaries)

- Source: npm, same maintainers, trusted publisher and provenance as above (same commit and
  workflow). Licence `MIT OR Apache-2.0`. Each holds `biome`, `package.json` and `CHANGELOG.md`;
  no scripts. `package.json` names `libc` `glibc` or `musl`.
- Archives: SHA-512 equals the lock; registry signatures and provenance verified.
- Artifact against release: `biome` (glibc, SHA-256
  `9a81ccc455f1705939cd3220f8b5bc77cd726e2ab81cb7e9e60ecf1b1421bfc6`) is byte-identical to the
  GitHub release asset `biome-linux-x64` of release `@biomejs/biome@2.6.10`, and the musl
  `biome` (`560c8abd9d0d3de7f38ec43dc22e34fce94201ff8fc8bde4ba62d6d599afee1c`) to
  `biome-linux-x64-musl`. Both come from the same release workflow, so this is not an
  independent build.
- Behaviour: reads the Biome config and the files it is asked to check; writes only with
  `--write` or `--fix`. In the `biome_cli`, `biome_fs` and `biome_service` sources at the commit
  above, it spawns only `git` (`crates/biome_fs/src/fs/os.rs`, for the changed and staged file
  lists), `node` (`biome migrate`) and `brew` (`biome upgrade` under Homebrew). The only HTTP client (`ureq`, through
  `self_update`) sits in `crates/biome_cli/src/commands/upgrade.rs` (read at the commit above),
  used only by `biome upgrade`, which refuses npm installs. `ureq` appears in no other `biome_cli`
  source file. The binary's strings hold no telemetry address; its URLs are documentation and
  rule-example links. Nothing to turn off.
- GuardDog: exit 0, 0 issues each. Partial: native binaries are not analysed.
- OSV: clean.
- History: first published 2023-08-18 (glibc) and 2023-12-13 (musl), 158 and 132 versions; all
  of the last 30 by the trusted publisher.
- Gaps: no reproducible build; behaviour is from source reading and `strings`, not a traffic
  capture; Fulcio chain and Rekor proof not checked.

#### `@biomejs/runtime@2.6.10` (plugin types)

- Source: npm, same maintainers and trusted publisher; repository directory
  `packages/@biomejs/runtime`. Licence `MIT OR Apache-2.0`. A new package: first published
  2026-10-07, 11 versions, released together with Biome (2 by ematipico, 9 by the trusted
  publisher).
- Archive: SHA-512 equals the lock; registry signatures and provenance (same commit and workflow
  as Biome) verified.
- Shipped files against source: `plugin.js`, `plugin.d.ts`, `js_ast.d.ts`, `semantic.d.ts` and
  `diagnostics.d.ts` are byte-identical to `packages/@biomejs/runtime/` at that commit.
- Behaviour: the only code is `plugin.js`, three lines that throw an error saying the module is
  for Biome JS plugins. Biome provides the real module inside its own runtime. The script
  `test:types` is a development script, not an install hook.
- GuardDog: exit 0, 0 issues. OSV: clean.
- Gaps: Fulcio chain and Rekor proof not checked.

#### `typescript@7.0.2` (launcher and JavaScript API)

- Source: npm; built from `microsoft/typescript-go` (`gitHead`
  `2bd066d87f5bafd315be9f40889d0a60b9e58e0b`, "Merge branch 'main' into ts7-release"). Licence
  `Apache-2.0`. Seven npm maintainers (microsoft1es, typescript-bot, weswigham, andrewbranch,
  typescript-deploys, microsoft-oss-releases, jakebailey); published by `microsoft1es`.
- Archive: SHA-512 equals the lock; registry signature verified. Its SHA-256
  (`da2513f4b95176d6dde8b51aab7afe8a927656c9d277369793f77f7e59371c08`) equals the digest of the
  `typescript.tgz` asset of GitHub release `v7.0.2` in `microsoft/TypeScript`.
- Provenance: none. npm has no attestation for any `typescript` 7.0.2 package.
- Shipped files against source: `lib/tsc.js`, `lib/getExePath.js` and `lib/version.cjs` are
  byte-identical to `_packages/native-preview/lib/{tsgo.js,getExePath.js,version.cjs}` at the
  `gitHead`; `bin/tsc` equals `bin/tsgo` except that it imports `tsc.js` instead of `tsgo.js`.
- Behaviour: `bin/tsc` reads `package.json`, resolves `@typescript/typescript-linux-x64`, and
  runs its `lib/tsc` with the same arguments (`process.execve`, or `execFileSync`). No network,
  no writes of its own. `dist/` (an unstable JavaScript API that spawns `tsc` as a server) and
  `vendor/vscode-jsonrpc` load only through `typescript/unstable/*` imports; nothing in this
  repository makes one. The vendored `package.json` holds development scripts, not install hooks.
- GuardDog: exit 0, 5 issues, `no_risks_detected`; only `capability-` rules matched (the file
  read in `getExePath.js`, the spawn in `dist/api/syncChannel.js`, the vendored scripts).
- OSV: clean.
- History: first published 2012-10-01, 3910 versions; all of the last 30 (daily 7.2 dev builds)
  by `microsoft1es`. 7.0.2 was published 2026-07-08 and is the current `latest`.
- Gaps: no npm provenance; `dist/` and `vendor/` were not compared with source (compiled output,
  not loaded by this repository); no reproducible build.

#### `@typescript/typescript-linux-x64@7.0.2` (native `tsc`)

- Source: npm, same maintainers and publisher as `typescript`, same `gitHead`. Licence
  `Apache-2.0`. Holds `lib/tsc`, a static Go binary, `lib/tsc.sig`, 108 `lib.*.d.ts` files,
  licence and notice files; no scripts.
- Archive: SHA-512 equals the lock; registry signature verified. Its SHA-256
  (`7ecad6f67377e831856367ab062ef394f21506a611405bf8ac0ff039348637d3`) equals the digest of the
  release asset `typescript-linux-x64.tgz` of `microsoft/TypeScript` release `v7.0.2`.
- Signature: `lib/tsc.sig` is a good PGP signature of `lib/tsc` by "Microsoft (Release signing)",
  key fingerprint `BC52 8686 B50D 79E3 39D3 721C EB3E 94AD BE12 29CF`, fetched from
  `https://packages.microsoft.com/keys/microsoft.asc`. The key is not certified by a trusted
  signature here.
- Behaviour: reads `tsconfig.json` and the sources it names, writes emitted files only when the
  config emits. The binary's strings hold no `net/http` client; its URLs are `aka.ms`
  documentation links. Its language-server telemetry events go to the editor over the LSP
  connection, not to the network. Nothing to turn off.
- GuardDog: exit 0, 6 issues, `no_risks_detected`; only `capability-` rules matched, all inside
  `lib.dom.d.ts`. Partial: the binary is not analysed.
- OSV: clean.
- Gaps: no npm provenance; no reproducible build; not a traffic capture.

### Type-only packages

These five hold only `.d.ts`, JSON and Markdown: no JavaScript, no `bin`, no install hook. Bun
installs them; nothing runs. GuardDog: exit 0, `no_risks_detected`, only `capability-` rules
matched (API names in declarations). OSV: clean.

- `@types/bun@1.4.5`: DefinitelyTyped, published by `types`; one line,
  `/// <reference types="bun-types" />`. 77 versions since 2023-12-15. No provenance.
- `bun-types@1.4.5`: `oven-sh/bun`, `packages/bun-types`, published by GitHub Actions through
  trusted publishing, without an attestation. Its `scripts` (`build`, `prebuild`, `test`,
  `fmt`) are development scripts, not install hooks.
- `@types/node@26.6.12`: DefinitelyTyped, published by `types`; pulled in by `bun-types`, which
  asks for `*`. **Published 2026-12-10 11:38 UTC, less than a day before this review.** No
  provenance.
- `undici-types@8.14.1` (pulled by `bun-types` with `*`) and `undici-types@8.9.0` (pulled by
  `@types/node` with `~8.9.0`): `nodejs/undici`, SLSA v1 provenance verified.

### Platform packages that cannot run here

The other 24 packages are Biome and TypeScript binaries for other systems (Windows, macOS,
Android, BSD, AIX, SunOS, other Linux CPUs). Bun skips an optional package whose `os` or `cpu`
does not match, so neither this host nor a Linux x64 CI runner installs or runs them. They got the metadata checks only: lock
SHA-512, registry signature, provenance where it exists, and OSV.

### Inventory

| Package | Published | Lock = registry SHA-512 | Registry signature | Provenance | OSV | Runs on Linux x64 |
| --- | --- | --- | --- | --- | --- | --- |
| `@biomejs/biome@2.6.10` | 2026-12-03 | match | verified | SLSA v1, verified | clean | yes, launcher |
| `@biomejs/cli-android-arm64@2.6.10` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@biomejs/cli-android-x64@2.6.10` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@biomejs/cli-darwin-arm64@2.6.10` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@biomejs/cli-darwin-x64@2.6.10` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@biomejs/cli-linux-arm64-musl@2.6.10` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@biomejs/cli-linux-arm64@2.6.10` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@biomejs/cli-linux-x64-musl@2.6.10` | 2026-12-03 | match | verified | SLSA v1, verified | clean | yes, binary (musl) |
| `@biomejs/cli-linux-x64@2.6.10` | 2026-12-03 | match | verified | SLSA v1, verified | clean | yes, binary (glibc) |
| `@biomejs/cli-win32-arm64@2.6.10` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@biomejs/cli-win32-x64@2.6.10` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@biomejs/runtime@2.6.10` | 2026-12-03 | match | verified | SLSA v1, verified | clean | `plugin.js` only throws |
| `@types/bun@1.4.5` | 2026-11-20 | match | verified | none | clean | no, types only |
| `@types/node@26.6.12` | 2026-12-10 | match | verified | none | clean | no, types only |
| `@typescript/typescript-aix-ppc64@7.0.2` | 2026-07-08 | match | verified | none | clean | no |
| `@typescript/typescript-darwin-arm64@7.0.2` | 2026-07-08 | match | verified | none | clean | no |
| `@typescript/typescript-darwin-x64@7.0.2` | 2026-07-08 | match | verified | none | clean | no |
| `@typescript/typescript-freebsd-arm64@7.0.2` | 2026-07-08 | match | verified | none | clean | no |
| `@typescript/typescript-freebsd-x64@7.0.2` | 2026-07-08 | match | verified | none | clean | no |
| `@typescript/typescript-linux-arm64@7.0.2` | 2026-07-08 | match | verified | none | clean | no |
| `@typescript/typescript-linux-arm@7.0.2` | 2026-07-08 | match | verified | none | clean | no |
| `@typescript/typescript-linux-loong64@7.0.2` | 2026-07-08 | match | verified | none | clean | no |
| `@typescript/typescript-linux-mips64el@7.0.2` | 2026-07-08 | match | verified | none | clean | no |
| `@typescript/typescript-linux-ppc64@7.0.2` | 2026-07-08 | match | verified | none | clean | no |
| `@typescript/typescript-linux-riscv64@7.0.2` | 2026-07-08 | match | verified | none | clean | no |
| `@typescript/typescript-linux-s390x@7.0.2` | 2026-07-08 | match | verified | none | clean | no |
| `@typescript/typescript-linux-x64@7.0.2` | 2026-07-08 | match | verified | none; PGP-signed binary | clean | yes, binary |
| `@typescript/typescript-netbsd-arm64@7.0.2` | 2026-07-08 | match | verified | none | clean | no |
| `@typescript/typescript-netbsd-x64@7.0.2` | 2026-07-08 | match | verified | none | clean | no |
| `@typescript/typescript-openbsd-arm64@7.0.2` | 2026-07-08 | match | verified | none | clean | no |
| `@typescript/typescript-openbsd-x64@7.0.2` | 2026-07-08 | match | verified | none | clean | no |
| `@typescript/typescript-sunos-x64@7.0.2` | 2026-07-08 | match | verified | none | clean | no |
| `@typescript/typescript-win32-arm64@7.0.2` | 2026-07-08 | match | verified | none | clean | no |
| `@typescript/typescript-win32-x64@7.0.2` | 2026-07-08 | match | verified | none | clean | no |
| `bun-types@1.4.5` | 2026-11-19 | match | verified | none | clean | no, types only |
| `typescript@7.0.2` | 2026-07-08 | match | verified | none | clean | yes, launcher |
| `undici-types@8.14.1` | 2026-12-04 | match | verified | SLSA v1, verified | clean | no, types only |
| `undici-types@8.9.0` | 2026-07-24 | match | verified | SLSA v1, verified | clean | no, types only |

### Open points for the owner

- No package has a GuardDog finding, an OSV advisory, an install script, or a mismatch.
- TypeScript 7.0.2 has no npm provenance. Its archives match Microsoft's GitHub release assets,
  and the native `tsc` carries a good Microsoft release-key signature.
- `@types/node@26.6.12` is less than a day old. It is type declarations only, so no code from it
  runs.
- No binary was rebuilt from source; the Fulcio chains and Rekor proofs were not checked.

Owner acceptance: pending.

## knip and jscpd, before install

Written on 2026-12-11, before any install. Nothing from these packages has run on this host.

- Direct pins added: `knip` 6.55.0 and `jscpd` 5.4.3, both exact dev dependencies. The four core
  pins are unchanged.
- Lock: `bun install --lockfile-only --ignore-scripts` (Bun 1.4.3) added 74 `name@version`
  entries; `bun.lock` now holds 112. It fetched registry metadata only: none of the new packages
  is in Bun's global cache, apart from five already there from earlier installs (`picomatch`,
  `resolve-pkg-maps`, `smol-toml`, `yaml`, `zod`), each byte-identical to the reviewed archive.
- `bun.lock` SHA-256: `ab74d35b721564b5d169490cfbad7dbb34cd49b196572fa0d0d8798ded12d99d`
- Install after the owner's yes: `bun install --frozen-lockfile --ignore-scripts`.
  `"trustedDependencies": []` stays. No new package declares an install script
  (`hasInstallScript` is false for all 74). Six declare a `prepare` script (`@tybys/wasm-util`,
  `fd-package-json`, `formatly`, `parse-standard-args`, `tinyexec`, `walk-up-path`); a package
  manager never runs `prepare` for a registry install.

### How the checks ran

- Registry metadata, registry signatures, provenance and OSV ran for all 74, exactly as in the
  core dev dependencies section above (same script).
- The 28 archives that hold code Bun installs on Linux x64 were downloaded into a new, empty
  directory outside the repository. Each archive's SHA-512 matched the lock before it was
  unpacked. Nothing was executed: files were read as text, binaries inspected with `file`,
  `strings` and `sha256sum` only.
- Source: each package's repository at its provenance commit, or at its `gitHead` or release tag
  when there is no provenance, came from `codeload.github.com` as a tarball. Shipped files were
  compared with it in two ways. A file that exists at the same path in the source is compared byte
  for byte. A compiled file (`dist/x.js` from `src/x.ts`) is matched to its source file, and the
  check fails when the compiled file imports a package, or uses a sensitive API (`child_process`,
  spawn, `fetch`, `http`, `eval`, `new Function`, `Worker`, file writes, `process.env`), that the
  source file does not. This is not a rebuild.
- GuardDog 3.2.0 scanned the 28 archives with the same bubblewrap sandbox as in the core dev
  dependencies section (no network, read-only root, empty `/tmp`, throwaway uv overlays). The
  other 46 packages got the metadata checks only.
- The review's own network use: the npm registry, the OSV API and GitHub (API, `codeload` and
  release assets). Each request sent only package names, versions, repository paths and commits.

### Packages whose code can run here

Bun installs an optional platform package only when its `os` and `cpu` match. On this host and a
Linux x64 CI runner, these hold code that can run.

#### `knip@6.55.0` (CLI and library)

- Source: npm; repository `webpro-nl/knip`, directory `packages/knip`. Licence `ISC`. One npm
  maintainer, `webpro` (Lars Kappert), who published it by hand.
- Archive: SHA-512 equals the lock; registry signature verified.
- Provenance: none. Compared with the tag `knip@6.55.0` (commit
  `02890283d13e71da6ad7c928b1f914ee13db9863`, unsigned tag, 2026-12-09).
- Shipped files against source: `bin/knip.js` and `bin/knip-bun.js` are byte-identical; all 588
  `dist/**/*.js` files map to a `src/**/*.ts` file with the same package imports and the same
  sensitive API names. The rest are `.d.ts`, two JSON schemas, README and licence.
- Behaviour: reads the project's config files, `package.json` files and sources. It loads JS or
  TS config files (its own and those of tools its plugins know, such as `vite.config.ts`) through
  `jiti`, which runs that project code; this repository has none. It spawns `git` only:
  `git rev-parse --git-path hooks` (`dist/util/git.js`) and, in the Railway plugin, `git config
  --local --get-regexp` for remote URLs. Its `varlock` plugin, active only when `varlock` is a
  dependency, reads `.env` files for directives, which is why GuardDog flags it. It writes only
  with flags: `--cache` (cache file), `--fix` (edits files, then runs `formatly` with `--format`),
  a report file, or the suppressions file. No HTTP client and no telemetry in `dist/`.
- GuardDog: exit 0, 7 issues, label `low`. Two non-capability matches, both read: the `.env`
  name test in `dist/plugins/varlock/scan.js` above, and the `Δ` in a `Δheap` column header in
  `dist/util/Performance.js`.
- OSV: clean.
- History: first published 2022-10-09, 647 versions, all of the last 30 by `webpro`. Releases are
  frequent: 6.51.1 (2026-12-04) to 6.55.0 (2026-12-09), the current `latest`.
- Gaps: no npm provenance; `dist/` compared by imports and API names, not rebuilt; tag unsigned.

#### `jscpd@5.4.3` (launcher)

- Source: npm; repository `kucherenko/jscpd`, directory `rust/jscpd`. Licence `MIT`. One npm
  maintainer, `apk` (Andrey Kucherenko), who published it with provenance.
- Archive: SHA-512 equals the lock; registry signatures and provenance (SLSA v1) verified. Built
  from commit `b82d84186389590fed0813d005391f3b8147dcfa`, workflow `.github/workflows/release.yml`
  on `refs/heads/master`; the tag `v5.4.3` points to the same commit.
- Shipped files against source: `run-jscpd.js`, `index.js`, `platform-map.js` and `index.d.ts`
  are byte-identical to `rust/jscpd/` at that commit.
- Behaviour: picks the platform package from `process.platform`, `process.arch` and the glibc
  version in `process.report`, and runs its `bin/jscpd` with the same arguments
  (`spawnSync`). Nothing else.
- GuardDog: exit 0, 4 issues, `no_risks_detected`; only `capability-` rules matched. OSV: clean.
- History: first published 2013-06-03, 191 versions, all of the last 30 by `apk`. Version 5 is a
  Rust rewrite; 5.4.3 (2026-11-08) is the current `latest`.

#### `jscpd-linux-x64-gnu@5.4.3` and `jscpd-linux-x64-musl@5.4.3` (native binaries)

- Source: npm, same maintainer, commit, workflow and provenance as `jscpd`. Licence `MIT`. Each
  holds `bin/jscpd`, licence, README and `package.json`; no scripts. First published 2026-07-08,
  17 versions each.
- Artifact against release: `bin/jscpd` (glibc, SHA-256
  `8fb77187f871c40563389f69dc3c957c35756db69dcd5640ebe445b88d0f53be`) is byte-identical to the
  binary in the GitHub release asset `jscpd-linux-x64-gnu.tar.gz` of `v5.4.3`, and the musl one
  (`0fb4428c75c17954479aec51dc6509cc26be665131e6fcf96429bd6b3bb0d5a4`) to
  `jscpd-linux-x64-musl.tar.gz`. Both asset digests equal the release's `checksums.txt`. Same
  workflow, so not an independent build.
- Behaviour (from the Rust source at the commit): reads its config and the files it scans; spawns
  only `git` (`crates/cpd-finder/src/git.rs`, for changed-file and baseline modes). The only HTTP
  client (`ureq`) is in `crates/cpd-semantic`, used only by `--semantic-download` (fetches an
  embedding model from Hugging Face) and by an HTTP embeddings API you configure; neither is used
  here. File reporters write a report only when one is configured; the default console reporter
  writes nothing. After a run it may print tips; `--no-tips`, `"noTips": true` or
  `JSCPD_NO_TIPS` turns them off, and they are skipped in CI. No telemetry. The binary's URLs are
  documentation, project, schema and `huggingface.co` strings.
- GuardDog: exit 0, 0 issues each. Partial: native binaries are not analysed. OSV: clean.
- Gaps: no reproducible build; behaviour from source reading and `strings`, not a traffic capture.

#### `oxc-parser@0.161.0` and `oxc-resolver@11.25.0` (loaders)

- Source: npm; repositories `oxc-project/oxc` (`napi/parser`) and `oxc-project/oxc-resolver`
  (`napi`). Licence `MIT`. Maintainer `boshen`; all of the last 30 versions of each by the
  GitHub Actions trusted publisher.
- Archives: SHA-512 equals the lock; registry signatures and provenance verified. Built from
  `oxc-project/oxc` commit `0601085d91bc88dc2427cac98de5947d074a9ca7`
  (`.github/workflows/release_napi_parser.yml`) and `oxc-project/oxc-resolver` commit
  `f8a70f4fa90140a65fc8bd2aa11cea3a31a406f9` (`.github/workflows/release-napi.yml`).
- Shipped files against source: all 28 JS files of `oxc-parser` and the 4 of `oxc-resolver` are
  byte-identical to the source at those commits. `oxc-parser` also ships a WASI build
  (`parser.wasm32-wasip1.wasm`), loaded only when the native addon fails or
  `NAPI_RS_FORCE_WASI` is set.
- Behaviour: load the platform addon (`ldd --version` through `execSync` to detect musl;
  `NAPI_RS_NATIVE_LIBRARY_PATH` overrides the path). A `webcontainer-fallback` file runs
  `pnpm i` into `/tmp` only inside StackBlitz WebContainers (`process.versions.webcontainer`),
  never here.
- GuardDog: exit 0, 4 issues each, `no_risks_detected`; only `capability-` rules. OSV: clean.

#### `@oxc-parser/binding-linux-x64-{gnu,musl}@0.161.0` and `@oxc-resolver/binding-linux-x64-{gnu,musl}@11.25.0` (native addons)

- Source: npm, same publisher, commits, workflows and provenance as their loaders. Each holds one
  stripped ELF shared object (`.node`), README and `package.json`; no scripts.
- Behaviour: parse source text and resolve module paths through file system reads. Their
  `strings` hold no URL and no `connect`, `getaddrinfo`, `execve` or `posix_spawn`; the
  `oxc-resolver` napi crate depends only on `oxc_resolver`, `napi`, `indexmap`, `regress`,
  `tracing-subscriber` and `mimalloc-safe`.
- GuardDog: exit 0, 0 issues each. Partial: native binaries are not analysed. OSV: clean.
- Gaps: no GitHub release asset to compare with; no reproducible build.

#### Libraries knip loads

Each archive's SHA-512 equals the lock and its registry signature verified; OSV is clean for all.
"Compiled" means every `dist` file mapped to its source file with the same package imports and
sensitive API names.

- `globster@1.0.1` (glob walker and `.gitignore` reader): `webpro-nl/knip`, `packages/globster`,
  tag `globster@1.0.1` (commit `1a26c5f0ade48addab4b2b1cf9195e3a1f18494f`), licence `ISC`, no
  provenance. Compiled: 4 of 4. Reads directories and ignore files only. GuardDog: 4 issues,
  `no_risks_detected`. **New package:** first published 2026-12-01, 4 versions, one maintainer
  (`webpro`, knip's author), lives in knip's own repository.
- `jiti@2.7.0` (runtime TS loader): `unjs/jiti`, tag `v2.7.0` = `gitHead`
  `fd3bb289b75ed207edfb686d671ed50144f7e90f`, licence `MIT`, one maintainer `pi0`, no
  provenance. The 8 files in `lib/` are byte-identical; `dist/jiti.cjs` and `dist/babel.cjs` are
  minified bundles (jiti plus Babel) that the comparison cannot match. By design it transpiles
  and evaluates the files it is asked to load, and caches the output in
  `node_modules/.cache/jiti` (or the system temp directory). Like `get-tsconfig` it writes and
  deletes a `.is-fs-case-sensitive-test-<pid>` file to test case sensitivity. GuardDog: 8 issues,
  label `suspicious`: a `"process.env"` string in Babel's `import.meta.env` transform and a long
  Unicode range table in Babel's identifier tables, both in `dist/babel.cjs`, both read and
  benign. Gap: the bundles were read, not compared or rebuilt.
- `get-tsconfig@4.14.6` and `resolve-pkg-maps@1.0.0`: `privatenumber`, licence `MIT`.
  `get-tsconfig` has provenance (commit `f49c2622428ec18f03e24231481ba8ef43e6ae79`);
  `resolve-pkg-maps` (`gitHead` `6d788049958514dbce52ef2bebc633f0ad336b51`) has none and one
  version since 2022. Both ship one bundled file in ESM and CJS. Read `tsconfig.json` and
  `package.json` files; `get-tsconfig` writes and deletes the case-sensitivity test file above.
  GuardDog: 3 and 0 issues, `no_risks_detected`. Gap: bundles read, not compared.
- `picomatch@4.0.7` and `strip-json-comments@5.0.3`: plain JS, all files byte-identical to
  `gitHead` `6bb40679c218cefba5d4e9662408c5fdf699a8bb` and
  `7355ba42e0ad6e5cd27cc984add85355df50fa34`. Pure string functions. No provenance.
- `smol-toml@1.9.1` (provenance, commit `69aa050fef018b71799519bb2cbb54f158a0c5f9`, compiled
  10 of 10), `unbash@6.0.6` (`webpro-nl/unbash`, tag `6.0.6`, commit
  `e79eaa70a39fc4938706fa20ff9bbef03c3a044e`, no provenance, compiled 20 of 20) and
  `yaml@2.9.1` (`gitHead` `1440ecd3d1bff41e4ac399f8f6839e810328bd16`, no provenance, compiled
  148 of 148 plus 3 identical): parsers of strings, no I/O. `yaml` reads `LOG_TOKENS` and
  `LOG_STREAM` to print debug output (GuardDog's one `low` match) and has a `bin.mjs` CLI that
  nothing here calls. Five `yaml` files flagged by the comparison import `process`, `buffer`,
  `path` or `util` where the source imports the same module as `node:process`, `node:buffer`,
  `node:path` or `node:util`; checked by hand.
- `@oxc-project/types@0.161.0`: type declarations only.

#### Libraries only `knip --fix --format` loads

knip imports `formatly` only in `IssueFixer.js` after `--fix` with `--format`; this repository's
scripts never pass either.

- `formatly@0.12.3` (provenance, commit `b30906aa5d279a5edd010a7f0c68031d8afdad36`, compiled
  18 of 18 plus 1 identical): detects the project's formatter and spawns it (Biome, Prettier,
  dprint, Deno) on the changed files.
- `tinyexec@1.5.1` (provenance, commit `50f3d0d5d63c5f8b5918a197c1ea3a69f9fbd98b`): a small
  `child_process.spawn` wrapper, one bundled file, read.
- `package-manager-detector@1.10.0` (provenance, commit
  `ce3353c33b3a70e55f1e009b862ba797fc0ed8eb`, compiled 5 of 5): reads lock files; its
  `getPackageManagerConfig` runs the package manager's config command, which formatly does not
  call.
- `fd-package-json@2.0.0`, `walk-up-path@4.0.0`, `parse-standard-args@0.3.0`, `zod@4.6.7` and
  `@standard-schema/spec@1.1.0`: path walking, argument parsing and validation, no I/O beyond
  reading `package.json`. All have provenance except `walk-up-path` (`gitHead`
  `9fce3998c6924f2749c077122f24ebf4a7e45d7d`). Compiled 1, 2, 15, 248 and 2 files; `zod`'s
  shipped `src/` is byte-identical. `@standard-schema/spec`'s JS is an empty module.
- GuardDog: 2 to 5 issues each, all `no_risks_detected`.

### Packages that cannot run here

- 39 platform packages (other `jscpd`, `@oxc-parser` and `@oxc-resolver` builds for Windows,
  macOS, Android, FreeBSD, OpenHarmony and other Linux CPUs) are skipped because their `os` or
  `cpu` does not match.
- `@oxc-resolver/binding-wasm32-wasi@11.25.0` has `cpu: ["wasm32"]` (`bun.lock` records
  `"cpu": "none"`), so Bun skips it and, with it, its only dependents' tree: `@emnapi/core`,
  `@emnapi/runtime`, `@emnapi/wasi-threads`, `@napi-rs/wasm-runtime`, `@tybys/wasm-util` and
  `tslib`. To confirm after install: `ls node_modules/@emnapi` must fail.
- These got the metadata checks only. `@tybys/wasm-util` and `tslib` have no provenance.

### Inventory (knip and jscpd)

| Package | Published | Lock = registry SHA-512 | Registry signature | Provenance | OSV | Runs on Linux x64 |
| --- | --- | --- | --- | --- | --- | --- |
| `@emnapi/core@2.0.0-beta.3` | 2026-11-02 | match | verified | SLSA v1, verified | clean | no, wasm32 binding only |
| `@emnapi/runtime@2.0.0-beta.3` | 2026-11-02 | match | verified | SLSA v1, verified | clean | no, wasm32 binding only |
| `@emnapi/wasi-threads@2.2.0` | 2026-10-05 | match | verified | SLSA v1, verified | clean | no, wasm32 binding only |
| `@napi-rs/wasm-runtime@1.2.7` | 2026-11-03 | match | verified | SLSA v1, verified | clean | no, wasm32 binding only |
| `@oxc-parser/binding-android-arm-eabi@0.161.0` | 2026-11-30 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-parser/binding-android-arm64@0.161.0` | 2026-11-30 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-parser/binding-darwin-arm64@0.161.0` | 2026-11-30 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-parser/binding-darwin-x64@0.161.0` | 2026-11-30 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-parser/binding-freebsd-x64@0.161.0` | 2026-11-30 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-parser/binding-linux-arm-gnueabihf@0.161.0` | 2026-11-30 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-parser/binding-linux-arm-musleabihf@0.161.0` | 2026-11-30 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-parser/binding-linux-arm64-gnu@0.161.0` | 2026-11-30 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-parser/binding-linux-arm64-musl@0.161.0` | 2026-11-30 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-parser/binding-linux-ppc64-gnu@0.161.0` | 2026-11-30 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-parser/binding-linux-riscv64-gnu@0.161.0` | 2026-11-30 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-parser/binding-linux-riscv64-musl@0.161.0` | 2026-11-30 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-parser/binding-linux-s390x-gnu@0.161.0` | 2026-11-30 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-parser/binding-linux-x64-gnu@0.161.0` | 2026-11-30 | match | verified | SLSA v1, verified | clean | yes, native addon (glibc) |
| `@oxc-parser/binding-linux-x64-musl@0.161.0` | 2026-11-30 | match | verified | SLSA v1, verified | clean | yes, native addon (musl) |
| `@oxc-parser/binding-openharmony-arm64@0.161.0` | 2026-11-30 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-parser/binding-win32-arm64-msvc@0.161.0` | 2026-11-30 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-parser/binding-win32-ia32-msvc@0.161.0` | 2026-11-30 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-parser/binding-win32-x64-msvc@0.161.0` | 2026-11-30 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-project/types@0.161.0` | 2026-11-30 | match | verified | SLSA v1, verified | clean | no, types only |
| `@oxc-resolver/binding-android-arm-eabi@11.25.0` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-resolver/binding-android-arm64@11.25.0` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-resolver/binding-darwin-arm64@11.25.0` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-resolver/binding-darwin-x64@11.25.0` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-resolver/binding-freebsd-x64@11.25.0` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-resolver/binding-linux-arm-gnueabihf@11.25.0` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-resolver/binding-linux-arm-musleabihf@11.25.0` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-resolver/binding-linux-arm64-gnu@11.25.0` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-resolver/binding-linux-arm64-musl@11.25.0` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-resolver/binding-linux-ppc64-gnu@11.25.0` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-resolver/binding-linux-riscv64-gnu@11.25.0` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-resolver/binding-linux-riscv64-musl@11.25.0` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-resolver/binding-linux-s390x-gnu@11.25.0` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-resolver/binding-linux-x64-gnu@11.25.0` | 2026-12-03 | match | verified | SLSA v1, verified | clean | yes, native addon (glibc) |
| `@oxc-resolver/binding-linux-x64-musl@11.25.0` | 2026-12-03 | match | verified | SLSA v1, verified | clean | yes, native addon (musl) |
| `@oxc-resolver/binding-openharmony-arm64@11.25.0` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-resolver/binding-wasm32-wasi@11.25.0` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no, cpu wasm32 |
| `@oxc-resolver/binding-win32-arm64-msvc@11.25.0` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@oxc-resolver/binding-win32-x64-msvc@11.25.0` | 2026-12-03 | match | verified | SLSA v1, verified | clean | no |
| `@standard-schema/spec@1.1.0` | 2025-12-15 | match | verified | SLSA v1, verified | clean | empty module |
| `@tybys/wasm-util@0.10.5` | 2026-11-16 | match | verified | none | clean | no, wasm32 binding only |
| `fd-package-json@2.0.0` | 2025-05-26 | match | verified | SLSA v1, verified | clean | yes, library (formatly) |
| `formatly@0.12.3` | 2026-11-24 | match | verified | SLSA v1, verified | clean | yes, library (`knip --fix --format`) |
| `get-tsconfig@4.14.6` | 2026-12-04 | match | verified | SLSA v1, verified | clean | yes, library (knip) |
| `globster@1.0.1` | 2026-12-04 | match | verified | none | clean | yes, library (knip) |
| `jiti@2.7.0` | 2026-05-05 | match | verified | none | clean | yes, library (knip) |
| `jscpd-darwin-arm64@5.4.3` | 2026-11-08 | match | verified | SLSA v1, verified | clean | no |
| `jscpd-darwin-x64@5.4.3` | 2026-11-08 | match | verified | SLSA v1, verified | clean | no |
| `jscpd-linux-arm64-gnu@5.4.3` | 2026-11-08 | match | verified | SLSA v1, verified | clean | no |
| `jscpd-linux-arm64-musl@5.4.3` | 2026-11-08 | match | verified | SLSA v1, verified | clean | no |
| `jscpd-linux-x64-gnu@5.4.3` | 2026-11-08 | match | verified | SLSA v1, verified | clean | yes, binary (glibc) |
| `jscpd-linux-x64-musl@5.4.3` | 2026-11-08 | match | verified | SLSA v1, verified | clean | yes, binary (musl) |
| `jscpd-windows-arm64-msvc@5.4.3` | 2026-11-08 | match | verified | SLSA v1, verified | clean | no |
| `jscpd-windows-x64-msvc@5.4.3` | 2026-11-08 | match | verified | SLSA v1, verified | clean | no |
| `jscpd@5.4.3` | 2026-11-08 | match | verified | SLSA v1, verified | clean | yes, launcher |
| `knip@6.55.0` | 2026-12-09 | match | verified | none | clean | yes, CLI and library |
| `oxc-parser@0.161.0` | 2026-11-30 | match | verified | SLSA v1, verified | clean | yes, loader |
| `oxc-resolver@11.25.0` | 2026-12-03 | match | verified | SLSA v1, verified | clean | yes, loader |
| `package-manager-detector@1.10.0` | 2026-11-30 | match | verified | SLSA v1, verified | clean | yes, library (formatly) |
| `parse-standard-args@0.3.0` | 2026-11-18 | match | verified | SLSA v1, verified | clean | yes, library (formatly) |
| `picomatch@4.0.7` | 2026-08-24 | match | verified | none | clean | yes, library (knip) |
| `resolve-pkg-maps@1.0.0` | 2022-12-14 | match | verified | none | clean | yes, library (knip) |
| `smol-toml@1.9.1` | 2026-10-09 | match | verified | SLSA v1, verified | clean | yes, library (knip) |
| `strip-json-comments@5.0.3` | 2025-08-08 | match | verified | none | clean | yes, library (knip) |
| `tinyexec@1.5.1` | 2026-12-06 | match | verified | SLSA v1, verified | clean | yes, library (formatly) |
| `tslib@2.9.1` | 2026-10-30 | match | verified | none | clean | no, wasm32 binding only |
| `unbash@6.0.6` | 2026-12-06 | match | verified | none | clean | yes, library (knip) |
| `walk-up-path@4.0.0` | 2024-07-08 | match | verified | none | clean | yes, library (formatly) |
| `yaml@2.9.1` | 2026-09-11 | match | verified | none | clean | yes, library (knip) |
| `zod@4.6.7` | 2026-10-12 | match | verified | SLSA v1, verified | clean | yes, library (formatly) |

### Open points for the owner (knip and jscpd)

- No package has an OSV advisory, an install script, or a SHA-512, signature or provenance
  mismatch. GuardDog's three non-capability findings (`jiti`, `knip`, `yaml`) were read and are
  benign.
- `knip`, `globster`, `unbash`, `jiti`, `picomatch`, `yaml`, `strip-json-comments`,
  `resolve-pkg-maps` and `walk-up-path` have no npm provenance; they were compared with unsigned
  tags or `gitHead` commits.
- `globster` is ten days old (first published 2026-12-01). It comes from knip's author and lives
  in knip's repository.
- `jiti`'s and `get-tsconfig`'s bundled `dist` files were read, not compared with source; no
  `dist` was rebuilt, and no binary was rebuilt from source.

Owner acceptance (knip and jscpd): pending.
