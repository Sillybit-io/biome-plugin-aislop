// Copyright 2026 Example Ltd.
// Licensed under the Apache License, Version 2.0.
// You may not use this file except in compliance with the License.
// You may obtain a copy of the License at the address below.
// https://www.apache.org/licenses/LICENSE-2.0

export function run(): void {
  // Four lines stay under the limit.
  // The second line adds detail.
  // The third line adds more.
  // The fourth line ends it.
  work()
}

/**
 * Six lines in a doc block are not counted.
 * The second line adds detail.
 * The third line adds more.
 * The fourth line ends it.
 */
export function work(): void {}

// const user = load()
// const parsed = parse(user)
// if (parsed) {
//   save(parsed)
// }
// return parsed
export const done = true

// Three lines before a blank line.
// The second line.
// The third line.

// Three more lines after it.
// The second line.
// The third line.
export const split = true
