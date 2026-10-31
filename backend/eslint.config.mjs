import js from "@eslint/js"
import tseslint from "typescript-eslint"

// Small on purpose: it catches real mistakes (unused code, unreachable code, duplicate keys) in about 15,000
// lines that had no linter. Add rules one at a time, with the existing code cleaned first.
export default tseslint.config(
  { ignores: ["node_modules/**", ".medusa/**", "dist/**", "**/migrations/**", "src/admin/theme/**", "integration-tests/**"] },
  js.configs.recommended,
  {
    files: ["src/**/*.{ts,tsx}", "medusa-config.ts"],
    extends: [tseslint.configs.base],
    rules: {
      "no-unused-vars": "off",
      "@typescript-eslint/no-unused-vars": ["error", { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrors: "none", ignoreRestSiblings: true }],
      "no-undef": "off", // TypeScript already checks this
      "no-empty": ["error", { allowEmptyCatch: true }],
      "no-useless-escape": "off",
      "no-control-regex": "off",
      "no-case-declarations": "off",
      "no-prototype-builtins": "off",
    },
  },
)
