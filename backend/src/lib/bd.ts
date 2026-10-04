import crypto from "crypto"

/** Bangladeshi mobile numbers -> 01XXXXXXXXX (11 digits). Returns null when invalid. */
export function normalizeBdPhone(input?: string | null): string | null {
  if (!input) return null
  let d = String(input).replace(/[^\d]/g, "")
  // Bangla digits typed on a phone keyboard
  d = d || String(input).replace(/[০-৯]/g, (c) => String("০১২৩৪৫৬৭৮৯".indexOf(c))).replace(/[^\d]/g, "")
  if (d.startsWith("880")) d = d.slice(2)
  else if (d.startsWith("88")) d = d.slice(2)
  if (d.length === 10 && d.startsWith("1")) d = "0" + d
  return /^01[3-9]\d{8}$/.test(d) ? d : null
}

/** 01XXXXXXXXX -> 8801XXXXXXXXX (format most SMS gateways expect) */
export const toIntlBd = (phone: string) => "88" + phone

export const env = (key: string, fallback = "") => process.env[key] ?? fallback

export const storefrontUrl = () => env("STOREFRONT_URL", "http://localhost:8000").replace(/\/$/, "")
export const backendUrl = () => env("MEDUSA_BACKEND_URL", "http://localhost:9000").replace(/\/$/, "")
export const countryPath = () => env("STORE_COUNTRY", "bd")

/** Short signed token for links sent by SMS (order confirmation, cart recovery). */
export function signToken(value: string) {
  const secret = env("COOKIE_SECRET", "supersecret")
  return crypto.createHmac("sha256", secret).update(value).digest("base64url").slice(0, 16)
}
export const verifyToken = (value: string, token: string) => {
  const a = Buffer.from(signToken(value))
  const b = Buffer.from(String(token || ""))
  return a.length === b.length && crypto.timingSafeEqual(a, b)
}

export const sha256 = (s: string) => crypto.createHash("sha256").update(s).digest("hex")

/** Whole taka as ৳1,02,640. An amount that carries paisa (a percentage discount) keeps them: ৳544.05. */
export const taka = (n: number) => {
  const v = Math.round((Number(n) || 0) * 100) / 100
  return "৳" + v.toLocaleString("en-IN", Number.isInteger(v) ? {} : { minimumFractionDigits: 2, maximumFractionDigits: 2 })
}

/** SMS texts. Kept short: Bangla SMS segments are 70 characters. */
export const SMS = {
  otp: (code: string) => `KeenCares লগইন কোড: ${code}। ৫ মিনিট মেয়াদ। কাউকে জানাবেন না।`,
  orderPlaced: (d: { no: string | number; total: number; confirmUrl?: string }) =>
    `KeenCares: অর্ডার #${d.no} পেয়েছি, মোট ${taka(d.total)}।` +
    (d.confirmUrl ? ` নিশ্চিত করুন: ${d.confirmUrl}` : " শীঘ্রই কল করে নিশ্চিত করব।"),
  orderConfirmed: (no: string | number) => `KeenCares: অর্ডার #${no} নিশ্চিত হয়েছে। প্যাক করে কুরিয়ারে দেওয়া হবে।`,
  shipped: (d: { no: string | number; courier: string; tracking?: string; url?: string }) =>
    `KeenCares: অর্ডার #${d.no} ${d.courier}-এ পাঠানো হয়েছে।` +
    (d.tracking ? ` ট্র্যাকিং: ${d.tracking}` : "") +
    (d.url ? ` ${d.url}` : ""),
  delivered: (no: string | number) => `KeenCares: অর্ডার #${no} ডেলিভারি হয়েছে। ধন্যবাদ!`,
  cancelled: (no: string | number) => `KeenCares: অর্ডার #${no} বাতিল করা হয়েছে। প্রশ্ন থাকলে কল করুন।`,
  abandoned: (url: string) => `KeenCares: আপনার কার্টে পণ্য রয়ে গেছে। অর্ডার শেষ করুন: ${url}`,
  backInStock: (title: string, url: string) => `KeenCares: "${title.slice(0, 40)}" আবার স্টকে এসেছে। ${url}`,
  refill: (title: string, url: string) => `KeenCares: "${title.slice(0, 40)}" শেষের দিকে? আবার অর্ডার করুন: ${url}`,
  // to the owner when the day is closed; diff < 0 = the drawer was short
  dayClosed: (d: { sales: number; orders: number; profit: number; diff: number }) =>
    `KeenCares আজ: বিক্রি ${taka(d.sales)} (${d.orders}টি), লাভ ${taka(d.profit)}। ক্যাশ ${d.diff === 0 ? "ঠিক আছে" : `${taka(Math.abs(d.diff))} ${d.diff < 0 ? "কম" : "বেশি"}`}।`,
  ticket: (no: string) => `KeenCares: অভিযোগ/প্রশ্ন #${no} পেয়েছি। ৭২ ঘণ্টার মধ্যে জানাবো।`,
}

/** Midnight in Dhaka (UTC+6 all year, no daylight saving), `daysAgo` days back; 0 = the start of today. */
export function dhakaMidnight(daysAgo = 0) {
  const d = new Date(Date.now() + 6 * 3600_000)
  return new Date(Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate() - daysAgo) - 6 * 3600_000)
}
/** The calendar day in Dhaka that a moment falls on, as YYYY-MM-DD. */
export const dhakaDay = (at: string | Date) => new Date(new Date(at).getTime() + 6 * 3600_000).toISOString().slice(0, 10)
