import type { MedusaRequest, MedusaResponse } from "@medusajs/framework/http"
import { ContainerRegistrationKeys, Modules, QueryContext } from "@medusajs/framework/utils"
import { addToCartWorkflow } from "@medusajs/medusa/core-flows"
import { adOrders, adPageByHandle, adPhone, cleanPacks, orderPack, packDeal, recentSameOrder } from "../../../../../../lib/ad-pages"
import { anyRestricted, RESTRICTED_MESSAGE } from "../../../../../../lib/restricted"

/**
 * POST /store/kc/ad-pages/:handle/add { cart_id, qty, again } puts the chosen pack (or any other count up to AD_MAX_QTY, at the normal
 * price) of the page's product on a cart the page has just made
 * (with the shopper's address on it) and marks the cart as coming from the page. A pack at a deal price is one or two lines (packDeal),
 * its quantity locked (`kc_ad_pack`, lib/bundle-guards.ts). The same number ordering this product again within a day is asked first:
 * 409 `duplicate` with that order's number, unless `again` is true.
 */
export async function POST(req: MedusaRequest, res: MedusaResponse) {
  const body = (req.body || {}) as { cart_id?: string; qty?: number; again?: boolean }
  const page = await adPageByHandle(req.scope, req.params.handle)
  if (!page || !page.active) return res.status(404).json({ message: "This offer has ended." })
  // one of the owner's packs, or any count up to AD_MAX_QTY at the normal price
  const pack = orderPack(cleanPacks(page.packs), body.qty)
  if (!pack) return res.status(400).json({ message: "Please choose a pack." })

  const query = req.scope.resolve(ContainerRegistrationKeys.QUERY)
  const { data: carts } = await query.graph({
    entity: "cart",
    fields: ["id", "region_id", "currency_code", "completed_at", "metadata", "shipping_address.phone", "items.id"],
    filters: { id: String(body.cart_id || "") },
  })
  const cart: any = carts[0]
  if (!cart || cart.completed_at) return res.status(404).json({ message: "Cart not found" })
  // only a fresh cart: never a shopper's bag with other things in it
  if ((cart.items || []).length) return res.status(400).json({ message: "This cart already has items." })

  const { data: products } = await query.graph({
    entity: "product",
    fields: ["id", "status", "variants.id", "variants.calculated_price.*"],
    filters: { id: page.product_id },
    context: { variants: { calculated_price: QueryContext({ region_id: cart.region_id, currency_code: cart.currency_code }) } },
  })
  const product: any = products[0]
  const variant = product?.variants?.find((v: any) => v.id === page.variant_id) || product?.variants?.[0]
  if (!product || product.status !== "published" || !variant) return res.status(404).json({ message: "This product is not available just now." })
  if (await anyRestricted(req.scope, [variant.id])) return res.status(400).json({ type: "not_allowed", message: RESTRICTED_MESSAGE })

  const phone = adPhone(cart.shipping_address?.phone || cart.metadata?.kc_phone)
  if (!phone) return res.status(400).json({ message: "Please enter a valid 11-digit mobile number (01XXXXXXXXX)" })
  if (!body.again) {
    const same = recentSameOrder(await adOrders(req.scope, 1), phone, product.id)
    if (same) return res.status(409).json({ type: "duplicate", display_id: same.display_id, message: `You already ordered this today: order #${same.display_id}` })
  }

  const regular = Number(variant.calculated_price?.calculated_amount ?? 0)
  const deal = packDeal(pack, regular)
  // a deal price that does not divide evenly is two lines a taka apart, so the order totals exactly what the page shows
  const items = deal
    ? deal.map((part) => ({ variant_id: variant.id, quantity: part.qty, unit_price: part.each, compare_at_unit_price: regular, metadata: { kc_ad_pack: page.id } }))
    : [{ variant_id: variant.id, quantity: pack.qty }]
  try {
    await addToCartWorkflow(req.scope).run({ input: { cart_id: cart.id, items } })
  } catch (e: any) {
    const msg = String(e?.message || "")
    return res.status(400).json({ message: /inventory|stock/i.test(msg) ? "Sorry, not enough of this product is left for that pack." : msg || "Could not add the product." })
  }
  await req.scope.resolve(Modules.CART).updateCarts(cart.id, { metadata: { ...(cart.metadata || {}), kc_ad_page: page.id } })
  res.json({ ok: true })
}
