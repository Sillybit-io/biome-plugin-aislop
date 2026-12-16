// Biome provides this runtime only inside a plugin, so `bun test` never imports this file.
import {
  type JsBlockStatement,
  type JsCatchClause,
  type JsReturnStatement,
  nodeKinds,
  type SemanticModel,
} from "@biomejs/runtime/plugin"
import { functionKinds } from "./syntax.ts"

/** Function kinds that own the returns and calls inside them; a setter counts too. */
export const functionScopeKinds = new Set([
  ...functionKinds,
  "JS_SETTER_CLASS_MEMBER",
  "JS_SETTER_OBJECT_MEMBER",
])
const returnStatements = nodeKinds("JS_RETURN_STATEMENT")
const identifierBindings = nodeKinds("JS_IDENTIFIER_BINDING")

/** Returns that belong to this block, not to a function nested inside it. */
export function ownReturns(block: JsBlockStatement): JsReturnStatement[] {
  return block.descendants(returnStatements).filter((statement) => {
    for (const ancestor of statement.ancestors()) {
      if (ancestor.kind === block.kind && ancestor.text === block.text) return true
      if (functionScopeKinds.has(ancestor.kind)) return false
    }
    return false
  })
}

/** The try block a catch clause guards, with or without a `finally`. */
export function tryBody(clause: JsCatchClause): JsBlockStatement | undefined {
  const statement = clause.parent
  if (statement?.kind === "JS_TRY_STATEMENT" || statement?.kind === "JS_TRY_FINALLY_STATEMENT") {
    return statement.body
  }
  return undefined
}

/** True when any name the catch clause binds is read. */
export function readsError(clause: JsCatchClause, model: SemanticModel): boolean {
  const pattern = clause.declaration?.binding
  if (pattern === undefined) return false
  const names =
    pattern.kind === "JS_IDENTIFIER_BINDING" ? [pattern] : pattern.descendants(identifierBindings)
  return names.some((name) => (model.asBinding(name)?.allReads().length ?? 0) > 0)
}
