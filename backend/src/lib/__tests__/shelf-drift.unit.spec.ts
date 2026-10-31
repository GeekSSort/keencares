import { refillRows } from "../refills"

// both files live outside the backend, so they are loaded with require (an import would break the backend's typecheck)
type Shelf = (orders: any[], products: any[], now?: number) => { daysLeft: number | null }[]
// eslint-disable-next-line @typescript-eslint/no-require-imports
const webShelf = require("../../../../storefront/src/lib/util/shelf").shelfFrom as Shelf
// the app's file ends with a React Native dev-only self-check that reads the global __DEV__: define it, then load the file
;(globalThis as any).__DEV__ = false
// eslint-disable-next-line @typescript-eslint/no-require-imports
const appShelf = require("../../../../app/src/lib/shelf").shelfFrom as Shelf

/**
 * The same countdown is written three times: the website's shelf, the phone app's shelf and the CRM's reminder list
 * (this folder's refills.ts). They differ on purpose in two ways (the shelf stops at 0 days left, the CRM lets it go
 * negative to say "ran out N days ago"), and must agree on everything else. This runs the same orders through all
 * three, so a change to one of them that is not made to the others fails here.
 */
const NOW = Date.UTC(2026, 9, 5, 6, 0, 0)
const DAY = 86_400_000
const PHONE = "01711111111"
const at = (daysAgo: number) => new Date(NOW - daysAgo * DAY).toISOString()
const product = (lasts: number) => ({ id: "p1", title: "Vitamin D", metadata: { kc_refill_days: lasts } })

const run = (lasts: number, quantity: number, daysAgo: number, status = "completed") => {
  const orders = [{ id: "o1", status, created_at: at(daysAgo), items: [{ product_id: "p1", quantity }], metadata: {}, shipping_address: { phone: PHONE } }]
  const web = webShelf(orders as any, [product(lasts)], NOW)[0]
  const app = appShelf(orders as any, [product(lasts)] as any, NOW)[0]
  const crm = refillRows(orders as any, new Map([["p1", lasts]]), NOW)[0]
  return { web, app, crm }
}

describe("the shelf rule, in the website, the app and the CRM", () => {
  const cases: [number, number, number][] = []
  for (const lasts of [30, 120]) for (const quantity of [1, 2]) for (const daysAgo of [0, 5, 29, 30, 31, 59, 60, 74, 75, 76, 120, 165, 166, 200, 300]) cases.push([lasts, quantity, daysAgo])

  it.each(cases)("a %i-day pack, %i bought, %i days ago: the same days left, and gone at the same time", (lasts, quantity, daysAgo) => {
    const { web, app, crm } = run(lasts, quantity, daysAgo)
    const left = Math.ceil(lasts * quantity - daysAgo)
    const gone = left < -45
    if (gone) {
      expect(web).toBeUndefined()
      expect(app).toBeUndefined()
      expect(crm).toBeUndefined()
      return
    }
    expect(web?.daysLeft).toBe(Math.max(0, left)) // the shelf stops at zero
    expect(app?.daysLeft).toBe(Math.max(0, left))
    expect(crm?.days_left).toBe(left) // the CRM says how long ago it ran out
  })

  it("a cancelled order never starts a countdown, in any of them", () => {
    const { web, app, crm } = run(30, 1, 5, "canceled")
    expect([web, app, crm]).toEqual([undefined, undefined, undefined])
  })

  it("a product with no 'lasts about' is on the shelf with no number, and nobody is reminded about it", () => {
    const orders = [{ id: "o1", status: "completed", created_at: at(3), items: [{ product_id: "p1", quantity: 1 }], metadata: {}, shipping_address: { phone: PHONE } }]
    const none = { id: "p1", title: "Plain", metadata: {} }
    expect(webShelf(orders as any, [none], NOW)[0]?.daysLeft).toBeNull()
    expect(appShelf(orders as any, [none] as any, NOW)[0]?.daysLeft).toBeNull()
    expect(refillRows(orders as any, new Map(), NOW)).toEqual([])
  })

  it("the newest order restarts the countdown, in all three", () => {
    const orders = [
      { id: "old", status: "completed", created_at: at(100), items: [{ product_id: "p1", quantity: 1 }], metadata: {}, shipping_address: { phone: PHONE } },
      { id: "new", status: "completed", created_at: at(10), items: [{ product_id: "p1", quantity: 1 }], metadata: {}, shipping_address: { phone: PHONE } },
    ]
    expect(webShelf(orders as any, [product(30)], NOW)[0].daysLeft).toBe(20)
    expect(appShelf(orders as any, [product(30)] as any, NOW)[0].daysLeft).toBe(20)
    expect(refillRows(orders as any, new Map([["p1", 30]]), NOW)[0].days_left).toBe(20)
  })
})
