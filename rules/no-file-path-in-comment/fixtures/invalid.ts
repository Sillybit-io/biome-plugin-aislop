// set up in `server.config.ts`
export const port = 8080
// mirrors src/lib/format.ts
export const format = "short"
// see ./helpers/date.js for the parser
export const parser = "iso"
// keep in sync with ../shared/types.tsx and the API docs
export const shared = true
/**
 * Reads the flags.
 * The defaults live in config/flags.json.
 */
export function readFlags(): void {}
// copied from `lib/legacy.mjs`
export const legacy = false
export const tail = 1 // handled in scripts/build.cjs
/* matches the shape in src/types/user.d.ts */
export const shape = {}
// parsed by the date helper (format-date.ts)
export const dateHelper = "iso"
// the token cache in session-store.tsx keeps it warm
export const cache = true
