// Reports comments that number the steps of a walkthrough instead of describing the code.
import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin"
import { commentText, forEachComment } from "../shared/comments.ts"

// A "." before a digit is a decimal, as in "Step 0.5 seconds per tick".
const stepOpener = /^step\s+\d+\s*(?::|-|\.(?!\d))/i

const message =
  "aislop/noStepComment: this comment numbers a step. Name what the code does, or split it into a named function."

export const noStepComment = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    forEachComment(root, (comment) => {
      if (comment.text.startsWith("/**")) return
      if (stepOpener.test(commentText(comment))) {
        registerDiagnostic(comment, "information", message)
      }
    })
  },
})
