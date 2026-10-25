import { requireOrderAccess } from "../order-access"

async function access({ actor, cart, order = { id: "order_a", customer_id: "cus_owner", cart: { id: "cart_original" } } }: { actor?: string; cart?: unknown; order?: any } = {}) {
  const next = jest.fn()
  const res: any = { setHeader: jest.fn(), status: jest.fn().mockReturnThis(), json: jest.fn() }
  const req: any = {
    params: { id: "order_a" },
    auth_context: actor ? { actor_id: actor } : undefined,
    headers: { "x-kc-order-cart": cart },
    scope: { resolve: () => ({ graph: async () => ({ data: order ? [order] : [] }) }) },
  }
  await requireOrderAccess(req, res, next)
  return { next, res }
}

describe("order access", () => {
  it("allows the authenticated owner", async () => {
    expect((await access({ actor: "cus_owner" })).next).toHaveBeenCalled()
  })
  it("preserves guest checkout access with the original cart", async () => {
    expect((await access({ cart: "cart_original" })).next).toHaveBeenCalled()
  })
  it.each([{}, { actor: "cus_other" }, { cart: "cart_other" }, { cart: ["cart_original"] }, { order: null }, { actor: "cus_owner", order: { id: "order_a", customer_id: null } }])("hides orders without ownership proof: %p", async (input) => {
    const { next, res } = await access(input)
    expect(next).not.toHaveBeenCalled()
    expect(res.status).toHaveBeenCalledWith(404)
    expect(res.setHeader).toHaveBeenCalledWith("Cache-Control", "private, no-store")
  })
})
