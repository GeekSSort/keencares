// Design tokens for "your medicine shelf" (the direction is written down in the KeenCares App Design folder).
// Two grounds: the green FIELD is the cabinet (Shelf, Shop, Search), the pale PAGE is one thing up close
// (a product's details, the bag, checkout, You). Amber is the only colour that buys.
export const C = {
  field: '#007637',
  plank: '#00592A',
  plankEdge: '#3FA36A',
  well: '#FFFFFF',
  onField: '#FFFFFF',
  onField2: '#D3EEDB',
  ruleOnField: 'rgba(255,255,255,0.22)',

  bg: '#F4F8F1', // the page
  paper: '#E2EEE2', // a panel on the page
  pagePlank: '#BFD3C1',
  ink: '#12261B',
  ink80: 'rgba(18,38,27,0.84)',
  ink60: '#51655A',
  line: 'rgba(18,38,27,0.14)',
  green: '#007637',
  greenText: '#00652F', // green text on the page
  accent: '#FFB238', // softgel amber: Refill, Add to bag, Checkout, Place order, and the bag count
  onAccent: '#2B1A00',
  red: '#B42318',
} as const

export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 22, xxl: 30, xxxl: 44 } as const
/** Side margin of every screen. */
export const M = 20
// six sizes: meta, secondary, body, section, title, and the hero numeral
export const F = { s: 13, m: 15, b: 17, t: 22, h: 34, hero: 104 } as const
// Baloo Da 2: a rounded face that carries Latin, digits, the taka sign and Bangla in one voice
export const FONT = { body: 'BalooDa2_500Medium', semi: 'BalooDa2_600SemiBold', bold: 'BalooDa2_700Bold', heavy: 'BalooDa2_800ExtraBold' } as const
export const R = { sm: 12, md: 14, lg: 22, pill: 999 } as const

/** Height of the floating tab bar; tab screens leave this much room at the bottom. */
export const TAB_BAR = 62
