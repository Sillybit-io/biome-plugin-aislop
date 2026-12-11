export function parseDate(text: string): Date {
  // Safari before version 14 rejects dates written with a space
  // between the date and the time, so the space becomes a "T".
  // Chrome and Firefox accept both forms, which hides the bug.
  // Without the "T", the date is invalid on those Safari builds.
  // The test suite runs only on Chrome, so it cannot catch this.
  return new Date(text.replace(" ", "T"))
}
