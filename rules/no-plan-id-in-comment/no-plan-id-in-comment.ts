import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin"
import {
  type CommentPiece,
  commentText,
  forEachComment,
  withoutJsDocExamples,
  withoutQuotes,
} from "../shared/comments.ts"

// A plan step id is one of ten fixed prefixes and one to three digits, such as "T27" or "MH2".
// It may not touch a letter, digit, `_` or `-`, so "S3Client", "S3-compatible" and an issue
// key such as "ABC-12" never match.
const planId = String.raw`(?<![\p{L}\p{N}_-])(?:MH|MN|FL|[TFGBSPX])\d{1,3}(?![\p{L}\p{N}_-])(?!\.\p{N})`
const idInText = new RegExp(planId, "u")
const leadingId = new RegExp(String.raw`^${planId}\s*[:(]`, "u")

const message =
  "aislop/noPlanIdInComment: this comment cites a plan step id the reader cannot look up. State the fact itself."

/**
 * Keeps the text inside balanced parentheses, at any depth, and blanks the rest.
 * The parentheses become spaces, so `(T27 (cleanup))` keeps both `T27` and `cleanup`.
 */
function insideParentheses(text: string): string {
  const kept: string[] = new Array(text.length).fill(" ")
  const opens: number[] = []
  for (let index = 0; index < text.length; index++) {
    const char = text[index]
    if (char === "(") opens.push(index)
    if (char !== ")") continue
    const open = opens.pop()
    if (open === undefined) continue
    for (let inner = open + 1; inner < index; inner++) {
      const innerChar = text[inner]
      if (innerChar !== "(" && innerChar !== ")") kept[inner] = innerChar ?? " "
    }
  }
  return kept.join("")
}

function citesPlanId(comment: CommentPiece): boolean {
  const text = withoutQuotes(withoutJsDocExamples(commentText(comment)))
  return leadingId.test(text) || idInText.test(insideParentheses(text))
}

export const noPlanIdInComment = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    forEachComment(root, (comment) => {
      if (citesPlanId(comment)) registerDiagnostic(comment, "information", message)
    })
  },
})
