/// <reference path="./globals.d.ts" />
/** @see src/lib/format.ts */
export const format = "short"
// docs: https://example.org/a/b.ts
// from @scope/pkg
// from @scope/pkg/dist/index.js
// mirrored at example.org/a/b.ts
export const docs = true

/** Formats the date like {@link ./lib/format.ts}. */
export const date = "iso"

// biome-ignore lint/style/noDefaultExport: needed by src/routes/index.tsx
export default {}

// eslint-disable-next-line -- the old parser in src/a.ts needs it
export const disabled = 1

// matches every file under src/**/*.ts
// the import "./util.js" resolves at run time
// calls `res.json()` before reading the body
// the parser accepts json and yaml
// splits the path on / and drops the last part
export const notes = true

// runs on Node.js 22 and reads package.json at start
// lints every *.ts and *.test.tsx file, and skips .d.ts files
// loads "settings.ts" by name, then 'theme.tsx'
// the old entry was helper.js, with config.json beside it
export const bareNames = true

/**
 * Loads a module.
 * @example
 * // from src/lib/format.ts
 * loadModule("format")
 */
export function loadModule(_name: string): void {}
