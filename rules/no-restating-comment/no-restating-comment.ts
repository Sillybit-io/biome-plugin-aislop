// Reports short `//` comments that only repeat, verb first, the names in the statement below.
import {
  type AnyJsAstNode,
  ast,
  defineRule,
  type JsAstElement,
  type JsAstToken,
  nodeKinds,
  registerDiagnostic,
  type TriviaPiece,
} from "@biomejs/runtime/plugin"
import {
  type CommentPiece,
  commentText,
  forEachComment,
  isContinuationLine,
} from "../shared/comments.ts"

const maximumWords = 6
const actionVerbs = new Set([
  "increment",
  "decrement",
  "set",
  "get",
  "return",
  "create",
  "call",
  "import",
  "initialize",
  "update",
  "check",
  "loop",
])
// A comment with one of these words gives a reason or a condition, which the code cannot show.
const reasonWords = new Set([
  "because",
  "since",
  "if",
  "when",
  "unless",
  "only",
  "must",
  "should",
  "avoid",
  "ensure",
])

// The parent lists whose items are whole statements, members or properties.
const itemLists = nodeKinds(
  "JS_MODULE_ITEM_LIST",
  "JS_STATEMENT_LIST",
  "JS_CLASS_MEMBER_LIST",
  "JS_OBJECT_MEMBER_LIST",
  "TS_TYPE_MEMBER_LIST",
  "JS_SWITCH_CASE_LIST",
)
// Nested bodies hold their own statements, so their names do not belong to the header.
const nestedBodies = nodeKinds(
  "JS_FUNCTION_BODY",
  "JS_BLOCK_STATEMENT",
  "JS_STATEMENT_LIST",
  "JS_CLASS_MEMBER_LIST",
  "JS_OBJECT_MEMBER_LIST",
  "JS_SWITCH_CASE_LIST",
)
const identifiers = new Set(["IDENT", "JSX_IDENT"])

const message =
  "aislop/noRestatingComment: this comment repeats what the next line already says. Delete it, or say why the code does this."

function isNode(element: JsAstElement): element is AnyJsAstNode {
  return typeof (element as Partial<AnyJsAstNode>).childrenWithTokens === "function"
}

/** Lowercases a word and drops one trailing `ing`, `ed` or `s`. */
function stem(word: string): string {
  const lower = word.toLowerCase()
  const stemmed = lower.replace(/(?:ing|ed|s)$/, "")
  return stemmed === "" ? lower : stemmed
}

/** Splits `userId`, `user_id` or `USER_ID` into their words. */
function identifierWords(name: string): string[] {
  const parts = name.match(/[A-Z]+(?![a-z])|[A-Z]?[a-z]+|\d+/g) ?? []
  return [name, ...parts]
}

function triviaText(trivia: readonly TriviaPiece[]): string {
  return trivia.map((piece) => piece.text).join("")
}

function firstToken(node: AnyJsAstNode): JsAstToken | undefined {
  for (const child of node.childrenWithTokens()) {
    if (!isNode(child)) return child
    const token = firstToken(child)
    if (token !== undefined) return token
  }
  return undefined
}

function sameToken(a: JsAstToken, b: JsAstToken): boolean {
  return (
    a.kind === b.kind &&
    a.text === b.text &&
    triviaText(a.leadingTrivia()) === triviaText(b.leadingTrivia())
  )
}

/** The statement, member or property that `token` opens, if it opens one. */
function itemOpenedBy(token: JsAstToken): AnyJsAstNode | undefined {
  for (let node = token.parent; node !== undefined; node = node.parent) {
    const parent = node.parent
    if (parent !== undefined && itemLists.has(parent)) {
      const first = firstToken(node)
      return first !== undefined && sameToken(first, token) ? node : undefined
    }
  }
  return undefined
}

/** The stemmed words of the identifiers in `node`, outside its nested bodies. */
function headerWords(node: AnyJsAstNode, words: Set<string>): Set<string> {
  for (const child of node.childrenWithTokens()) {
    if (isNode(child)) {
      if (!nestedBodies.has(child)) headerWords(child, words)
    } else if (identifiers.has(child.kind)) {
      for (const word of identifierWords(child.text)) words.add(stem(word))
    }
  }
  return words
}

/** True when the comment sits in the leading trivia of its token, on its own line. */
function isLeading(comment: CommentPiece): boolean {
  return comment.token
    .leadingTrivia()
    .some((piece) => piece.kind === comment.kind && piece.text === comment.text)
}

/** True when another `//` line follows this one directly, so the comment runs on. */
function runsOn(comment: CommentPiece): boolean {
  const trivia = comment.token.leadingTrivia()
  const index = trivia.findIndex((piece) => piece.text === comment.text)
  let at = index + 1
  while (trivia[at]?.kind === "whitespace") at++
  if (trivia[at]?.kind !== "newline") return false
  at++
  while (trivia[at]?.kind === "whitespace") at++
  return trivia[at]?.kind === "singleLineComment"
}

/** The comment's words after the verb, when it opens with an action verb and gives no reason. */
function restatedWords(comment: CommentPiece): string[] | undefined {
  const words = commentText(comment)
    .split(/\s+/)
    .filter((word) => word !== "")
  if (words.length < 2 || words.length > maximumWords) return undefined
  const plain = words.map((word) =>
    word.toLowerCase().replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, ""),
  )
  if (!actionVerbs.has(plain[0] ?? "") || plain.some((word) => reasonWords.has(word))) {
    return undefined
  }
  return plain
    .slice(1)
    .flatMap((word) => word.split(/[^\p{L}\p{N}]+/u))
    .filter((word) => word !== "")
}

export const noRestatingComment = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    forEachComment(root, (comment) => {
      if (!comment.text.startsWith("//") || comment.text.startsWith("///")) return
      if (!isLeading(comment) || isContinuationLine(comment) || runsOn(comment)) return
      const words = restatedWords(comment)
      if (words === undefined || words.length === 0) return
      const item = itemOpenedBy(comment.token)
      if (item === undefined) return
      const names = headerWords(item, new Set())
      if (words.every((word) => names.has(stem(word)))) {
        registerDiagnostic(comment, "information", message)
      }
    })
  },
})
