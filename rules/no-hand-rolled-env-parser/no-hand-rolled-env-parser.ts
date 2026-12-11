// Reports a function that reads a .env file, splits it into lines and fills process.env or a map.
import {
  type AnyJsAstNode,
  type AnyJsExpression,
  ast,
  defineRule,
  type JsCallExpression,
  nodeKinds,
  registerDiagnostic,
} from "@biomejs/runtime/plugin"
import { enclosingScope, memberName } from "../shared/syntax.ts"

const calls = nodeKinds("JS_CALL_EXPRESSION")
const newCalls = nodeKinds("JS_NEW_EXPRESSION")
const assignments = nodeKinds("JS_ASSIGNMENT_EXPRESSION")
const pathStrings = nodeKinds("JS_STRING_LITERAL_EXPRESSION", "JS_TEMPLATE_CHUNK_ELEMENT")

// `.env` or `.env.<mode>` at the end of a path. Template files such as `.env.example`
// only list keys, so they do not match.
const envFile = /(?:^|[\\/])\.env(?:\.(?!example$|sample$|template$|dist$)[\w-]+)?$/
const lineBreak = /\\[nr]/

const message =
  "aislop/noHandRolledEnvParser: this code parses a .env file by hand, but the runtime already loads it: Bun always, Node with --env-file. Delete the parser and read process.env."

function identifierName(node: AnyJsAstNode | undefined): string | undefined {
  return node?.kind === "JS_IDENTIFIER_EXPRESSION" ? node.name?.valueToken : undefined
}

function calleeName(callee: AnyJsExpression | undefined): string | undefined {
  return identifierName(callee) ?? memberName(callee)
}

function isMember(node: AnyJsAstNode | undefined, object: string, member: string): boolean {
  if (node?.kind !== "JS_STATIC_MEMBER_EXPRESSION") return false
  return memberName(node) === member && identifierName(node.object) === object
}

function firstArgument(call: {
  arguments?: JsCallExpression["arguments"]
}): AnyJsAstNode | undefined {
  return call.arguments?.args[0]
}

function stringValue(node: AnyJsAstNode): string {
  if (node.kind === "JS_STRING_LITERAL_EXPRESSION") return (node.valueToken ?? "").slice(1, -1)
  if (node.kind === "JS_TEMPLATE_CHUNK_ELEMENT") return node.templateChunkToken ?? ""
  return ""
}

// True when the path argument, or a string inside it such as a path.join part, names a .env file.
function namesEnvFile(path: AnyJsAstNode | undefined): boolean {
  if (path === undefined) return false
  return [path, ...path.descendants(pathStrings)].some((node) => envFile.test(stringValue(node)))
}

// True when `Bun.file(...)` is read with `.text()`.
function readsBunFileText(call: JsCallExpression): boolean {
  const member = call.parent
  return memberName(member) === "text" && member?.parent?.kind === "JS_CALL_EXPRESSION"
}

function readsEnvFile(call: JsCallExpression): boolean {
  const readsFile =
    calleeName(call.callee) === "readFileSync" ||
    (isMember(call.callee, "Bun", "file") && readsBunFileText(call))
  return readsFile && namesEnvFile(firstArgument(call))
}

function splitsLines(scope: AnyJsAstNode): boolean {
  return scope.descendants(calls).some((call) => {
    const separator = firstArgument(call)
    return (
      memberName(call.callee) === "split" &&
      separator !== undefined &&
      lineBreak.test(separator.text)
    )
  })
}

function isProcessEnv(node: AnyJsAstNode | undefined): boolean {
  return isMember(node, "process", "env")
}

// `process.env.KEY = value`, or `target[key] = value` on any object, process.env included.
function writesKeyValue(scope: AnyJsAstNode): boolean {
  return scope.descendants(assignments).some(({ left }) => {
    if (left?.kind === "JS_COMPUTED_MEMBER_ASSIGNMENT") return true
    return left?.kind === "JS_STATIC_MEMBER_ASSIGNMENT" && isProcessEnv(left.object)
  })
}

// `Object.assign(process.env, ...)`, `Object.fromEntries(...)`, `map.set(key, value)` or `new Map(...)`.
function buildsMap(scope: AnyJsAstNode): boolean {
  const byCall = scope.descendants(calls).some((call) => {
    const { callee } = call
    if (isMember(callee, "Object", "assign")) return isProcessEnv(firstArgument(call))
    if (isMember(callee, "Object", "fromEntries")) return true
    return memberName(callee) === "set" && call.arguments?.args.length === 2
  })
  return byCall || scope.descendants(newCalls).some((call) => identifierName(call.callee) === "Map")
}

export const noHandRolledEnvParser = defineRule({
  query: ast("JS_CALL_EXPRESSION"),
  run(call) {
    if (!readsEnvFile(call)) return
    const scope = enclosingScope(call)
    if (scope === undefined || !splitsLines(scope)) return
    if (writesKeyValue(scope) || buildsMap(scope)) registerDiagnostic(call, "information", message)
  },
})
