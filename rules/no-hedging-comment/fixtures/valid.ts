// Callers should work around this by copying
export const copy = 1
// "hopefully" is a banned word in copy
export const banned = 2
// The first match might not be the best one, so the list is sorted
export const sorted = 3
// The cached size is probably not the right size after a resize
export const size = 4
// Explains how retries should work
export const retries = 5
// Callers should
// work around the lock by copying
export const lock = 6
// Requests shouldn't work without a token
export const token = 7
// The workaround keeps the old shape
export const shape = 8

/** Parses the header. Should work for v2 files too, hopefully. */
export function parse(): void {}
