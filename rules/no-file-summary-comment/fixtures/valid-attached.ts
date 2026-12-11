// Parses the header line of a report.
export function parseHeader(line: string): string[] {
  return line.split(",")
}
