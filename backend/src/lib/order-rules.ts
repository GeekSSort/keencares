import { normalizeBdPhone } from "./phone"

/**
 * An order needs a mobile number the shop can ring (the shop confirms cash-on-delivery orders by phone and the courier calls it; customers sign in
 * by e-mail, so the phone is not an account detail but part of the order). The website and the app ask for it, but the server never checked: the
 * Store API completed a cart with no number, or "abc", and the shop got an order it could not confirm or deliver. This is the one rule, used by
 * the cart-completion hook (`workflows/hooks/complete-cart.ts`).
 * The till is exempt: a walk-in sale is paid at the counter and its customer's number is optional (the till marks its cart `kc_channel: "counter"`;
 * a shopper cannot set that key, `lib/cart-guard.ts` strips it).
 */
export function orderPhoneProblem(cart: { metadata?: Record<string, unknown> | null; shipping_address?: { phone?: string | null } | null } | null | undefined): string | null {
  if (cart?.metadata?.kc_channel === "counter") return null
  if (normalizeBdPhone(cart?.shipping_address?.phone)) return null
  return "A valid Bangladeshi mobile number (01XXXXXXXXX) is needed to place an order"
}
