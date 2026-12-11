// Reports comments that credit an AI tool with writing the code.
import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin"
import {
  commentText,
  forEachComment,
  withoutJsDocExamples,
  withoutQuotes,
} from "../shared/comments.ts"

const tool = String.raw`(?:chatgpt|gpt-?\d[\w.]*|claude|(?:github )?copilot|gemini|openai|anthropic)`
// A tool name followed by one of these words names a runtime service, as in
// "vectors created with OpenAI embeddings", not the author of the code.
const service = String.raw`(?!['’]s\b|[\w.-]* (?:api|sdk|clients?|models?|embeddings?|endpoints?|responses?)\b)`
const credits = [
  new RegExp(
    String.raw`\b(?:generated|created|written|authored) (?:by|with|using) ${tool}\b${service}`,
  ),
  /\bai[- ]generated\b/,
  new RegExp(String.raw`\bco-?authored-by:.*\b${tool}\b`),
]
const skip = /\b(?:examples?|fixtures?|test cases?)\b/

const message =
  "aislop/noAiAttribution: this comment credits an AI tool with the code. Delete the credit line."

function creditsAiTool(text: string): boolean {
  if (skip.test(text)) return false
  return text.split("\n").some((line) => credits.some((credit) => credit.test(line)))
}

export const noAiAttribution = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root) {
    forEachComment(root, (comment) => {
      const text = withoutQuotes(withoutJsDocExamples(commentText(comment)))
        .toLowerCase()
        .replace(/[ \t]+/g, " ")
      if (creditsAiTool(text)) {
        registerDiagnostic(comment, "warning", message)
      }
    })
  },
})
