// Reports comments that hedge about whether the code works instead of saying what it does.
import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin"
import {
  type CommentPiece,
  commentText,
  forEachComment,
  withoutJsDocExamples,
  withoutQuotes,
} from "../shared/comments.ts"

// "might not be the best" and "probably not the right" hedge only about the code itself:
// at the end of a clause, or before a word for an approach. "The first match might not be
// the best one" states a fact about data.
const approach = String.raw`(?=\s*(?:$|[^\p{L}\s]|(?:way|approach|solution|idea|fix|option|choice|place|pattern|practice|method|implementation)\b))`
const phrases = [
  /\bshould work\b(?! around\b)/gu,
  /\bhopefully\b/gu,
  /\bnot sure if\b/gu,
  /\bi['’]?m not sure\b/gu,
  new RegExp(String.raw`\b(?:might not be the best|probably not the right)\b${approach}`, "gu"),
  /\breplace this with your actual\b/gu,
]
// "Explains how retries should work" describes a design, not a doubt.
const howBefore = /\bhow\b[^.!?;]*$/u

const message =
  "aislop/noHedgingComment: this comment hedges about whether the code works. Test it, then state what it does, or track the doubt in an issue."

function normalize(text: string): string {
  return withoutQuotes(withoutJsDocExamples(text)).toLowerCase().replace(/\s+/g, " ").trim()
}

// The `//` comment on the line directly below, so a phrase wrapped across two lines,
// such as "should work" then "around this", reads as one.
function nextLineText(comment: CommentPiece): string {
  if (!comment.text.startsWith("//")) return ""
  const trivia = comment.token.leadingTrivia()
  let at = trivia.findIndex((piece) => piece.kind === comment.kind && piece.text === comment.text)
  if (at < 0) return ""
  at++
  while (trivia[at]?.kind === "whitespace") at++
  if (trivia[at]?.kind !== "newline") return ""
  at++
  while (trivia[at]?.kind === "whitespace") at++
  const below = trivia[at]
  return below?.isComment() && below.text.startsWith("//") ? commentText(below) : ""
}

// Only a phrase that starts in this comment counts, so a phrase on the line below is
// reported once, on its own line.
function hedges(text: string, below: string): boolean {
  const joined = below === "" ? text : `${text} ${below}`
  return phrases.some((phrase) => {
    for (const match of joined.matchAll(phrase)) {
      if (match.index >= text.length) return false
      if (match[0] === "should work" && howBefore.test(joined.slice(0, match.index))) continue
      return true
    }
    return false
  })
}

export const noHedgingComment = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    forEachComment(root, (comment) => {
      if (comment.text.startsWith("/**")) return
      if (hedges(normalize(commentText(comment)), normalize(nextLineText(comment)))) {
        registerDiagnostic(comment, "information", message)
      }
    })
  },
})
