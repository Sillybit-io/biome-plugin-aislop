// Fixes the login redirect (SIL-57)
export const redirect = true
// Tracked in (#412)
export const tracked = true
// Upload through the S3Client with S3-compatible storage
export const upload = true
// The message reads "(T27)" verbatim
export const verbatim = "(T27)"
// Use `T27: done` as the label
export const label = "T27: done"
// Version (v1.2) and step 3 (T1.5)
export const version = "1.2"
// A T27 mention outside parentheses passes
export const mention = true
/**
 * Formats a label.
 *
 * @example
 * format("x") // (T27)
 */
export const format = (text: string) => text
// The tables (T100x, AT27, T1234) are names
export const tables = []
// Retry later (see the queue (backoff)) and T27 stays outside
export const later = true
// An open note (T27 never closes
export const open = true
