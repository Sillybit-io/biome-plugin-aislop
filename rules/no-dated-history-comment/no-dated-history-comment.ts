// Reports comments that log what happened on a date, which belongs in the commit history.
import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin"
import {
  commentText,
  forEachComment,
  withoutJsDocExamples,
  withoutQuotes,
} from "../shared/comments.ts"

// A full calendar date, so "API version 2026-10" or a build number is not one.
const isoDate = /(?<![\p{N}-])\d{4}-(?:0[1-9]|1[0-2])-(?:0[1-9]|[12]\d|3[01])(?![\p{N}-])/u
const eventWord =
  /(?<![\p{L}\p{N}-])(?:pre-release|production|ci|incident|outage|decision|decided|owner|broke|failed|regression)(?![\p{L}\p{N}-])/iu
const legalLine = /©|\(c\)|\bcopyright\b|\blicen[cs](?:e|ed|es|ing)\b|\bspdx-/iu
const tagWithDate = /^@(?:since|deprecated)\b/u
const url = /\b[a-z][a-z\d+.-]*:\/\/\S+|\bwww\.\S+/giu

const message =
  "aislop/noDatedHistoryComment: this comment logs dated history. Move the history to the commit message or changelog, and keep only what the code needs now."

// Drops copyright and license lines, and `@since` and `@deprecated` tag sections, which
// carry dates on purpose. A tag section runs to the next block tag.
function withoutDatedBoilerplate(text: string): string {
  const kept: string[] = []
  let inTag = false
  for (const line of text.split(/\r?\n/)) {
    const content = line.trimStart()
    if (content.startsWith("@")) inTag = tagWithDate.test(content)
    if (!inTag && !legalLine.test(line)) kept.push(line)
  }
  return kept.join("\n")
}

function logsDatedHistory(text: string): boolean {
  const plain = withoutQuotes(withoutDatedBoilerplate(withoutJsDocExamples(text)).replace(url, ""))
  return isoDate.test(plain) && eventWord.test(plain)
}

export const noDatedHistoryComment = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    forEachComment(root, (comment) => {
      if (logsDatedHistory(commentText(comment))) {
        registerDiagnostic(comment, "information", message)
      }
    })
  },
})
