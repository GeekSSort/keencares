// run: node --experimental-strip-types src/lib/util/search-rank.check.mts
import assert from "node:assert"
import { rankBySearch } from "./search-rank.ts"

// the order Medusa returned for "vitamin c": a description-only match first
const got = rankBySearch(
  [
    { title: "kirkland signature calcium 500 mg with d3 & zinc" },
    { title: "Neocell Super Collagen + Vitamin C & Biotin 180 Tablets" },
    { title: "Vitamin C 1000mg 100 Tablets" },
    { title: "NOW Foods Vitamin D-3 & K-2 120 Capsules" },
  ],
  "vitamin c"
).map((p) => p.title)
assert.deepStrictEqual(got, [
  "Vitamin C 1000mg 100 Tablets",
  "Neocell Super Collagen + Vitamin C & Biotin 180 Tablets",
  "NOW Foods Vitamin D-3 & K-2 120 Capsules", // half the words
  "kirkland signature calcium 500 mg with d3 & zinc",
])
// punctuation and case do not matter; ties keep Medusa's order
assert.deepStrictEqual(rankBySearch([{ title: "B" }, { title: "Nature's Bounty" }, { title: "A" }], "natures bounty").map((p) => p.title), ["Nature's Bounty", "B", "A"])
// typed letter by letter: a word that starts with the letters beats the letters inside a word
assert.deepStrictEqual(rankBySearch([{ title: "E2E books mxis4tiv" }, { title: "NOW Foods Vitamin D-3" }, { title: "Navitas Organics" }], "v").map((p) => p.title), [
  "NOW Foods Vitamin D-3",
  "E2E books mxis4tiv",
  "Navitas Organics",
])
assert.deepStrictEqual(rankBySearch([{ title: "Navitas" }, { title: "Vitamin C" }, { title: "Pure vit E" }], "vit").map((p) => p.title), ["Vitamin C", "Pure vit E", "Navitas"])
console.log("search-rank ok")
