/** A new selling price far from the old one is usually a typing slip (7900 for 790, or 79): ask before saving it. */
export const bigPriceChange = (was: number | null | undefined, next: number) => !!was && was > 0 && (next > was * 1.5 || next < was * 0.5)

/** An expense worth a second look: a lakh or more, or five times what this kind cost the last time (from ৳10,000 up). */
export const bigExpense = (amount: number, last?: number | null) => amount >= 100000 || (!!last && amount >= 10000 && amount >= last * 5)

/** A home-page slider picture is wide; one much squarer than that loses its top and bottom. */
export const tooTallForSlider = (width: number, height: number) => height > 0 && width / height < 2
