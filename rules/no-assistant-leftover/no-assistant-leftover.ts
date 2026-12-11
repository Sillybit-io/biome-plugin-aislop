// Reports chat assistant phrases left behind in comments.
import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin"
import { commentText, forEachComment, withoutQuotes } from "../shared/comments.ts"

const phrases = [
  /\bas an ai (language )?(model|assistant)\b/,
  /\bi hope this helps\b/,
  /\bcertainly!/,
  /\bhere(['’]s| is) the (updated|revised|modified|complete|corrected) (code|versions?|files?|functions?|implementations?)\b/,
  /\blet me know if\b/,
  /\bi(['’]ve| have) (updated|modified|changed|added|fixed)\b/,
  /\bsure, here(['’]s| is)\b/,
  // Only at a sentence start, so "returns the rows as requested by the caller" passes.
  /(^|[.!?] )as requested\b/,
  /\bi(['’]ll| will) implement\b/,
  /\blet me help\b/,
  /\bi cannot fulfill\b/,
  /\bi apologi[sz]e, but\b/,
]

const message =
  "aislop/noAssistantLeftover: this comment holds a chat assistant phrase. Delete it or rewrite it to describe the code."

export const noAssistantLeftover = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    forEachComment(root, (comment) => {
      const text = withoutQuotes(commentText(comment)).toLowerCase().replace(/\s+/g, " ")
      if (phrases.some((phrase) => phrase.test(text))) {
        registerDiagnostic(comment, "error", message)
      }
    })
  },
})
