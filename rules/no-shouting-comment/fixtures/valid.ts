// calls the API with JSON
// NOTE: kept for MAX_RETRIES
// prints "NEVER" as the label
export const label = "NEVER"

// TODO: retry once the SDK returns a URL
// FIXME: the CI run skips this
// HACK: XXX marks the slot
export const slot = 1

// reads Status.NONE and Mode.ALL
// the ONE_TIME and NOT_FOUND codes
// sets `ALWAYS` in the config
// keeps the value 'ONLY' as is
export const codes = ["ONE_TIME", "NOT_FOUND"]

/**
 * Loads the user.
 * @example
 * // NEVER pass an empty id
 * loadUser("a")
 */
export function loadUser(_id: string): void {}

/*
 * THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND,
 * INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY.
 */
export const license = "MIT"

// Notably, none of the steps run twice; it must stay that way.
export const steps = 3

// reads LAST_SEEN and CURRENT_USER from the row
export const columns = ["LAST_SEEN", "CURRENT_USER"]
