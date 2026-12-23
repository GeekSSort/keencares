"use server"

import { sdk } from "@lib/config"
import medusaError from "@lib/util/medusa-error"
import { HttpTypes } from "@medusajs/types"
import { revalidateTag } from "next/cache"
import { redirect } from "next/navigation"
import {
  getAuthHeaders,
  getCacheOptions,
  getCacheTag,
  getCartId,
  removeCartId,
  setCartId,
  setOrderAccess,
} from "./cookies"
import { getRegion } from "./regions"
import { getLocale } from "@lib/util/get-locale-header"
import { publicPath } from "@lib/util/country-path"

/**
 * Retrieves a cart by its ID. If no ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to retrieve.
 * @returns The cart object if found, or null if not found.
 */
const CART_FIELDS =
  "+completed_at, *items, *region, *items.product, *items.variant, *items.thumbnail, *items.metadata, +items.total, +items.compare_at_unit_price, *items.tax_lines, *promotions, +shipping_methods.name, *shipping_address, *payment_collection.payment_sessions"

export async function retrieveCart(cartId?: string, fields?: string) {
  const id = cartId || (await getCartId())
  fields ??= CART_FIELDS

  if (!id) {
    return null
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const next = {
    ...(await getCacheOptions("carts")),
  }

  return await sdk.client
    .fetch<HttpTypes.StoreCartResponse>(`/store/carts/${id}`, {
      method: "GET",
      query: {
        fields,
      },
      headers,
      next,
      // per-person data is never kept by Next: the cache tag depends on the 24 h `_medusa_cache_id` cookie, and once that rotated a revalidate missed the old entry
      cache: "no-store",
    })
    // a cart that has become an order is no cart: the cookie lives 7 days, and a shopper who paid and closed the tab before the thank-you page
    // (which clears it) kept a cookie pointing at an order, and the bag looked like it still held what they had just bought
    .then(({ cart }: { cart: HttpTypes.StoreCart }) => (cart?.completed_at ? null : cart))
    .catch(() => null)
}

/**
 * Like `retrieveCart`, but only a cart the server says does not exist (404) or that is already an order counts as "no cart". Any other failure (a
 * timeout, a 500) throws. `retrieveCart` answers null for EVERY error, so an Add that used it created a new cart and replaced the cookie: a
 * shopper's bag vanished on a transient error.
 */
async function retrieveCartStrict(fields: string) {
  const id = await getCartId()
  if (!id) return null
  const headers = { ...(await getAuthHeaders()) }
  try {
    const { cart } = await sdk.client.fetch<HttpTypes.StoreCartResponse>(`/store/carts/${id}`, { method: "GET", query: { fields: `${fields},completed_at` }, headers, cache: "no-store" })
    return cart?.completed_at ? null : cart
  } catch (e: any) {
    if (e?.status === 404) return null
    throw e
  }
}

export async function getOrSetCart(countryCode: string) {
  const region = await getRegion(countryCode)

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`)
  }

  let cart = await retrieveCartStrict("id,region_id")

  const headers = {
    ...(await getAuthHeaders()),
  }

  if (!cart) {
    const locale = await getLocale()
    const cartResp = await sdk.store.cart.create(
      { region_id: region.id, locale: locale || undefined },
      {},
      headers
    )
    cart = cartResp.cart

    await setCartId(cart.id)

    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag, { expire: 0 })
  }

  if (cart && cart?.region_id !== region.id) {
    await sdk.store.cart.update(cart.id, { region_id: region.id }, {}, headers)
    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag, { expire: 0 })
  }

  return cart
}

export async function updateCart(data: HttpTypes.StoreUpdateCart) {
  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("No existing cart found, please create one before updating")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .update(cartId, data, {}, headers)
    .then(async ({ cart }: { cart: HttpTypes.StoreCart }) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag, { expire: 0 })

      return cart
    })
    .catch(medusaError)
}

/**
 * A server action's thrown error reaches the browser as Next's generic "An error occurred..." in a production build,
 * so "That code isn't valid" or "not that many left in stock" never showed in the live shop. The bag actions below
 * return the message instead; the browser turns it back into an error with `must()` (lib/util/must.ts).
 */
export type ActionResult = { error?: string; cart?: HttpTypes.StoreCart | null }
async function asResult(run: () => Promise<unknown>): Promise<ActionResult> {
  try {
    const r = await run()
    // a few actions hand back the fresh cart, so the caller can update itself without the page being rendered again
    return r && typeof r === "object" && "cart" in r ? { cart: (r as { cart: HttpTypes.StoreCart | null }).cart } : {}
  } catch (e: any) {
    return { error: e?.message || "Something went wrong. Please try again." }
  }
}

/**
 * `quiet: true` = do not render the page again afterwards. Every action that changes the cart used to refresh the whole page (about a
 * second of server rendering and a big payload), which is what made Add and Remove feel slow. A caller whose page does not show the
 * bag's lines (a product card, the product page) passes `quiet`; the bag count is kept by `lib/util/bag-store.ts` and the bag drawer
 * fetches its own lines. The cart is read with `no-store`, so nothing cached needs to be invalidated.
 */
export async function addToCart(input: { variantId: string; quantity: number; countryCode: string; quiet?: boolean }) {
  return asResult(() => addToCartOrThrow(input))
}
/** `fresh: true` (the bag drawer): no page refresh, and the fresh cart comes back in the result. */
export async function updateLineItem(input: { lineId: string; quantity: number; fresh?: boolean }) {
  return asResult(() => updateLineItemOrThrow(input))
}
export async function deleteLineItem(lineId: string, opts?: { fresh?: boolean }) {
  return asResult(() => deleteLineItemOrThrow(lineId, opts?.fresh))
}
/** The bag drawer's lines, read when it opens after something was added elsewhere. */
export async function getDrawerCart() {
  return asResult(async () => ({ cart: await retrieveCart() }))
}
export async function applyPromotions(codes: string[]) {
  return asResult(() => applyPromotionsOrThrow(codes))
}

async function addToCartOrThrow({
  variantId,
  quantity,
  countryCode,
  quiet,
}: {
  variantId: string
  quantity: number
  countryCode: string
  quiet?: boolean
}) {
  if (!variantId) {
    throw new Error("Missing variant ID when adding to cart")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }
  const body = { variant_id: variantId, quantity }
  // `quiet` callers (the card, the product page, Bought together) get the whole cart back in this same answer, so the bag drawer has the new
  // line without asking again. Each trip to the live server is about 210 ms before Medusa does any work.
  const query = quiet ? { fields: CART_FIELDS } : {}

  // The cart cookie is there for nearly every add: go straight to adding, with no "does this cart exist, is its region right" read first
  // (that read, then the add, then the drawer's own read were three serial trips). Only a cart the server no longer knows (404) takes
  // the long road below, which makes a new one. A refusal (out of stock, restricted product) is a real answer and is not retried.
  const known = await getCartId()
  let res: HttpTypes.StoreCartResponse | undefined
  if (known) {
    try {
      res = await sdk.store.cart.createLineItem(known, body, query, headers)
    } catch (e: any) {
      // a cart the server no longer knows (404) or that already became an order takes the road below, which makes a new one
      if (e?.status !== 404 && !/already (been )?completed|is completed/i.test(String(e?.message))) return medusaError(e)
    }
  }
  if (!res) {
    // A first visit (no cart yet) or a cart the server forgot: make the cart WITH the product in it, one trip instead of two (create, then add).
    const region = await getRegion(countryCode)
    if (!region) {
      throw new Error(`Region not found for country code: ${countryCode}`)
    }
    const locale = await getLocale()
    res = await sdk.store.cart.create({ region_id: region.id, locale: locale || undefined, items: [body] }, query, headers).catch(medusaError)
    if (!res?.cart) {
      throw new Error("Error retrieving or creating cart")
    }
    await setCartId(res.cart.id)
    revalidateTag(await getCacheTag("carts"), { expire: 0 })
  }

  if (quiet) return { cart: res?.cart ?? null } // no page refresh: see addToCart
  const cartCacheTag = await getCacheTag("carts")
  revalidateTag(cartCacheTag, { expire: 0 })

  const fulfillmentCacheTag = await getCacheTag("fulfillment")
  revalidateTag(fulfillmentCacheTag, { expire: 0 })
}

async function updateLineItemOrThrow({
  lineId,
  quantity,
  fresh,
}: {
  lineId: string
  quantity: number
  fresh?: boolean
}) {
  if (!lineId) {
    throw new Error("Missing lineItem ID when updating line item")
  }

  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("Missing cart ID when updating line item")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.store.cart
    .updateLineItem(cartId, lineId, { quantity }, {}, headers)
    .then(async () => {
      if (fresh) return // the bag drawer: no page refresh, the caller gets the fresh cart below
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag, { expire: 0 })
    })
    .catch(medusaError)
  if (fresh) return { cart: await retrieveCart() }
}

async function deleteLineItemOrThrow(lineId: string, fresh?: boolean) {
  if (!lineId) {
    throw new Error("Missing lineItem ID when deleting line item")
  }

  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("Missing cart ID when deleting line item")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  await sdk.store.cart
    .deleteLineItem(cartId, lineId, {}, headers)
    .then(async () => {
      if (fresh) return // the bag drawer: no page refresh, the caller gets the fresh cart below
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag, { expire: 0 })
    })
    .catch(medusaError)
  if (fresh) return { cart: await retrieveCart() }
}

export async function setShippingMethod({
  cartId,
  shippingMethodId,
}: {
  cartId: string
  shippingMethodId: string
}) {
  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .addShippingMethod(cartId, { option_id: shippingMethodId }, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })
    })
    .catch(medusaError)
}

export async function initiatePaymentSession(
  cart: HttpTypes.StoreCart,
  data: HttpTypes.StoreInitializePaymentSession
) {
  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.payment
    .initiatePaymentSession(cart, data, {}, headers)
    .then(async (resp) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })
      return resp
    })
    .catch(medusaError)
}

async function applyPromotionsOrThrow(codes: string[]) {
  const cartId = await getCartId()

  if (!cartId) {
    throw new Error("No existing cart found")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  return sdk.store.cart
    .update(cartId, { promo_codes: codes }, {}, headers)
    .then(async () => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })

      const fulfillmentCacheTag = await getCacheTag("fulfillment")
      revalidateTag(fulfillmentCacheTag, { expire: 0 })
    })
    .catch(medusaError)
}

export async function applyGiftCard(_code: string) {
  //   const cartId = getCartId()
  //   if (!cartId) return "No cartId cookie found"
  //   try {
  //     await updateCart(cartId, { gift_cards: [{ code }] }).then(() => {
  //       revalidateTag("cart", { expire: 0 })
  //     })
  //   } catch (error: any) {
  //     throw error
  //   }
}

export async function removeDiscount(_code: string) {
  // const cartId = getCartId()
  // if (!cartId) return "No cartId cookie found"
  // try {
  //   await deleteDiscount(cartId, code)
  //   revalidateTag("cart", { expire: 0 })
  // } catch (error: any) {
  //   throw error
  // }
}

export async function removeGiftCard(
  _codeToRemove: string,
  _giftCards: any[]
  // giftCards: GiftCard[]
) {
  //   const cartId = getCartId()
  //   if (!cartId) return "No cartId cookie found"
  //   try {
  //     await updateCart(cartId, {
  //       gift_cards: [...giftCards]
  //         .filter((gc) => gc.code !== codeToRemove)
  //         .map((gc) => ({ code: gc.code })),
  //     }).then(() => {
  //       revalidateTag("cart", { expire: 0 })
  //     })
  //   } catch (error: any) {
  //     throw error
  //   }
}

export async function submitPromotionForm(
  currentState: unknown,
  formData: FormData
) {
  const code = formData.get("code") as string
  return (await applyPromotions([code])).error
}

// TODO: Pass a POJO instead of a form entity here
export async function setAddresses(currentState: unknown, formData: FormData) {
  try {
    if (!formData) {
      throw new Error("No form data found when setting addresses")
    }
    const cartId = getCartId()
    if (!cartId) {
      throw new Error("No existing cart found when setting addresses")
    }

    const data = {
      shipping_address: {
        first_name: formData.get("shipping_address.first_name"),
        last_name: formData.get("shipping_address.last_name"),
        address_1: formData.get("shipping_address.address_1"),
        address_2: "",
        company: formData.get("shipping_address.company"),
        postal_code: formData.get("shipping_address.postal_code"),
        city: formData.get("shipping_address.city"),
        country_code: formData.get("shipping_address.country_code"),
        province: formData.get("shipping_address.province"),
        phone: formData.get("shipping_address.phone"),
      },
      email: formData.get("email"),
    } as any

    const sameAsBilling = formData.get("same_as_billing")
    if (sameAsBilling === "on") data.billing_address = data.shipping_address

    if (sameAsBilling !== "on")
      data.billing_address = {
        first_name: formData.get("billing_address.first_name"),
        last_name: formData.get("billing_address.last_name"),
        address_1: formData.get("billing_address.address_1"),
        address_2: "",
        company: formData.get("billing_address.company"),
        postal_code: formData.get("billing_address.postal_code"),
        city: formData.get("billing_address.city"),
        country_code: formData.get("billing_address.country_code"),
        province: formData.get("billing_address.province"),
        phone: formData.get("billing_address.phone"),
      }
    await updateCart(data)
  } catch (e: any) {
    return e.message
  }

  redirect(
    `/${formData.get("shipping_address.country_code")}/checkout?step=delivery`
  )
}

/**
 * Places an order for a cart. If no cart ID is provided, it will use the cart ID from the cookies.
 * @param cartId - optional - The ID of the cart to place an order for.
 * @returns The cart object if the order was successful, or null if not.
 */
export async function placeOrder(cartId?: string) {
  const id = cartId || (await getCartId())

  if (!id) {
    throw new Error("No existing cart found when placing an order")
  }

  const headers = {
    ...(await getAuthHeaders()),
  }

  const cartRes = await sdk.store.cart
    .complete(id, {}, headers)
    .then(async (cartRes) => {
      const cartCacheTag = await getCacheTag("carts")
      revalidateTag(cartCacheTag, { expire: 0 })
      return cartRes
    })
    .catch(medusaError)

  if (cartRes?.type === "order") {
    await setOrderAccess(cartRes.order.id, id)
    const countryCode =
      cartRes.order.shipping_address?.country_code?.toLowerCase()

    const orderCacheTag = await getCacheTag("orders")
    revalidateTag(orderCacheTag, { expire: 0 })

    removeCartId()
    redirect(publicPath(countryCode ?? "bd", `/order/${cartRes?.order.id}/confirmed`))
  }

  return cartRes.cart
}

/**
 * Updates the countrycode param and revalidates the regions cache
 * @param regionId
 * @param countryCode
 */
export async function updateRegion(countryCode: string, currentPath: string) {
  const cartId = await getCartId()
  const region = await getRegion(countryCode)

  if (!region) {
    throw new Error(`Region not found for country code: ${countryCode}`)
  }

  if (cartId) {
    await updateCart({ region_id: region.id })
    const cartCacheTag = await getCacheTag("carts")
    revalidateTag(cartCacheTag, { expire: 0 })
  }

  const regionCacheTag = await getCacheTag("regions")
  revalidateTag(regionCacheTag, { expire: 0 })

  const productsCacheTag = await getCacheTag("products")
  revalidateTag(productsCacheTag, { expire: 0 })

  redirect(publicPath(countryCode, currentPath))
}

export async function listCartOptions() {
  const cartId = await getCartId()
  const headers = {
    ...(await getAuthHeaders()),
  }
  const next = {
    ...(await getCacheOptions("shippingOptions")),
  }

  return await sdk.client.fetch<{
    shipping_options: HttpTypes.StoreCartShippingOption[]
  }>("/store/shipping-options", {
    query: { cart_id: cartId },
    next,
    headers,
    // per-person data is never kept by Next: the cache tag depends on the 24 h `_medusa_cache_id` cookie, and once that rotated a revalidate missed the old entry
    cache: "no-store",
  })
}
