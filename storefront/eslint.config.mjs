import nextVitals from "eslint-config-next/core-web-vitals"
import nextTs from "eslint-config-next/typescript"

const config = [
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      // The Medusa starter types some API payloads loosely; flag, don't fail.
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/no-unused-vars": ["warn", { argsIgnorePattern: "^_" }],
      // New React 19 rule; the starter's account forms reset state in effects.
      // Works fine today, flagged for a later refactor.
      "react-hooks/set-state-in-effect": "warn",
    },
  },
  {
    // CommonJS config files
    files: ["*.js", "*.cjs"],
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  { ignores: [".next/**", "node_modules/**", "next-env.d.ts", ".yarn/**"] },
]

export default config
