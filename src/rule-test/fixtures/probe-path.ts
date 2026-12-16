// Test-only probe rule: reports once per file that isTestFile treats as a test file.
import { ast, defineRule, registerDiagnostic } from "@biomejs/runtime/plugin"
import { isTestFile } from "../../../rules/shared/syntax.ts"

export const probePath = defineRule({
  query: ast("JS_MODULE", "JS_SCRIPT"),
  run(root, context) {
    if (isTestFile(context.filePath)) {
      registerDiagnostic(root, "warning", "aislop/probe-path: lints as a test file. Ok.")
    }
  },
})
