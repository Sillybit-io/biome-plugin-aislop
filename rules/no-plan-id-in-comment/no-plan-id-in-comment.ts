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
const parenthesized = /\(([^()]*)\)/gu
const leadingId = new RegExp(String.raw`^${planId}\s*[:(]`, "u")

const message =
  "aislop/noPlanIdInComment: this comment cites a plan step id the reader cannot look up. State the fact itself."

function citesPlanId(comment: CommentPiece): boolean {
  const text = withoutQuotes(withoutJsDocExamples(commentText(comment)))
  if (leadingId.test(text)) return true
  for (const match of text.matchAll(parenthesized)) {
    if (idInText.test(match[1] ?? "")) return true
  }
  return false
}

export const noPlanIdInComment = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    forEachComment(root, (comment) => {
      if (citesPlanId(comment)) registerDiagnostic(comment, "information", message)
    })
  },
})
