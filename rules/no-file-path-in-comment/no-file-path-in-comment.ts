import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin"
import {
  type CommentPiece,
  commentText,
  forEachComment,
  withoutJsDocExamples,
  withoutQuotes,
} from "../shared/comments.ts"

const extension = String.raw`\.(?:tsx?|jsx?|mjs|cjs|json)`
const segment = String.raw`[\p{L}\p{N}_.-]+`

// A path with at least one `/`, such as "src/lib/format.ts" or "./util.js". It may not
// start right after `@`, so a scoped package such as "@scope/pkg" never matches.
const relativePath = new RegExp(
  String.raw`(?<![\p{L}\p{N}_@./-])${segment}(?:/${segment})+${extension}(?![\p{L}\p{N}_/-])`,
  "gu",
)
// A bare source file name, such as "format-date.ts", with no `/` before it. Bare `.js` and
// `.json` names are left out, so "Node.js" and "package.json" pass. A name after `.` or `*`
// is part of a pattern, such as "*.ts" or ".d.ts", and passes too.
const bareFileName =
  /(?<![\p{L}\p{N}_@./*\\-])[\p{L}\p{N}_][\p{L}\p{N}_.-]*\.(?:tsx?|jsx|mjs|cjs)(?![\p{L}\p{N}_/-])(?!\.[\p{L}\p{N}])/u
// A host name, such as "example.org", is the first part of a URL written without its scheme.
const hostName = /^[\p{L}\p{N}-]+(?:\.[\p{L}\p{N}-]+)*\.\p{L}{2,}$/u
const backticked = /`([^`\n]+)`/gu
const fileName = new RegExp(String.raw`^(?:\.{1,2}/)?${segment}(?:/${segment})*${extension}$`, "u")

const url = /\b[a-z][a-z\d+.-]*:\/\/\S+|\bwww\.\S+/giu
const linkTag = /\{@link(?:code|plain)?\s[^}]*\}/gu
const seeTag = /@see\b[^\n]*/gu
// Comments read by a tool rather than a person: lint and format switches, coverage
// hints, bundler hints and TypeScript triple-slash directives.
const toolDirective =
  /^(?:biome-ignore|eslint[\s-]|eslint$|@ts-|prettier-ignore|istanbul\s|c8\s|v8\s|jscpd:|global\s|jshint|jslint|webpack[A-Z]|@vite-ignore|@jsx|@refresh|[#@]__PURE__|<(?:reference|amd-module|amd-dependency)\b)/u

const message =
  "aislop/noFilePathInComment: this comment names a source file, which goes stale when files move. Name the function, module or concept instead, or link it with {@link}."

function namesFileInBackticks(text: string): boolean {
  for (const match of text.matchAll(backticked)) {
    if (fileName.test(match[1]?.trim() ?? "")) return true
  }
  return false
}

function namesRelativePath(text: string): boolean {
  for (const match of text.matchAll(relativePath)) {
    const first = match[0].split("/")[0] ?? ""
    if (!hostName.test(first)) return true
  }
  return false
}

function namesSourceFile(comment: CommentPiece): boolean {
  const text = commentText(comment)
  if (toolDirective.test(text)) return false
  const prose = withoutJsDocExamples(text).replace(url, "").replace(linkTag, "").replace(seeTag, "")
  const unquoted = withoutQuotes(prose)
  return namesFileInBackticks(prose) || namesRelativePath(unquoted) || bareFileName.test(unquoted)
}

export const noFilePathInComment = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    forEachComment(root, (comment) => {
      if (namesSourceFile(comment)) registerDiagnostic(comment, "information", message)
    })
  },
})
