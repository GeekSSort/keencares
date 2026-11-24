// run: node --experimental-strip-types src/lib/util/benefit.check.mts
import assert from "node:assert"
import { benefitLines, benefitParts, ingredientParts } from "./benefit.ts"

assert.deepStrictEqual(benefitParts("Supports the liver | Milk thistle is added for liver support."), { title: "Supports the liver", text: "Milk thistle is added for liver support." })
assert.deepStrictEqual(benefitParts("Vegetarian capsules"), { title: "Vegetarian capsules", text: "" })
// a bar with no spaces around it is part of the text, not a separator
assert.deepStrictEqual(benefitParts("A|B"), { title: "A|B", text: "" })
assert.deepStrictEqual(benefitLines(" one \n\n two \n"), ["one", "two"])
assert.deepStrictEqual(benefitLines(undefined), [])

assert.deepStrictEqual(ingredientParts("Milk thistle extract: a liver-support herb"), { name: "Milk thistle extract", note: "a liver-support herb" })
assert.deepStrictEqual(ingredientParts("Alpha lipoic acid - an antioxidant"), { name: "Alpha lipoic acid", note: "an antioxidant" })
assert.deepStrictEqual(ingredientParts("L-glutathione (reduced) 500 mg"), { name: "L-glutathione (reduced) 500 mg", note: "" })
console.log("benefit: ok")
