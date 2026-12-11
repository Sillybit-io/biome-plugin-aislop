// Reports comments that stress a word by writing it in capitals, such as "NOT" or "NEVER".
import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin"
import {
  type CommentPiece,
  commentText,
  forEachComment,
  withoutJsDocExamples,
  withoutQuotes,
} from "../shared/comments.ts"

const words = [
  "NOT",
  "NEVER",
  "ALWAYS",
  "ONLY",
  "MUST",
  "ONE",
  "ALL",
  "EVERY",
  "NONE",
  "NOTABLY",
  "IMPORTANT",
  "EXACTLY",
].join("|")

// A listed word standing alone. A letter, digit, `_`, `$` or `.` next to it makes it part
// of a name, such as MAX_RETRIES or Status.NONE, so it does not match.
const shouted = new RegExp(
  String.raw`(?<![\p{L}\p{N}_$.])(?:${words})(?![\p{L}\p{N}_$]|\.[\p{L}\p{N}_$])`,
  "u",
)
const lowercase = /\p{Ll}/u

const message =
  "aislop/noShoutingComment: this comment stresses a word in capitals. Write it in lowercase and let the sentence carry the point."

// A line with no lowercase letter is all capitals, such as a license block or a banner,
// where capitals carry no stress.
function shoutsInLine(line: string): boolean {
  return lowercase.test(line) && shouted.test(line)
}

function shouts(comment: CommentPiece): boolean {
  const prose = withoutQuotes(withoutJsDocExamples(commentText(comment)))
  return prose.split("\n").some(shoutsInLine)
}

export const noShoutingComment = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    forEachComment(root, (comment) => {
      if (shouts(comment)) registerDiagnostic(comment, "information", message)
    })
  },
})
