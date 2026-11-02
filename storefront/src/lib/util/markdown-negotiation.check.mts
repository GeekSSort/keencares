import assert from "node:assert/strict"
import { PRIVATE_PATHS } from "./private-paths.ts"
import { markdownEligible, wantsMarkdown } from "./markdown-negotiation.ts"

assert.equal(wantsMarkdown("text/markdown"), true)
assert.equal(wantsMarkdown("text/markdown, text/html;q=0.5"), true)
assert.equal(wantsMarkdown("text/html,application/xhtml+xml,*/*"), false, "a browser keeps HTML")
assert.equal(wantsMarkdown("text/html, text/markdown"), false, "HTML listed first stays HTML")
assert.equal(wantsMarkdown(undefined), false)
assert.equal(markdownEligible("/products/x", PRIVATE_PATHS), true)
assert.equal(markdownEligible("/cart", PRIVATE_PATHS), false)
assert.equal(markdownEligible("/account/orders", PRIVATE_PATHS), false)
assert.equal(markdownEligible("/md", PRIVATE_PATHS), false)
console.log("markdown-negotiation: all checks passed")
