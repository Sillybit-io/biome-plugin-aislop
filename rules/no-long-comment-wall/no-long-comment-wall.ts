// Reports a wall of five or more stacked `//` lines, once, at its first line.
import type { JsAstNode, TriviaPiece } from "@biomejs/runtime/plugin"
import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin"
import {
  type CommentPiece,
  forEachComment,
  isContinuationLine,
  readsAsCode,
} from "../shared/comments.ts"

const minimumLines = 5

const message =
  "aislop/noLongCommentWall: this run of comment lines is a wall of text. Cut it to the one or two lines a reader needs, or move the detail to the docs."

function commentCount(trivia: readonly TriviaPiece[]): number {
  return trivia.filter((piece) => piece.isComment()).length
}

/**
 * Counts the comments before the first code token, such as a license or file header.
 * They come first in source order, so the first this many comments visited are the header.
 */
function headerCommentCount(root: JsAstNode): number {
  const shebang = root.token("interpreterToken")
  const beforeCode = shebang
    ? commentCount(shebang.leadingTrivia()) + commentCount(shebang.trailingTrivia())
    : 0
  const firstCode = root.children().find((child) => child.childrenWithTokens().length > 0)
  const trivia = firstCode?.leadingTrivia() ?? root.token("eofToken")?.leadingTrivia() ?? []
  return beforeCode + commentCount(trivia)
}

/** A run where at least half the lines read as code is commented-out code, not prose. */
function isWall(run: readonly CommentPiece[]): boolean {
  if (run.length < minimumLines) return false
  return run.filter(readsAsCode).length * 2 < run.length
}

export const noLongCommentWall = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    const headerCount = headerCommentCount(root)
    let seen = 0
    let run: CommentPiece[] = []
    const checkRun = () => {
      const first = run[0]
      if (first !== undefined && isWall(run)) registerDiagnostic(first, "information", message)
    }
    forEachComment(root, (comment) => {
      seen++
      if (run.length > 0 && isContinuationLine(comment)) {
        run.push(comment)
        return
      }
      checkRun()
      const inHeader = seen <= headerCount
      run = comment.text.startsWith("//") && !inHeader ? [comment] : []
    })
    checkRun()
  },
})
