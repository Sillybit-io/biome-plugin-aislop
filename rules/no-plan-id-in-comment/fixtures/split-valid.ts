// A blank line ends the run (see

// T27)
export const blank = 1
// An empty comment ends it too (see
//
// T27)
export const empty = 1
// Code ends the run (see
export const code = 1
// T27)
export const afterCode = 1
// A block comment ends it (see
/* the queue */
// T27)
export const block = 1
/* A line comment after a block (see */ // the queue (see
// T27)
export const sameLine = 1
export const trailing = 1 // A trailing comment is not in the run (see
// T27)
export const afterTrailing = 1
// The group never closes (see
// T27 and the queue
export const unclosed = 1
// The message reads (literally
// "T27") here
export const quotedStep = 1
// The message reads (literally "run
// T27 now") here
export const quotedAcrossLines = 1
// A pipe (a 6" one or
// "T27") fits
export const strayMark = 1
// Fixes the login redirect (SIL-57,
// #412)
export const ticket = 1
// Formats a label.
// @example
// format(
//   T27)
export const example = 1
/**
 * Formats a label.
 *
 * @example
 * format(
 *   T27)
 */
export const jsDocExample = 1
// The parentheses (all on
// one line) end before T27 starts
export const outside = 1
