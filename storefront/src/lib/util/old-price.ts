/**
 * An old (crossed-out) price is shown only when it is believable. A pharmacy and beauty shop has no genuine 85%-off products: an old price
 * that far above the price is a typing mistake in the data (a product imported with a base price of ৳6,400 sold at ৳590 made the Beauty
 * page say "Up to 91% off", usability audit F-05), and a customer reads it as a fake discount. Such an old price is left out everywhere: no
 * crossed-out price, no "% off" sticker, not counted in "Up to N% off". The real fix is the product's price in the admin.
 */
export const MAX_BELIEVABLE_OFF = 80

/** The old price to show next to `now`, or null when there is none, it is not higher, or it is not believable. */
export function believableWas(was: number | null | undefined, now: number | null | undefined): number | null {
  const w = Number(was) || 0
  const n = Number(now) || 0
  if (w <= 0 || n <= 0 || w <= n) return null
  return ((w - n) / w) * 100 > MAX_BELIEVABLE_OFF ? null : w
}
