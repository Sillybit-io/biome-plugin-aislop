// Reports decorative banner comments made of separator runs.
import { ast, defineRule, registerDiagnostic, type TriviaPiece } from "@biomejs/runtime/plugin"
import { forEachComment, isContinuationLine } from "../shared/comments.ts"

const onlySeparators = /^[=\-*#~/\s]*[=\-*#~/]{4,}[=\-*#~/\s]*$/
const wrappedText = /^[=\-*#~/]{4,}\s*[^=\-*#~/\s].*?\s*[=\-*#~/]{4,}$/
const loneStar = /^\*(?=\s|$)\s*/

const message =
  "aislop/noBannerComment: this comment is a decorative banner. Delete the separators, or keep a plain one-line comment."

function bodyLines(raw: string): string[] {
  if (raw.startsWith("//")) return [raw.slice(2).trim()]
  return raw
    .slice(2, -2)
    .split(/\r?\n/)
    .map((line) => line.trim().replace(loneStar, ""))
}

function isTextLine(line: string): boolean {
  return line !== "" && !onlySeparators.test(line) && !wrappedText.test(line)
}

function isBanner(raw: string): boolean {
  const lines = bodyLines(raw)
  // A separator inside a doc block that also holds text divides its sections.
  if (raw.startsWith("/**") && lines.some(isTextLine)) {
    return lines.some((line) => wrappedText.test(line))
  }
  return lines.some((line) => onlySeparators.test(line) || wrappedText.test(line))
}

/**
 * True when a `//` comment sits directly under a `//` line that holds text, as an
 * underline does. Comments are found by their text, so every copy must qualify.
 */
function underlinesText(comment: TriviaPiece): boolean {
  if (!isContinuationLine(comment)) return false
  let above: TriviaPiece | undefined
  for (const piece of comment.token.leadingTrivia()) {
    if (piece.kind === comment.kind && piece.text === comment.text) {
      if (above === undefined || !isTextLine(bodyLines(above.text)[0] ?? "")) return false
    }
    if (piece.isComment()) above = piece
  }
  return true
}

export const noBannerComment = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    forEachComment(root, (comment) => {
      if (isBanner(comment.text) && !underlinesText(comment)) {
        registerDiagnostic(comment, "information", message)
      }
    })
  },
})
