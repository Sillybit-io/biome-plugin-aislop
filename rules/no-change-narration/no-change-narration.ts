// Reports comments that narrate an edit instead of describing the code as it is.
import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin"
import { commentText, forEachComment, isContinuationLine } from "../shared/comments.ts"

const changeVerb =
  /^(added|updated|changed|removed|fixed|refactored|moved|renamed|replaced)(?=\s|:|$)/i
const changeOpener = /^(now uses\b|new:|previously\b)/i
// A change verb narrates an edit when one of these words follows it closely.
const followers = new Set([
  "to",
  "a",
  "an",
  "the",
  "new",
  "missing",
  "support",
  "logic",
  "handling",
  "check",
  "fallback",
])
const edgePunctuation = /^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu

const message =
  "aislop/noChangeNarration: this comment narrates a change. Describe what the code does now, or move the history to the commit message."

function narratesChange(text: string): boolean {
  if (changeOpener.test(text)) return true
  const verb = changeVerb.exec(text)
  if (verb === null) return false
  const words = text
    .slice(verb[0].length)
    .toLowerCase()
    .split(/\s+/)
    .map((word) => word.replace(edgePunctuation, ""))
    .filter((word) => word !== "")
  if (words.length === 0) return true
  return words.slice(0, 3).some((word) => followers.has(word))
}

export const noChangeNarration = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    forEachComment(root, (comment) => {
      if (comment.text.startsWith("/**") || isContinuationLine(comment)) return
      if (narratesChange(commentText(comment))) {
        registerDiagnostic(comment, "warning", message)
      }
    })
  },
})
