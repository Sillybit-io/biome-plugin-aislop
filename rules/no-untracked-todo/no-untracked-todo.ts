// Reports to-do markers that name no issue.
import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin"
import { forEachComment } from "../shared/comments.ts"

// A marker followed by a file extension names a file, as in TODO.md, and a triple-X
// marker followed by "-" is a placeholder, as in XXX-XXX-XXXX.
const marker = /\b(?:TODO|FIXME|HACK)\b(?!\.[A-Za-z]\w*)|\bXXX\b(?!-|\.[A-Za-z]\w*)/
const tracked = [/\b[A-Z][A-Z0-9]+-\d+\b/, /#\d+\b/, /\bhttps?:\/\/\S+/]

const message =
  "aislop/noUntrackedTodo: this marker names no issue. Add an issue key, a #number or a URL, or do the work now."

export const noUntrackedTodo = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    forEachComment(root, (comment) => {
      const text = comment.text
      if (marker.test(text) && !tracked.some((pattern) => pattern.test(text))) {
        registerDiagnostic(comment, "information", message)
      }
    })
  },
})
