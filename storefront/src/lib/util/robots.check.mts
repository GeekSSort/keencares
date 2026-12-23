// run: node --experimental-strip-types src/lib/util/robots.check.mts   (from storefront/)
import assert from "node:assert/strict"
import { AI_BOTS, CONTENT_SIGNAL, robotsBody } from "./robots.ts"

const live = robotsBody("https://keencares.com", true)
const groups = live.split("\n\n").filter((g) => g.startsWith("User-Agent:"))

// every group carries the signal (a crawler reads only its own named group), and every group keeps the private paths out
assert.equal(groups.length, 2)
for (const g of groups) {
  assert.ok(g.includes(CONTENT_SIGNAL), "a group is missing the Content-Signal line:\n" + g)
  assert.ok(g.includes("Allow: /\n"), "a group lost its Allow rule")
  for (const p of ["/cart", "/checkout", "/account", "/order", "/confirm", "/track", "/*?*sortBy="]) assert.ok(g.includes(`Disallow: ${p}`), `a group does not disallow ${p}`)
}

// every AI crawler is named in the second group, including Anthropic's search bot
for (const bot of AI_BOTS) assert.ok(groups[1].includes(`User-Agent: ${bot}`), bot + " is not named")
assert.ok(AI_BOTS.includes("Claude-SearchBot"))

// the pointers are written in both modes
assert.ok(live.includes("Sitemap: https://keencares.com/sitemap.xml"))
assert.ok(live.includes("Agentmap: https://keencares.com/.well-known/ai-catalog.json"))

// a copy that must stay out of search (staging): everything is off limits, but the pointers and the signal remain
const staging = robotsBody("https://staging.keencares.com", false)
assert.ok(staging.includes("Disallow: /\n"))
assert.ok(!staging.includes("Allow: /"))
assert.ok(staging.includes(CONTENT_SIGNAL))
assert.ok(staging.includes("Sitemap: https://staging.keencares.com/sitemap.xml"))

console.log("robots: all checks passed")
