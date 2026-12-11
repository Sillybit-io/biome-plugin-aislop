// Reports emoji in comments.
import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin"
import { forEachComment, withoutQuotes } from "../shared/comments.ts"

const emoji = /\p{Extended_Pictographic}/u
// Text symbols that Unicode also lists as pictographic: marks common in license
// headers, and the warning sign.
const textSymbols = /[©®™]|⚠\uFE0F?/gu

const message = "aislop/noEmojiInComment: this comment holds an emoji. Replace it with words."

export const noEmojiInComment = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    forEachComment(root, (comment) => {
      if (emoji.test(withoutQuotes(comment.text).replace(textSymbols, ""))) {
        registerDiagnostic(comment, "information", message)
      }
    })
  },
})
