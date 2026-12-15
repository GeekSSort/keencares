// node --experimental-strip-types src/lib/util/nav-progress.check.mts
import assert from "node:assert/strict"
import { startsNavigation, type ClickInfo } from "./nav-progress.ts"

const here = { origin: "https://keencares.com", pathname: "/products/kodomo", search: "" }
const click = (href: string | null, more: Partial<ClickInfo> = {}): ClickInfo => ({ href, target: null, download: false, button: 0, modifier: false, ...more })

// another page of the shop: yes
assert.equal(startsNavigation(click("/categories/baby-mom-care"), here), true)
assert.equal(startsNavigation(click("https://keencares.com/store"), here), true)
assert.equal(startsNavigation(click("/products/kodomo", { target: "_self" }), { ...here, pathname: "/" }), true)

// not a page change here: no
assert.equal(startsNavigation(click("/products/kodomo"), here), false, "the page already open")
assert.equal(startsNavigation(click("#reviews"), here), false, "a part of the same page")
assert.equal(startsNavigation(click("/products/kodomo#faq"), here), false, "the same page with a part")
assert.equal(startsNavigation(click("/products/kodomo?v=2"), here), false, "the same path with another query")
assert.equal(startsNavigation(click("https://wa.me/8801621020044"), here), false, "another site")
assert.equal(startsNavigation(click("tel:+8801621020044"), here), false, "a phone call")
assert.equal(startsNavigation(click("mailto:hello@keencares.com"), here), false, "an e-mail")
assert.equal(startsNavigation(click("/store", { target: "_blank" }), here), false, "a new tab")
assert.equal(startsNavigation(click("/store", { modifier: true }), here), false, "ctrl / cmd click")
assert.equal(startsNavigation(click("/store", { button: 1 }), here), false, "middle click")
assert.equal(startsNavigation(click("/api/photo?u=x", { download: true }), here), false, "a download")
assert.equal(startsNavigation(click(null), here), false, "no address")

console.log("nav-progress: ok")
