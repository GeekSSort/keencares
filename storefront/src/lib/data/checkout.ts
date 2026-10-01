"use server"

import { sdk } from "@lib/config"
import { divisionOf, normalizeBdPhone } from "@lib/util/bd-districts"
import { revalidateTag } from "next/cache"
import { getAuthHeaders, getCacheTag, getCartId, removeCartId } from "./cookies"

export type CheckoutInput = {
  name: string
  phone: string
  email?: string
  district: string
  area: string
  address: string
  note?: string
  shipping_option_id: string
  provider_id: string
  sms_ok?: boolean
  countryCode: string
}
export type CheckoutResult = { ok: boolean; redirect?: string; external?: boolean; error?: string; field?: string }

const PAY_ROUTE: Record<string, string> = {
  pp_bkash_bkash: "/store/payments/bkash",
  pp_sslcommerz_sslcommerz: "/store/payments/sslcommerz",
}

async function refresh() {
  revalidateTag(await getCacheTag("carts"), { expire: 0 })
  revalidateTag(await getCacheTag("fulfillment"), { expire: 0 })
}

/** Called when the district changes: pick the matching delivery option so totals update live. */
export async function chooseDelivery(optionId: string) {
  const cartId = await getCartId()
  if (!cartId || !optionId) return
  await sdk.store.cart.addShippingMethod(cartId, { option_id: optionId }, {}, await getAuthHeaders()).catch(() => null)
  await refresh()
}

/** One-page checkout: save details, delivery, payment — then place the COD order or send to the gateway. */
export async function placeKcOrder(input: CheckoutInput): Promise<CheckoutResult> {
  const cartId = await getCartId()
  if (!cartId) return { ok: false, error: "Your bag has expired. Please add the items again." }
  const phone = normalizeBdPhone(input.phone)
  const name = input.name.trim()
  if (name.length < 2) return { ok: false, error: "Please enter your name", field: "name" }
  if (!phone) return { ok: false, error: "Please enter a valid 11-digit mobile number (01XXXXXXXXX)", field: "phone" }
  if (!input.district) return { ok: false, error: "Please choose your district", field: "district" }
  if (input.address.trim().length < 5) return { ok: false, error: "Please write your full address (house, road, area)", field: "address" }
  const email = (input.email || "").trim()
  if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "That email doesn't look right", field: "email" }

  const headers = await getAuthHeaders()
  const [first, ...rest] = name.split(/\s+/)
  const address = {
    first_name: first,
    last_name: rest.join(" "),
    phone,
    address_1: input.address.trim().slice(0, 250),
    address_2: input.area.trim().slice(0, 120),
    city: input.district,
    province: divisionOf(input.district),
    postal_code: "",
    country_code: input.countryCode || "bd",
  }
  try {
    await sdk.store.cart.update(
      cartId,
      {
        // no email? use a clearly undeliverable placeholder so orders still group by phone
        email: email || `${phone}@phone.invalid`,
        shipping_address: address,
        billing_address: address,
        metadata: { kc_note: (input.note || "").slice(0, 300), kc_sms_ok: !!input.sms_ok, kc_phone: phone },
      },
      {},
      headers
    )
    await sdk.store.cart.addShippingMethod(cartId, { option_id: input.shipping_option_id }, {}, headers)
    const { cart } = await sdk.store.cart.retrieve(cartId, { fields: "id,total,*payment_collection,*payment_collection.payment_sessions" }, headers)
    await sdk.store.payment.initiatePaymentSession(cart, { provider_id: input.provider_id }, {}, headers)
  } catch (e: any) {
    await refresh()
    return { ok: false, error: e?.message || "Something went wrong. Please try again." }
  }

  // Online payment: hand over to bKash / SSLCommerz
  if (PAY_ROUTE[input.provider_id]) {
    try {
      const { url } = await sdk.client.fetch<{ url: string }>(PAY_ROUTE[input.provider_id], { method: "POST", body: { cart_id: cartId }, headers })
      return { ok: true, redirect: url, external: true }
    } catch (e: any) {
      return { ok: false, error: e?.message || "The payment gateway is not responding. Try again or choose Cash on Delivery." }
    }
  }

  // Cash on delivery: place the order now
  try {
    const res = await sdk.store.cart.complete(cartId, {}, headers)
    await refresh()
    if (res.type === "order") {
      revalidateTag(await getCacheTag("orders"), { expire: 0 })
      await removeCartId()
      return { ok: true, redirect: `/${input.countryCode}/order/${res.order.id}/confirmed` }
    }
    return { ok: false, error: (res as any).error?.message || "We couldn't place the order. Please check the details and try again." }
  } catch (e: any) {
    return { ok: false, error: e?.message || "We couldn't place the order. Please try again." }
  }
}
