import { sha256 } from "../tokens"
import { ga4Items, metaContents, orderValue, productFacts, purchaseCapi, purchaseGa4, stageCapi, stageGa4, stagesDue, type AdOrder, type ProductFacts } from "../ad-events"

const order: AdOrder = {
  id: "order_01ABCDEFGHJK", display_id: 1042, created_at: "2026-12-20T10:00:00Z", total: 1330, shipping_total: 70, email: "01712345678@phone.invalid",
  metadata: { kc_track: { fbp: "fb.1.1766200000000.12", fbc: "fb.1.1766200000000.AbC", ip: "103.1.2.3", ua: "Mozilla", ga_cid: "111.222", url: "https://keencares.com/checkout" } },
  shipping_address: { first_name: "Md. Abdur", last_name: "Rahim", phone: "01712345678", city: "Dhaka City", province: "Dhaka" },
  items: [{ variant_id: "variant_1", product_id: "prod_1", product_title: "Vitamin D3 1000 IU", quantity: 2, unit_price: 630 }],
  payment_collections: [{ payments: [{ provider_id: "pp_system_default" }] }],
}
const facts = new Map<string, ProductFacts>([["prod_1", { sensitive: false, category: "Supplements", brand: "NOW" }]])

describe("the server's ad events", () => {
  it("values an order at its products after discounts, without delivery, with the shop's ids", () => {
    expect(orderValue(order)).toBe(1260)
    const p = purchaseCapi(order, facts, "https://keencares.com")
    expect(p.event_id).toBe("purchase.KC1042")
    expect(p.custom_data.order_id).toBe("KC1042")
    expect(p.custom_data.content_ids).toEqual(["variant_1"])
    expect(p.custom_data.value).toBe(1260)
    expect(p.custom_data.payment_type).toBe("cod")
  })

  it("hashes every personal field and never sends the phone-only e-mail", () => {
    const u = purchaseCapi(order, facts, "https://keencares.com").user_data as Record<string, unknown>
    expect(u.ph).toEqual([sha256("8801712345678")])
    expect(u.em).toBeUndefined()
    expect(u.ct).toEqual([sha256("dhaka")])
    expect(u.fbp).toBe("fb.1.1766200000000.12")
    expect(u.client_ip_address).toBe("103.1.2.3")
    expect(JSON.stringify(u)).not.toContain("01712345678")
  })

  it("never names a sensitive product to Meta or GA4", () => {
    const hidden = new Map<string, ProductFacts>([["prod_1", { sensitive: true, category: "Sexual Wellness" }]])
    const c = metaContents(order, hidden)
    expect(c.content_name).toBe("Product")
    expect(JSON.stringify(c)).not.toContain("Vitamin")
    expect(ga4Items(order, hidden)[0]).toEqual({ item_id: "variant_1", item_name: "Product", price: 630, quantity: 2 })
    expect(productFacts({ metadata: {}, categories: [{ handle: "sexual-wellness", name: "Sexual Wellness" }] }).sensitive).toBe(true)
    expect(productFacts({ metadata: { kc_ad_sensitive: false }, categories: [{ handle: "sexual-wellness" }] }).sensitive).toBe(false)
    expect(productFacts({ metadata: { kc_restricted: true } }).sensitive).toBe(true)
  })

  it("sends each cash-on-delivery stage once, and never 'cancelled' for a delivered order", () => {
    expect(stagesDue("pending", {})).toEqual([])
    expect(stagesDue("booked", {})).toEqual(["confirmed"])
    expect(stagesDue("delivered", { confirmed: "x" })).toEqual(["delivered"])
    expect(stagesDue("returned", {})).toEqual(["confirmed", "returned"])
    expect(stagesDue("cancelled", {})).toEqual(["cancelled"])
    expect(stagesDue("delivered", { confirmed: "x", delivered: "y" })).toEqual([])
    const s = stageCapi(order, "delivered", facts)
    expect(s.event_name).toBe("OrderDelivered")
    expect(s.event_id).toBe("delivered.KC1042")
    expect(s.action_source).toBe("system_generated")
  })

  it("gives GA4 the browser's client id, a refund for a cancelled order, and no person", () => {
    const g = purchaseGa4(order, facts)
    expect(g.client_id).toBe("111.222")
    expect(g.events[0].params.transaction_id).toBe("KC1042")
    expect(JSON.stringify(g)).not.toContain("01712345678")
    expect(stageGa4(order, "cancelled", facts).events[0].name).toBe("refund")
    expect(stageGa4(order, "delivered", facts).events[0].name).toBe("order_delivered")
  })
})
