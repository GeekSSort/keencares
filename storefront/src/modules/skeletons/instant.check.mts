// A loading skeleton must be ready the moment a link is tapped: nothing in it may wait for the server (see skeleton-page/index.tsx).
// Run: node --experimental-strip-types src/modules/skeletons/instant.check.mts
import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"

const files = (dir: URL): URL[] =>
  readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? files(new URL(`${e.name}/`, dir)) : [new URL(e.name, dir)]))
const code = (f: URL) => readFileSync(f, "utf8").replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, "")

const loading = files(new URL("../../app/", import.meta.url)).filter((f) => f.pathname.endsWith("/loading.tsx"))
const skeletons = ["templates/skeleton-page/index.tsx", "templates/skeleton-product-grid/index.tsx", "components/skeleton-product-preview/index.tsx"].map((p) => new URL(p, import.meta.url))
// the three routes whose skeletons the shop draws with these parts (a loading.tsx of its own, such as the bag's, is not one of them)
const drawn = loading.filter((f) => code(f).includes("skeleton-page"))
assert.ok(drawn.length >= 3, `expected the product, category and store loading files, found ${drawn.length}`)
for (const f of [...drawn, ...skeletons]) {
  assert.doesNotMatch(code(f), /\basync\b|\bawait\b|i18n\/server|next\/headers/, `${f.pathname} waits for the server`)
}
console.log("loading skeletons: ok")
