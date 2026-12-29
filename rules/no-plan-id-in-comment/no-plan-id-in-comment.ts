import {
  ast,
  defineRule,
  type JsAstToken,
  registerDiagnostic,
  type TriviaPiece,
} from "@biomejs/runtime/plugin"
import {
  type CommentPiece,
  commentText,
  forEachComment,
  withoutJsDocExamples,
  withoutQuotes,
} from "../shared/comments.ts"

// A plan step id is one of ten fixed prefixes and one to three digits, such as "T27" or "MH2".
// It may not touch a letter, digit, `_` or `-`, so "S3Client", "S3-compatible" and an issue
// key such as "ABC-12" never match.
const planId = String.raw`(?<![\p{L}\p{N}_-])(?:MH|MN|FL|[TFGBSPX])\d{1,3}(?![\p{L}\p{N}_-])(?!\.\p{N})`
const idInText = new RegExp(planId, "u")
const leadingId = new RegExp(String.raw`^${planId}\s*[:(]`, "u")

const message =
  "aislop/noPlanIdInComment: this comment cites a plan step id the reader cannot look up. State the fact itself."

type Range = { open: number; close: number }

/** Finds each balanced pair of parentheses, in the order the pairs close. */
function balancedRanges(text: string): Range[] {
  const ranges: Range[] = []
  const opens: number[] = []
  for (let index = 0; index < text.length; index++) {
    if (text[index] === "(") opens.push(index)
    if (text[index] !== ")") continue
    const open = opens.pop()
    if (open !== undefined) ranges.push({ open, close: index })
  }
  return ranges
}

/**
 * Keeps the text inside balanced parentheses, at any depth, and blanks the rest.
 * The parentheses become spaces, so `(T27 (cleanup))` keeps both `T27` and `cleanup`.
 */
function insideParentheses(text: string): string {
  const kept: string[] = new Array(text.length).fill(" ")
  for (const { open, close } of balancedRanges(text)) {
    for (let inner = open + 1; inner < close; inner++) {
      const innerChar = text[inner]
      if (innerChar !== "(" && innerChar !== ")") kept[inner] = innerChar ?? " "
    }
  }
  return kept.join("")
}

function citesPlanId(comment: CommentPiece): boolean {
  const text = withoutQuotes(withoutJsDocExamples(commentText(comment)))
  return leadingId.test(text) || idInText.test(insideParentheses(text))
}

/** One `//` comment of a run, with its index in the token's leading trivia. */
type RunLine = { ordinal: number; text: string }

/** Groups `//` comments on adjacent lines. A blank line, an empty `//` or a block comment ends a run. */
function lineCommentRuns(trivia: readonly TriviaPiece[]): RunLine[][] {
  let run: RunLine[] = []
  const runs = [run]
  const endRun = () => {
    run = []
    runs.push(run)
  }
  let atLineStart = true
  for (const [ordinal, piece] of trivia.entries()) {
    if (piece.kind === "whitespace") continue
    if (piece.kind === "newline") {
      if (atLineStart) endRun()
      atLineStart = true
      continue
    }
    const text = commentText(piece)
    if (atLineStart && piece.text.startsWith("//") && text !== "") run.push({ ordinal, text })
    else endRun()
    atLineStart = false
  }
  return runs
}

/** Drops example lines. Each line carries its ordinal through, so the kept ones still name their comment. */
function withoutExampleLines(run: readonly RunLine[]): RunLine[] {
  const tagged = run.map(({ ordinal, text }) => `${text}\0${ordinal}`).join("\n")
  return withoutJsDocExamples(tagged)
    .split("\n")
    .map((line) => {
      const [text = "", ordinal] = line.split("\0")
      return { ordinal: Number(ordinal), text }
    })
}

// The same quotes as `withoutQuotes`, but one may close on a later line.
const quotedAcrossLines = /"[^"]*"|“[^”]*”|`[^`]*`|(?<![\p{L}\p{N}])['‘].*?['’](?![\p{L}\p{N}])/gsu

/** Blanks quoted text in place, so every index still points at the same line. */
function blankQuotes(text: string): string {
  return text.replace(quotedAcrossLines, (span) => span.replace(/[^\n]/g, " "))
}

/** Returns the ordinal of the first step id in each outermost pair of parentheses that spans lines. */
function splitReferences(run: readonly RunLine[]): number[] {
  if (run.length < 2 || !run.some(({ text }) => idInText.test(text))) return []
  const lines = withoutExampleLines(run)
  const texts = lines.map((line) => line.text)
  // A stray mark on one line must not expose a quote that is complete on the next.
  const quotesPerLine = texts.map(blankQuotes).join("\n")
  const text = blankQuotes(texts.join("\n"))
    .split("")
    .map((char, index) => (quotesPerLine[index] === " " ? " " : char))
    .join("")

  const ordinals: number[] = []
  let outerOpen = text.length
  for (const { open, close } of balancedRanges(text).reverse()) {
    const inside = text.slice(open + 1, close)
    if (open > outerOpen || !inside.includes("\n")) continue
    outerOpen = open
    const id = idInText.exec(inside)
    if (id === null) continue
    const lineIndex = text.slice(0, open + 1 + id.index).split("\n").length - 1
    const line = lines[lineIndex]
    if (line !== undefined) ordinals.push(line.ordinal)
  }
  return ordinals
}

function reportToken(token: JsAstToken): void {
  const leading = token.leadingTrivia()
  const split = new Set(lineCommentRuns(leading).flatMap(splitReferences))
  for (const [ordinal, piece] of [...leading, ...token.trailingTrivia()].entries()) {
    if (!piece.isComment()) continue
    if (split.has(ordinal) || citesPlanId(piece)) registerDiagnostic(piece, "information", message)
  }
}

export const noPlanIdInComment = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    // A token's comments are visited in a row, so counting them finds the next token.
    let sameToken = 0
    forEachComment(root, ({ token }) => {
      if (sameToken === 0) {
        sameToken = token.leadingComments().length + token.trailingComments().length
        reportToken(token)
      }
      sameToken--
    })
  },
})
