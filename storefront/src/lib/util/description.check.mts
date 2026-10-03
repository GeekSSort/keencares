// run: node --experimental-strip-types src/lib/util/description.check.mts
import assert from "node:assert"
import { parseDescription, splitDescription } from "./description.ts"

const b = parseDescription(`Title

Nicorette Gum | Keencares

Key Features

• 
Contains 4mg nicotine.

• Freshmint flavor.

Why

✔ one✔ two

Keywords

• nicotine gum

• stop smoking

Nicorette price in Bangladesh 3390 taka

Chew slowly until the taste becomes strong. Keywords Included: none here
Keywords Included: gum, mint`)
assert.deepEqual(b, [
  { type: "h", text: "Key Features" },
  { type: "ul", items: ["Contains 4mg nicotine.", "Freshmint flavor."] },
  { type: "h", text: "Why" },
  { type: "ul", items: ["one", "two"] },
  { type: "p", text: "Chew slowly until the taste becomes strong. Keywords Included: none here" },
])
assert.deepEqual(splitDescription(b)[1], [])
assert.deepEqual(parseDescription("Product facts\nBrand: Dove\nSkin Type: All skin types\nOrigin: USA").map((x) => x.type), ["h", "p", "p", "p"])
const long = parseDescription(["Intro", "x".repeat(600) + ".", "Next", "y".repeat(600) + "."].join("\n"))
const [lead, rest] = splitDescription(long)
assert.equal(lead.length, 2)
assert.equal(rest[0].type, "h")
console.log("description ok")
