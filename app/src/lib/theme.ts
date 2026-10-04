// Design tokens, taken from the website so the app and the shop look like one product:
// white and paper surfaces, ink text and borders, brand green, one lime accent.
export const C = {
  bg: '#FFFFFF',
  paper: '#F3F6F1',
  ink: '#10201A',
  ink80: 'rgba(16,32,26,0.8)',
  ink60: 'rgba(16,32,26,0.62)',
  line: 'rgba(16,32,26,0.12)',
  green: '#00873F',
  lime: '#BDEB3B',
  red: '#B42318',
} as const

// 8-point grid
export const S = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32, xxxl: 48 } as const
// four sizes; "h" is the condensed headline face
export const F = { s: 12, b: 16, t: 20, h: 36 } as const
// the website's fonts: Hind Siliguri for text, Anek Bangla (extra bold, 80% width) for headlines
export const FONT = { body: 'HindSiliguri', bold: 'HindSiliguriBold', shout: 'KCShout' } as const
export const R = { sm: 12, md: 16, lg: 28, pill: 999 } as const
/** Width of the ink border and distance of the hard offset shadow, as on the website. */
export const BORDER = 2
export const DROP = 4

// pale wells behind product photos and category circles
export const TINTS = ['#E4F4EA', '#E6E9FB', '#FDE7EE', '#E3F1FB', '#FBEBDD', '#EEF6D8'] as const

/** Height of the floating tab bar above the safe area; tab screens leave this much room at the bottom. */
export const TAB_BAR = 72
