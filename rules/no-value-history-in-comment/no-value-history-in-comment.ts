// Reports comments that record an earlier value or version, which belongs in the commit history.
import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin"
import {
  commentText,
  forEachComment,
  withoutJsDocExamples,
  withoutQuotes,
} from "../shared/comments.ts"

// A number, an opening quote mark or a version. `withoutQuotes` keeps the marks, so a
// quoted value still shows as its opening mark. A number joined to a word by a hyphen,
// such as "0-based", describes a kind, not a value.
const value = String.raw`(?:-?\d(?![\d.,_]*-\p{L})|["'${"`"}“‘]|v\d)`
const word = (text: string) => String.raw`(?<![\p{L}\p{N}_-])${text}(?![\p{L}\p{N}_-])`
const version = String.raw`(?:v\d+(?:\.\d+)*|\d+\.\d+(?:\.\d+)*)`

// "(was …)" holding a value or a code name, such as "(was 10)" or "(was fetchUser)".
// A plain word, as in "(was validated above)", is not an old value.
const wasInParentheses = new RegExp(
  String.raw`\(\s*was\s+(?:${value}|([\p{L}_$][\p{L}\p{N}_$.]*))[^)\n]*\)`,
  "giu",
)
const codeName = /[_$.\d]|\p{Ll}\p{Lu}/u

const historyPhrases = [
  new RegExp(String.raw`${word("was")}\s+${value}`, "giu"),
  new RegExp(
    String.raw`(?<!${word("(?:is|are|be|been|being|was|were)")}\s+)${word("used to be")}`,
    "giu",
  ),
  new RegExp(String.raw`${word("changed from")}\s+\S[^\n]*?\s+to\s+\S`, "giu"),
  new RegExp(String.raw`${word("previously")}:?\s+${value}`, "giu"),
  new RegExp(String.raw`${word(version)}\s+(?:did|checked|returned|sent)(?![\p{L}\p{N}_-])`, "giu"),
]

// A clause that starts with one of these words describes a state at run time, as in
// "skip when the previous status was 404", not the history of the code.
const conditionalClause = new RegExp(
  word("(?:when|whenever|if|once|unless|until|while|whether)"),
  "iu",
)
const clauseBreak = /[.;:,!?()\n]/gu

function clauseBefore(text: string, index: number): string {
  const before = text.slice(0, index)
  let start = 0
  for (const match of before.matchAll(clauseBreak)) start = match.index + 1
  return before.slice(start)
}

function namesOldValueInParentheses(text: string): boolean {
  for (const match of text.matchAll(wasInParentheses)) {
    const name = match[1]
    if (name === undefined || codeName.test(name)) return true
  }
  return false
}

function recordsHistory(text: string): boolean {
  if (namesOldValueInParentheses(text)) return true
  return historyPhrases.some((phrase) =>
    [...text.matchAll(phrase)].some(
      (match) => !conditionalClause.test(clauseBefore(text, match.index)),
    ),
  )
}

const message =
  "aislop/noValueHistoryInComment: this comment records an earlier value or version. Move the history to the commit message or changelog, and keep only what the code does now."

export const noValueHistoryInComment = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    forEachComment(root, (comment) => {
      const text = withoutQuotes(withoutJsDocExamples(commentText(comment)))
      if (recordsHistory(text)) registerDiagnostic(comment, "information", message)
    })
  },
})
