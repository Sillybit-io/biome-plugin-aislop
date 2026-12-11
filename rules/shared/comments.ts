// Biome keeps comments as token trivia, so each comment belongs to exactly one token.
import type { JsAstElement, JsAstNode, JsAstToken, TriviaPiece } from "@biomejs/runtime/plugin"

export type CommentPiece = TriviaPiece & {
  readonly kind: "singleLineComment" | "multiLineComment"
}

function isNode(element: JsAstElement): element is JsAstElement & JsAstNode {
  return typeof (element as Partial<JsAstNode>).childrenWithTokens === "function"
}

function visitTokenComments(token: JsAstToken, visit: (comment: CommentPiece) => void): void {
  for (const piece of token.leadingComments()) {
    if (piece.isComment()) visit(piece)
  }
  for (const piece of token.trailingComments()) {
    if (piece.isComment()) visit(piece)
  }
}

/** Visits every comment under `root` once, in source order, end-of-file token included. */
export function forEachComment(root: JsAstNode, visit: (comment: CommentPiece) => void): void {
  const stack: JsAstElement[] = [...root.childrenWithTokens()].reverse()
  for (let element = stack.pop(); element !== undefined; element = stack.pop()) {
    if (isNode(element)) {
      const children = element.childrenWithTokens()
      for (let index = children.length - 1; index >= 0; index--) {
        const child = children[index]
        if (child !== undefined) stack.push(child)
      }
    } else {
      visitTokenComments(element, visit)
    }
  }
}

/** Returns a comment's text without its comment marks, each line trimmed. */
export function commentText(comment: Pick<TriviaPiece, "text">): string {
  const raw = comment.text
  if (raw.startsWith("//")) return raw.replace(/^\/\/+/, "").trim()
  const body = raw.replace(/^\/\*+/, "").replace(/\*+\/$/, "")
  return body
    .split(/\r?\n/)
    .map((line) => line.replace(/^\s*\*+/, "").trim())
    .join("\n")
    .trim()
}

const codeEnding = /[;{})]$/
const codeOpening = /^(?:(?:const|let|import|export|return|await)\b|(?:if|for) \()/

/** True when a comment's text reads as a line of code, such as a statement or a brace. */
export function readsAsCode(comment: Pick<TriviaPiece, "text">): boolean {
  const text = commentText(comment)
  return codeEnding.test(text) || codeOpening.test(text)
}

function isLineComment(piece: TriviaPiece): boolean {
  return piece.isComment() && piece.text.startsWith("//")
}

function followsLineCommentDirectly(trivia: readonly TriviaPiece[], index: number): boolean {
  let at = index - 1
  while (trivia[at]?.kind === "whitespace") at--
  if (trivia[at]?.kind !== "newline") return false
  at--
  while (trivia[at]?.kind === "whitespace") at--
  const above = trivia[at]
  return above !== undefined && isLineComment(above)
}

/**
 * True when a `//` comment continues a `//` comment on the line directly above.
 * Trivia pieces carry no position, so a comment is found by its text. When the same
 * text appears more than once before one token, it is true only if every copy is a
 * continuation.
 */
export function isContinuationLine(comment: TriviaPiece): boolean {
  if (!isLineComment(comment)) return false
  const trivia = comment.token.leadingTrivia()
  let found = false
  for (let index = 0; index < trivia.length; index++) {
    const piece = trivia[index]
    if (piece === undefined || piece.kind !== comment.kind || piece.text !== comment.text) continue
    if (!followsLineCommentDirectly(trivia, index)) return false
    found = true
  }
  return found
}

// A single quote opens only after a non-word character and closes only before one,
// so apostrophes such as "don't" are not quotes.
const quoted = /"[^"\n]*"|“[^”\n]*”|`[^`\n]*`|(?<![\p{L}\p{N}])['‘][^\n]*?['’](?![\p{L}\p{N}])/gu

/** Drops the text inside straight, typographic and backtick quotes, keeping the marks. */
export function withoutQuotes(text: string): string {
  return text.replace(quoted, (span) => `${span.slice(0, 1)}${span.slice(-1)}`)
}

/**
 * Drops `@example` sections and fenced code blocks from doc comment text as
 * `commentText` returns it. An example section runs to the next block tag.
 */
export function withoutJsDocExamples(text: string): string {
  const kept: string[] = []
  let inExample = false
  let fence: string | undefined
  for (const line of text.split(/\r?\n/)) {
    const content = line.trimStart()
    if (fence !== undefined) {
      if (content.startsWith(fence)) fence = undefined
      continue
    }
    const open = /^(`{3,}|~{3,})/.exec(content)?.[1]
    if (open !== undefined) {
      fence = open
      continue
    }
    if (content.startsWith("@")) inExample = /^@example\b/.test(content)
    if (!inExample) kept.push(line)
  }
  return kept.join("\n")
}
