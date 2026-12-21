import type { CSSProperties } from "react"

/**
 * The shop's colour code: one colour, one meaning, everywhere staff look (the till, the desktop app, the back office,
 * receipts lists, the day's closing). The owner chose four families (21 Dec 2026):
 *
 *   PAY     how money moved: cash, bKash, card, credit (baki), points, money given back
 *   STATUS  is it all right: ready / in stock / online, look at it, stopped / refused
 *   MODE    what the till is doing right now, shown as a coloured band across its top
 *   STAFF   each person keeps one colour (avatar, lock screen, the till's strip)
 *
 * Colours are plain hex, never a theme token, so the desktop app's own pages (lock.html, setup.html, the offline till)
 * can use the same values. Tints are made with color-mix over transparent, so one value works in light and dark mode,
 * and text stays the normal text colour: the colour is carried by the dot, icon, edge or band, never by grey-on-tint
 * words. A payment always carries its name and icon too, so nobody depends on colour alone.
 */

export const PAY = {
  cash: "#00873F", // green: notes in the drawer (the shop's own green); cash on delivery too
  bkash: "#E2136E", // bKash's own pink, which every cashier knows
  card: "#2563EB", // blue
  due: "#E07B00", // orange: credit, baki, money still owed
  points: "#7C3AED", // purple: loyalty points
  online: "#0E9384", // teal: paid online before delivery (a website order paid by bKash or card through the gateway)
  refund: "#D92D20", // red: money given back
} as const
export type PayKey = keyof typeof PAY

export const STATUS = {
  ok: "#067647", // ready, in stock, online, printed (dark enough for white words)
  warn: "#F5A524", // look at it: low stock, expiring, paper, slow
  bad: "#D92D20", // stopped: out of stock, expired, refused, offline
  info: "#2563EB", // working on it: printing, syncing, checking
  off: "#98A2B3", // not set up / not known
} as const
export type StatusKey = keyof typeof STATUS

export const MODE = {
  sale: { color: "#00873F", en: "Selling", bn: "বিক্রি" },
  pay: { color: "#00873F", en: "Taking payment", bn: "টাকা নেওয়া" }, // the band takes the colour of the way chosen
  return: { color: "#D92D20", en: "Return", bn: "ফেরত" },
  held: { color: "#2563EB", en: "Sale taken back from hold", bn: "ধরে রাখা বিক্রি" },
  offline: { color: "#E07B00", en: "Offline till", bn: "অফলাইন টিল" },
  locked: { color: "#0D331D", en: "Locked", bn: "লক" },
} as const
export type ModeKey = keyof typeof MODE

/**
 * A person's colour. A copy of backend/src/lib/staff-color.ts (the server sends it to the lock screen, which cannot
 * import this file); staff-color.unit.spec.ts fails when the two differ. Light enough for dark ink on top.
 */
export const STAFF = ["#E0FA58", "#9EE6B8", "#9CCBFF", "#FFC59E", "#FFB3CF", "#C9B8FF", "#F3D98A", "#8EE3E0"] as const
/** Keyed on the login's e-mail (any case), which History stores too. */
export function staffColor(email: string | null | undefined): string {
  let h = 2166136261
  for (const ch of String(email || "").trim().toLowerCase()) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619) >>> 0 }
  return STAFF[h % STAFF.length]
}
/** Ink that reads on a staff colour. */
export const STAFF_INK = "#0E281A"

/**
 * The same STATUS meaning in Medusa's tag tones, for the admin's StatCard, Callout and Badge (which take a tone name).
 * A website order's stage: needs someone (amber), on its way through the shop (blue), finished (green), stopped (red),
 * closed and out of the way (grey).
 */
export const STATUS_TONE = { ok: "green", warn: "orange", bad: "red", info: "blue", off: "grey" } as const
export const STAGE_STATUS = { to_confirm: "warn", to_ship: "info", in_transit: "info", delivered: "ok", returned: "bad", cancelled: "off" } as const

/** The colour mixed into nothing: a tint that works on a light or a dark page. */
export const tint = (color: string, pct = 12) => `color-mix(in srgb, ${color} ${pct}%, transparent)`

/** A soft box in a colour: tinted background, a firmer edge. */
export const soft = (color: string, pct = 12): CSSProperties => ({ backgroundColor: tint(color, pct), borderColor: tint(color, pct * 3.5) })
/** A solid block in a colour with white words (a button). */
export const solid = (color: string): CSSProperties => ({ backgroundColor: color, color: "#fff" })
/** A small round dot. */
export const dot = (color: string, size = 8): CSSProperties => ({ width: size, height: size, borderRadius: 999, backgroundColor: color, flex: "none", display: "inline-block" })

/** The money word in a sale's parts ("cash", "bkash", "card", "due") to its colour; anything else is grey. */
export const payColor = (key: string | null | undefined) => (key && key in PAY ? PAY[key as PayKey] : STATUS.off)
