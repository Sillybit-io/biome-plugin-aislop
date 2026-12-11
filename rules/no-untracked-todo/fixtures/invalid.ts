// TODO: split this function
export function parse(input: string): number {
  // FIXME handle negative numbers
  return Number.parseInt(input, 10)
}
/* HACK: works around a parser bug */
export const workaround = true
// XXX remove before release
export const debug = false
/**
 * Parses a list.
 * TODO add a limit
 */
export const list = (input: string): string[] => input.split(",")
