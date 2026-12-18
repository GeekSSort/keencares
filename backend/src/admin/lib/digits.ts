const BANGLA = "০১২৩৪৫৬৭৮৯"

/** Bangla digits (০-৯) written as 0-9; everything else is left as it is. */
export const asciiDigits = (v: string) => v.replace(/[০-৯]/g, (c) => String(BANGLA.indexOf(c)))

/** What is typed into a number box, Bangla digits included, with everything else taken out. */
export const digitsOnly = (v: string) => asciiDigits(v).replace(/\D/g, "")

/**
 * The same for a box that may hold more than a whole number: `decimal` keeps one point (৳12.50), `signed` keeps a leading + or -
 * (adding or taking points). Commas typed as thousands separators are dropped.
 */
export function cleanNumber(v: string, opts: { decimal?: boolean; signed?: boolean } = {}): string {
  const text = asciiDigits(v).trim()
  const sign = opts.signed ? (/^[+-]/.exec(text)?.[0] ?? "") : ""
  if (!opts.decimal) return sign + text.replace(/\D/g, "")
  const [whole, ...rest] = text.replace(/[^0-9.]/g, "").split(".")
  return sign + whole + (rest.length ? "." + rest.join("") : "")
}
