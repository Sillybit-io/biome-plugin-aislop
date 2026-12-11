// Test-only probe rule: proves a JS rule can import the shared comment walker.
import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin"
import { commentText, forEachComment } from "../../../rules/shared/comments.ts"

export const probe = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    forEachComment(root, (comment) => {
      if (commentText(comment).includes("PROBE")) {
        registerDiagnostic(comment, "warning", "aislop/probe: comment contains PROBE. Remove it.")
      }
    })
  },
})
