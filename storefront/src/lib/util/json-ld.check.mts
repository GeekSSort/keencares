import { jsonLd } from "./json-ld.ts"
import assert from "node:assert/strict"

const out = jsonLd({ name: "</script><img src=x onerror=alert(1)>", note: "a\u2028b" })
assert.ok(!out.includes("<"), "no raw < survives")
assert.ok(!out.includes("\u2028"), "no raw line separator survives")
assert.deepEqual(JSON.parse(out), { name: "</script><img src=x onerror=alert(1)>", note: "a\u2028b" }, "it reads back as the same data")
console.log("json-ld ok")
