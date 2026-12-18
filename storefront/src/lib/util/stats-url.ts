/**
 * An address as the visitor statistics may keep it: no order ids, and nothing from the query but where the visitor came from
 * (utm_*, fbclid, gclid). A confirm link carries a signed token and a tracking form can carry a phone number; neither may be stored.
 * Without the id, every "order placed" page is the one address /order/confirmed, which is what a funnel step needs.
 */
export function statsUrl(url: string): string {
  if (!url) return url
  let u: URL
  try {
    u = new URL(url, "http://shop.invalid")
  } catch {
    return ""
  }
  for (const key of [...u.searchParams.keys()]) if (!/^(utm_[a-z]+|fbclid|gclid)$/.test(key)) u.searchParams.delete(key)
  const path = u.pathname.replace(/\/order_[A-Za-z0-9]+/g, "") + u.search
  return u.host === "shop.invalid" ? path : u.origin + path
}
