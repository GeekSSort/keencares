// run: node --experimental-strip-types src/lib/util/collection-ld.check.mts   (from storefront/)
import assert from "node:assert/strict"
import { collectionLd } from "./collection-ld.ts"

const url = (p: string) => "https://keencares.com" + p
const items = Array.from({ length: 30 }, (_, i) => ({ handle: `p-${i}`, title: `Product ${i}` }))
const ld = collectionLd({ name: "Nivea", description: "Nivea products", pageUrl: url("/collections/nivea"), url, items, total: 30, crumbs: [{ name: "Home", url: url("/") }, { name: "Nivea", url: url("/collections/nivea") }] })

const [page, crumbs] = ld["@graph"] as any[]
assert.equal(ld["@context"], "https://schema.org")
assert.equal(page["@type"], "CollectionPage")
assert.equal(page.description, "Nivea products")
assert.equal(page.mainEntity.numberOfItems, 30) // the page's whole count...
assert.equal(page.mainEntity.itemListElement.length, 24) // ...with the first 24 named
assert.deepEqual(page.mainEntity.itemListElement[0], { "@type": "ListItem", position: 1, url: "https://keencares.com/products/p-0", name: "Product 0" })
assert.equal(crumbs["@type"], "BreadcrumbList")
assert.deepEqual(crumbs.itemListElement.map((c: any) => c.position), [1, 2])

// no description key at all when there is none (an empty string would be a markup warning)
const bare = collectionLd({ name: "X", pageUrl: url("/x"), url, items: [], crumbs: [] })
assert.ok(!("description" in (bare["@graph"][0] as object)))
assert.equal((bare["@graph"][0] as any).mainEntity.numberOfItems, 0)
assert.equal(bare["@graph"].length, 1) // no crumbs given: no empty BreadcrumbList

console.log("collection-ld: all checks passed")
