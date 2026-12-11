/**
 * A "৳ off" code takes that much taka off the whole bag. A small number there was most likely meant as a percentage:
 * a code meant to be 5% was saved as ৳5 off and took ৳5 off a bag of any size. Below this the page asks first.
 */
export const SMALL_TAKA_OFF = 50

export const looksLikePercent = (kind: "percentage" | "fixed", value: number) => kind === "fixed" && value > 0 && value < SMALL_TAKA_OFF
