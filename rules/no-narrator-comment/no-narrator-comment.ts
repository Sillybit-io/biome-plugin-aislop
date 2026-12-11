// Reports comments that open by narrating what "this function" or "this class" does.
import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin"
import {
  commentText,
  forEachComment,
  isContinuationLine,
  withoutQuotes,
} from "../shared/comments.ts"

// "does not" states a limit the reader needs, as in "This function does not retry".
const narratorOpener =
  /^this (?:function|method|class|module|component|hook|helper|utility) (?:is used (?:to|for)|handles|creates|returns|processes|manages|implements|provides|performs|does(?! not\b))\b/u

const message =
  "aislop/noNarratorComment: this comment narrates what the code is. Delete it, or say why the code is written this way."

export const noNarratorComment = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    forEachComment(root, (comment) => {
      if (comment.text.startsWith("/**") || isContinuationLine(comment)) return
      const text = withoutQuotes(commentText(comment)).toLowerCase().replace(/\s+/g, " ")
      if (narratorOpener.test(text)) {
        registerDiagnostic(comment, "information", message)
      }
    })
  },
})
