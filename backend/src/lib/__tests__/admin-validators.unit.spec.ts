import { BundleBody } from "../../api/admin/kc/bundles/validators"
import { ConfirmationBody, CourierBookBody, DeliveredBody } from "../../api/admin/kc/orders/validators"
import { ReviewModerationBody } from "../../api/admin/kc/reviews/validators"

describe("order buttons", () => {
  it("refuses a decision that is not confirmed or cancelled (a typo used to confirm the order)", () => {
    expect(ConfirmationBody.safeParse({ decision: "confirmed" }).success).toBe(true)
    expect(ConfirmationBody.safeParse({ decision: "cancelled", note: "customer asked" }).success).toBe(true)
    expect(ConfirmationBody.safeParse({ decision: "cancled" }).success).toBe(false)
    expect(ConfirmationBody.safeParse({}).success).toBe(false)
  })
  it("books only a courier the shop can book, and none means the default", () => {
    expect(CourierBookBody.safeParse({ courier: "pathao" }).success).toBe(true)
    expect(CourierBookBody.safeParse({ courier: "carrybee" }).success).toBe(true)
    expect(CourierBookBody.safeParse({}).success).toBe(true)
    expect(CourierBookBody.safeParse({ courier: "dhl" }).success).toBe(false)
  })
  it("takes any courier name by hand but keeps it short", () => {
    expect(DeliveredBody.safeParse({ courier: "RedX", tracking: "ABC123" }).success).toBe(true)
    expect(DeliveredBody.safeParse({ tracking: "x".repeat(41) }).success).toBe(false)
  })
})

describe("review moderation", () => {
  it("accepts a status or a reply and refuses an unknown status", () => {
    expect(ReviewModerationBody.safeParse({ status: "published" }).success).toBe(true)
    expect(ReviewModerationBody.safeParse({ reply: null }).success).toBe(true)
    expect(ReviewModerationBody.safeParse({ status: "deleted" }).success).toBe(false)
  })
})

describe("editing a bundle", () => {
  it("takes a partial body and drops fields it does not know, so an id or a column cannot ride along", () => {
    const parsed = BundleBody.partial().parse({ active: false, id: "other", created_at: "2020-01-01" })
    expect(parsed).toEqual({ active: false })
  })
  it("still checks the fields it is given", () => {
    expect(BundleBody.partial().safeParse({ discount_type: "free" }).success).toBe(false)
    expect(BundleBody.partial().safeParse({ items: [{ product_id: "p", variant_id: "v", quantity: 1 }] }).success).toBe(false)
  })
})
