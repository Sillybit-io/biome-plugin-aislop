import {
  type AnyJsAstNode,
  ast,
  defineRule,
  type JsAstElement,
  type JsAstToken,
  registerDiagnostic,
  type TriviaPiece,
} from "@biomejs/runtime/plugin"
import { commentText, withoutQuotes } from "../shared/comments.ts"

type Block = { first: TriviaPiece; lines: string[]; blankAfter: boolean }

const summaryOpener =
  /^(?:(?:reports|checks|runs|provides|defines|contains|exports|re-exports|implements|handles|holds|lists|builds|creates|wraps|tests|verifies|validates|renders|parses|loads|reads|writes|computes|picks|generates|manages|describes|declares|collects|maps|converts|formats|registers|configures|exposes|stores|lints|covers|shows|fetches|sends|applies|resolves|extracts|sets up)\b|(?:[\w-]+ ){0,3}(?:helpers?|utilities|utils|checks?|tests?|types|constants|fixtures?|wiring|adapter|setup)(?::| for\b| that\b)|this file\b)/u
// A reason, a condition or a warning is what a file header is for, so any of these keeps it.
const reasonMarks =
  /\b(?:because|since|so that|unless|otherwise|to avoid|must|do not|don't|needs?|requires?|why|note|warning)\b|, so\b/u
const toolOrLegal =
  /^(?:biome-|eslint|@ts-|prettier|istanbul|c8\b|jshint|global\b|@jsx|copyright\b|\(c\)|©|spdx-license-identifier|licensed under|@license)|all rights reserved/iu
const sentenceEnd = /[.!?](?=\s|$)/u

const message =
  "aislop/noFileSummaryComment: this file header only says what the file does. Delete it, or say why the file exists or what a reader must know."

function isNode(element: JsAstElement): element is AnyJsAstNode {
  return typeof (element as Partial<AnyJsAstNode>).childrenWithTokens === "function"
}

function firstCodeToken(node: AnyJsAstNode): JsAstToken | undefined {
  for (const child of node.childrenWithTokens()) {
    const token = isNode(child) ? firstCodeToken(child) : child
    if (token !== undefined && !token.text.startsWith("#!")) return token
  }
  return undefined
}

function headerBlocks(token: JsAstToken): { blocks: Block[]; attached?: Block } {
  const blocks: Block[] = []
  let open: Block | undefined
  let newlines = 0
  for (const piece of token.leadingTrivia()) {
    if (piece.kind === "newline") newlines++
    if (piece.kind === "newline" || piece.kind === "whitespace") continue
    if (open !== undefined && newlines > 1) open.blankAfter = true
    const isLine = piece.text.startsWith("//") && !piece.text.startsWith("///")
    if (isLine && open !== undefined && newlines === 1) {
      open.lines.push(commentText(piece))
    } else if (isLine) {
      open = { first: piece, lines: [commentText(piece)], blankAfter: false }
      blocks.push(open)
    } else {
      open = undefined
    }
    newlines = 0
  }
  if (open !== undefined && newlines > 1) open.blankAfter = true
  return { blocks, attached: open?.blankAfter === false ? open : undefined }
}

function isSummary(lines: string[]): boolean {
  const text = withoutQuotes(lines.join(" ")).trim()
  if (text === "" || toolOrLegal.test(text)) return false
  const lower = text.toLowerCase()
  if (reasonMarks.test(lower)) return false
  const sentences = lower.split(sentenceEnd).filter((part) => part.trim() !== "")
  return sentences.length === 1 && summaryOpener.test(lower)
}

export const noFileSummaryComment = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    const token = firstCodeToken(root)
    if (token === undefined || token.text === "") return
    const { blocks, attached } = headerBlocks(token)
    for (const block of blocks) {
      const isHeader = block.blankAfter || (block === attached && token.text === "import")
      if (isHeader && isSummary(block.lines)) {
        registerDiagnostic(block.first, "information", message)
      }
    }
  },
})
