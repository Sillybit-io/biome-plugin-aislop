// Test-only probe rule: reports what each shared comment guard sees.
import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin"
import {
  commentText,
  forEachComment,
  isContinuationLine,
  withoutJsDocExamples,
  withoutQuotes,
} from "../../../rules/shared/comments.ts"

export const probeGuards = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    forEachComment(root, (comment) => {
      const text = commentText(comment)
      if (isContinuationLine(comment)) {
        registerDiagnostic(comment, "warning", "aislop/probe-continuation: continues a comment. Ok.")
      }
      if (withoutQuotes(text).includes("PROBE")) {
        registerDiagnostic(comment, "warning", "aislop/probe-unquoted: PROBE outside quotes. Ok.")
      }
      if (comment.text.startsWith("/**") && withoutJsDocExamples(text).includes("PROBE")) {
        registerDiagnostic(comment, "warning", "aislop/probe-doc: PROBE outside examples. Ok.")
      }
    })
  },
})
