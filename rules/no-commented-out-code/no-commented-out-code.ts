// Reports stacks of `//` lines that read as code someone commented out.
import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin"
import {
  type CommentPiece,
  commentText,
  forEachComment,
  isContinuationLine,
  readsAsCode,
} from "../shared/comments.ts"

const minimumLines = 4

const message =
  "aislop/noCommentedOutCode: these comment lines read as code someone commented out. Delete them; version control keeps the old code."

/** Reports each stretch of at least four code-like lines, unless the run opens with a `:` label. */
function checkRun(run: readonly CommentPiece[]): void {
  const first = run[0]
  if (first === undefined || commentText(first).endsWith(":")) return
  let stretch: CommentPiece[] = []
  for (const line of [...run, undefined]) {
    if (line !== undefined && readsAsCode(line)) {
      stretch.push(line)
      continue
    }
    const start = stretch[0]
    if (start !== undefined && stretch.length >= minimumLines) {
      registerDiagnostic(start, "information", message)
    }
    stretch = []
  }
}

export const noCommentedOutCode = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    let run: CommentPiece[] = []
    forEachComment(root, (comment) => {
      if (run.length > 0 && isContinuationLine(comment)) {
        run.push(comment)
        return
      }
      checkRun(run)
      run = comment.text.startsWith("//") ? [comment] : []
    })
    checkRun(run)
  },
})
