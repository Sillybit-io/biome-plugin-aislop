// Reports comments that stand in for code that was never written.
import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin"
import { commentText, forEachComment, withoutJsDocExamples } from "../shared/comments.ts"

const ellipsis = /^(\.{2,}|…)\s*|\s*(\.{2,}|…)$/g
const onlyDots = /^(\.|…|\s)*(\.{2,}|…)(\.|…|\s)*$/

// These openers report only when they end the comment, or the comment ends in a placeholder tail.
const openers = [
  /^(the )?rest of (the )?(code|implementation|function|file|logic|method|class|component)\b/,
  /^(your|existing|other|previous|original) code (goes )?(here|remains|unchanged|stays the same)\b/,
]
const placeholderTail = /(\.{2,}|…|\bgoes here|\bunchanged)[.!]?$/
const placeholders = [
  /^(todo:? )?implement (this|me)( here| later)?[.!]?$/,
  /^(todo:? )?fill (this )?in( here| later| the rest)?[.!]?$/,
  /^same as above[.!]?$/,
]
const dottedTail = /\b(code|unchanged|implementation|logic)$/

const message =
  "aislop/noElidedCode: this comment stands in for missing code. Write the code, or remove the comment."

function opensPlaceholder(core: string, text: string): boolean {
  return openers.some((opener) => {
    const match = opener.exec(core)
    if (match === null) return false
    return /^[.!]?$/.test(core.slice(match[0].length).trim()) || placeholderTail.test(text)
  })
}

function isElided(text: string): boolean {
  if (onlyDots.test(text)) return true
  const core = text.replace(ellipsis, "")
  if (opensPlaceholder(core, text)) return true
  if (placeholders.some((placeholder) => placeholder.test(core))) return true
  return core !== text && dottedTail.test(core)
}

export const noElidedCode = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    forEachComment(root, (comment) => {
      const raw = commentText(comment)
      const body = comment.text.startsWith("/**") ? withoutJsDocExamples(raw) : raw
      const text = body.toLowerCase().replace(/\s+/g, " ").trim()
      if (isElided(text)) {
        registerDiagnostic(comment, "error", message)
      }
    })
  },
})
