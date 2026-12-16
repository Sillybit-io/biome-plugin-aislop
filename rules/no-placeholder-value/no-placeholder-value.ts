import {
  type AnyJsAstNode,
  ast,
  defineRule,
  type JsStringLiteralExpression,
  registerDiagnostic,
} from "@biomejs/runtime/plugin"
import { isTestFile } from "../shared/syntax.ts"

// Each pattern matches the whole literal, quotes included, as the GritQL version did.
const placeholder =
  /^["'](?:your[_-](?:[a-z0-9]+[_-])*?(?:api[_-]?key|key|token|secret|password|id|url|domain|email)(?:[_-]here)?|<your [^<>]+>|change[_-]?me|replace[_-]?me|xxx|https?:\/\/(?:your-domain\.com|your\.service\.com)(?:[/?#:][^"']*)?|\/path\/to\/[^"']*|path\/to\/your[^"']*)["']$/i
// The reserved example domain. Tests use it on purpose, so it passes in a test file.
const exampleDomain = /^["']https?:\/\/(?:api\.)?example\.com(?:[/?#:][^"']*)?["']$/i
const exampleKey = /^["']?(?:placeholder|example|hint|label|description)["']?$/i

const message =
  "aislop/noPlaceholderValue: this string is a placeholder, not a real value. Read the value from config or the environment, or write the real one."

// True inside the value of a `placeholder`, `example`, `hint`, `label` or `description` member.
function inExampleMember(literal: JsStringLiteralExpression): boolean {
  return literal.ancestors().some((node) => {
    if (node.kind !== "JS_PROPERTY_OBJECT_MEMBER" && node.kind !== "JS_PROPERTY_CLASS_MEMBER") {
      return false
    }
    return node.name?.kind === "JS_LITERAL_MEMBER_NAME" && exampleKey.test(node.name.text.trim())
  })
}

function isUrlCallee(node: AnyJsAstNode | undefined): boolean {
  return node?.kind === "JS_IDENTIFIER_EXPRESSION" && node.name?.valueToken === "URL"
}

// True for the base argument of `new URL(path, base)`, which a relative path resolves against.
function isUrlBase(literal: JsStringLiteralExpression): boolean {
  const text = literal.text.trim()
  return literal.ancestors().some((node) => {
    if (node.kind !== "JS_NEW_EXPRESSION" || !isUrlCallee(node.callee)) return false
    const args = node.arguments?.args ?? []
    return args.length === 2 && args[1]?.text.trim() === text
  })
}

export const noPlaceholderValue = defineRule({
  query: ast("JS_STRING_LITERAL_EXPRESSION"),
  run(literal, context) {
    const value = literal.valueToken ?? ""
    const example = exampleDomain.test(value)
    if (!example && !placeholder.test(value)) return
    if (example && isTestFile(context.filePath)) return
    if (inExampleMember(literal) || isUrlBase(literal)) return
    registerDiagnostic(literal, "warning", message)
  },
})
