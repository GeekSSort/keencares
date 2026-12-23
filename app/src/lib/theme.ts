// Design tokens: the website's look in the hand (design canvas "KeenCares app redesign", December 2026).
// Warm page, white cards, deep-green ink, brand green, one bright accent (lime) for the thing to tap, pastels for categories.
export const C = {
  bg: '#FAF8F4', // the page
  card: '#FFFFFF',
  ink: '#0E281A',
  muted: '#51655A', // second-level text, on the page and on white
  line: 'rgba(14,40,26,0.1)',
  edge: 'rgba(14,40,26,0.18)', // the edge of a box to type in
  green: '#00873F',
  link: '#00652F', // green text on the page
  deep: '#0D331D', // big headings, and the dark cards
  deep2: '#14472A', // a shape drawn on `deep`
  onDeep: '#BFD3C1', // second-level text on `deep`
  lime: '#E0FA58', // always with ink on it
  photo: '#DCEFF8', // behind every product photo
  sage: '#ECF3E1', // quiet panels and buttons
  red: '#B3261E',
  redSoft: '#FBE1DE',
  amber: '#E49B00',
} as const

/** Pastels for big soft blocks: a category, a banner, an empty state. `soft` is the paler circle drawn on it. */
export const TINT = {
  mint: { bg: '#E3F5D5', soft: '#F1FBE9' }, pink: { bg: '#FBDDE6', soft: '#FDEEF3' }, blue: { bg: '#DCEFF8', soft: '#EDF8FD' }, cream: { bg: '#FFF0CC', soft: '#FFF8E4' },
  lavender: { bg: '#E4E0F8', soft: '#F1EFFC' }, peach: { bg: '#FBE4D3', soft: '#FDF1E8' }, sea: { bg: '#D9F1E6', soft: '#ECF8F2' }, olive: { bg: '#E9EDDC', soft: '#F4F6EC' },
} as const
export type Tint = (typeof TINT)[keyof typeof TINT]

const CATEGORY: Record<string, Tint> = {
  supplements: TINT.mint, beauty: TINT.pink, 'baby-mom': TINT.blue, 'baby-mom-care': TINT.blue, 'health-care': TINT.cream, 'medical-devices': TINT.lavender, nutrition: TINT.peach,
  'medical-orthopedic-surgical': TINT.sea, 'orthopedic-surgical': TINT.sea, 'hair-care': TINT.cream, grocery: TINT.olive, 'sexual-wellness': TINT.lavender,
}
const ROUND = [TINT.mint, TINT.pink, TINT.blue, TINT.cream, TINT.lavender, TINT.peach, TINT.sea, TINT.olive]
/** A category's own colour; one made later in the admin takes the next colour by its position. */
export const tintOf = (handle?: string | null, i = 0): Tint => CATEGORY[handle || ''] ?? ROUND[i % ROUND.length]

export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 } as const
/** Side margin of every screen. */
export const M = 16
export const R = { sm: 14, md: 18, lg: 22, xl: 28, pill: 999 } as const
// text sizes; headings (`H`) take their size in points
export const F = { xs: 12, s: 14, b: 16, l: 18 } as const
// Hind Siliguri for reading, Anek Bangla (condensed, extra bold) for headings and prices. Both carry Latin, digits, ৳ and Bangla.
export const FONT = { body: 'HindSiliguri_400Regular', medium: 'HindSiliguri_500Medium', semi: 'HindSiliguri_600SemiBold', bold: 'HindSiliguri_700Bold', head: 'AnekBangla-CondensedExtraBold' } as const

/** Height of the floating tab bar; tab screens leave this much room at the bottom. */
export const TAB_BAR = 66
