/**
 * The places a banner can go, in plain words, and the drawing of the home page the Banners screen uses to choose one.
 * The keys are the API's list (`BANNER_SLOTS` in api/admin/kc/banners/validators.ts; __tests__/banner-places.unit.spec.ts fails if they differ).
 *
 * `PAGE_MAP` is the home page from top to bottom as the storefront builds it (app/[countryCode]/(main)/page.tsx): grey blocks are parts of the
 * page that are not banners (only there to show where the spots are), `spot` blocks are the places a banner can take.
 */
export const ALL_PLACES = [
  "after_hero", "after_best_sellers", "after_why", "after_categories", "after_reviews", "after_trending", "after_shelves",
  "after_order_story", "after_new_arrivals", "after_faq", "after_blog",
  "strip", "deals", "brands", "offers", "concerns", "app", "pill", "slide", "hero",
] as const
export type Place = (typeof ALL_PLACES)[number]

export type Words = { en: string; bn: string }
export type Spot = {
  name: Words
  /** one plain sentence: what it looks like on the page */
  what: Words
  /** how many pictures the place takes */
  count: Words
  /** the size to make the picture, in pixels; null = no picture (the menu pill is words only) */
  size: { w: number; h: number } | null
  /** a separate phone picture is offered only where the place shows a wide poster */
  phone: boolean
}

const wide = { w: 1600, h: 400 }
export const SPOTS: Record<Exclude<Place, "after_trending" | "after_new_arrivals" | "after_reviews" | "after_order_story">, Spot> = {
  hero: { name: { en: "The whole big slider (full pictures)", bn: "পুরো বড় স্লাইডার (পূর্ণ ছবি)" }, what: { en: "Your finished pictures fill the whole big slider at the top, edge to edge, and take turns. Nothing is drawn on top, so put your words and button in the picture. When one is on, the shop's own slides are not shown.", bn: "আপনার তৈরি ছবি ওপরের বড় স্লাইডার জুড়ে পুরোটা দেখায় এবং পালা করে বদলায়। ছবির ওপর কিছু আঁকা হয় না, তাই লেখা ও বোতাম ছবির ভেতরেই দিন। একটি চালু থাকলে দোকানের নিজের স্লাইড দেখায় না।" }, count: { en: "Up to 6", bn: "৬টি পর্যন্ত" }, size: { w: 1600, h: 600 }, phone: true },
  slide: { name: { en: "Slide in the big slider", bn: "বড় স্লাইডারের একটি স্লাইড" }, what: { en: "An extra slide with your own picture, headline and button. It takes turns with the shop's own slides.", bn: "আপনার নিজের ছবি, শিরোনাম ও বোতামসহ একটি বাড়তি স্লাইড। দোকানের নিজের স্লাইডের সঙ্গে পালা করে দেখায়।" }, count: { en: "Up to 6", bn: "৬টি পর্যন্ত" }, size: { w: 1040, h: 1008 }, phone: false },
  after_hero: { name: { en: "Big poster under the slider", bn: "স্লাইডারের নিচে বড় পোস্টার" }, what: { en: "A wide poster right under the big slider. Up to 5 take turns.", bn: "বড় স্লাইডারের ঠিক নিচে চওড়া পোস্টার। ৫টি পর্যন্ত পালা করে দেখায়।" }, count: { en: "Up to 5", bn: "৫টি পর্যন্ত" }, size: wide, phone: true },
  strip: { name: { en: "Thin strip", bn: "পাতলা স্ট্রিপ" }, what: { en: "A thin line of picture under the posters, good for a short message.", bn: "পোস্টারের নিচে পাতলা ছবির লাইন, ছোট বার্তার জন্য ভালো।" }, count: { en: "1", bn: "১টি" }, size: { w: 1600, h: 160 }, phone: false },
  deals: { name: { en: "Deals", bn: "ডিল" }, what: { en: "Four squares side by side with the heading “Deals you cannot miss”.", bn: "“এই অফারগুলো মিস করবেন না” শিরোনামসহ পাশাপাশি চারটি চতুর্ভুজ।" }, count: { en: "Up to 4", bn: "৪টি পর্যন্ত" }, size: { w: 800, h: 800 }, phone: false },
  after_categories: { name: { en: "Under Shop by category", bn: "ক্যাটাগরির নিচে" }, what: { en: "A wide poster under the category cards.", bn: "ক্যাটাগরি কার্ডের নিচে চওড়া পোস্টার।" }, count: { en: "Any number", bn: "যত খুশি" }, size: wide, phone: true },
  after_best_sellers: { name: { en: "Under Top products", bn: "টপ প্রোডাক্টসের নিচে" }, what: { en: "A wide poster under the Trending, New and Best sellers block.", bn: "ট্রেন্ডিং, নতুন ও বেস্ট সেলার অংশের নিচে চওড়া পোস্টার।" }, count: { en: "Any number", bn: "যত খুশি" }, size: wide, phone: true },
  brands: { name: { en: "Brand posters", bn: "ব্র্যান্ড পোস্টার" }, what: { en: "Wide posters with the heading “Top brands and offers”.", bn: "“সেরা ব্র্যান্ড ও অফার” শিরোনামসহ চওড়া পোস্টার।" }, count: { en: "3 or 6", bn: "৩টি বা ৬টি" }, size: { w: 1200, h: 520 }, phone: true },
  offers: { name: { en: "Limited-time offers", bn: "সীমিত সময়ের অফার" }, what: { en: "Four squares in a block with the heading “Limited time offers”.", bn: "“সীমিত সময়ের অফার” শিরোনামসহ চারটি চতুর্ভুজ।" }, count: { en: "Up to 4", bn: "৪টি পর্যন্ত" }, size: { w: 800, h: 800 }, phone: false },
  after_shelves: { name: { en: "Under the category shelves", bn: "ক্যাটাগরি শেলফের নিচে" }, what: { en: "A wide poster under the Supplements, Beauty and other product shelves.", bn: "সাপ্লিমেন্ট, বিউটি ইত্যাদি পণ্যের সারির নিচে চওড়া পোস্টার।" }, count: { en: "Any number", bn: "যত খুশি" }, size: wide, phone: true },
  concerns: { name: { en: "Shop by concern", bn: "সমস্যা অনুযায়ী কিনুন" }, what: { en: "Small square tiles, one for each health concern (hair fall, acne, sleep…).", bn: "ছোট চতুর্ভুজ টাইল, প্রতিটি একটি সমস্যার জন্য (চুল পড়া, ব্রণ, ঘুম…)।" }, count: { en: "6 to 8", bn: "৬ থেকে ৮টি" }, size: { w: 600, h: 600 }, phone: false },
  after_why: { name: { en: "Under Why KeenCares", bn: "“কেন কিনকেয়ার্স” এর নিচে" }, what: { en: "A wide poster under the Why KeenCares block.", bn: "“কেন কিনকেয়ার্স” অংশের নিচে চওড়া পোস্টার।" }, count: { en: "Any number", bn: "যত খুশি" }, size: wide, phone: true },
  after_faq: { name: { en: "Under Quick answers", bn: "দ্রুত উত্তরের নিচে" }, what: { en: "A wide poster under the Quick answers block.", bn: "দ্রুত উত্তর অংশের নিচে চওড়া পোস্টার।" }, count: { en: "Any number", bn: "যত খুশি" }, size: wide, phone: true },
  after_blog: { name: { en: "Bottom of the page", bn: "পেজের একদম নিচে" }, what: { en: "A wide poster at the very bottom, above the footer.", bn: "ফুটারের ঠিক ওপরে, পেজের একদম নিচে চওড়া পোস্টার।" }, count: { en: "Any number", bn: "যত খুশি" }, size: wide, phone: true },
  app: { name: { en: "Phone app slider", bn: "ফোন অ্যাপের স্লাইডার" }, what: { en: "Only inside the phone app: its own slider at the top.", bn: "শুধু ফোন অ্যাপে: ওপরের নিজস্ব স্লাইডার।" }, count: { en: "Up to 5", bn: "৫টি পর্যন্ত" }, size: { w: 800, h: 400 }, phone: false },
  pill: { name: { en: "Menu pill", bn: "মেনু পিল" }, what: { en: "A coloured word in the shop menu, like “Winter”. Words only, no picture.", bn: "দোকানের মেনুতে রঙিন একটি শব্দ, যেমন “Winter”। শুধু লেখা, ছবি নেই।" }, count: { en: "Up to 3", bn: "৩টি পর্যন্ত" }, size: null, phone: false },
}
type Drawn = keyof typeof SPOTS

/** Three places that sit at the same spot on the page (right under the Top products block) show as that one spot; the other two are not on the home page now. */
const ALIAS: Partial<Record<Place, Drawn>> = { after_trending: "after_best_sellers", after_new_arrivals: "after_best_sellers" }
/** Not on the home page any more (the order story and the review highlights were taken off it): a banner here shows nowhere. */
export const OFF_HOME: Place[] = ["after_reviews", "after_order_story"]
/** Not on the home page at all: the phone app and the menu. They are chosen apart from the drawing. */
export const OTHER_PLACES: Drawn[] = ["app", "pill"]

/** The spot a place is drawn as, or null when it is not on the home page now. */
export const drawnAs = (place: Place): Drawn | null => (OFF_HOME.includes(place) ? null : ((ALIAS[place] ?? place) as Drawn))
/** A place's plain name for lists (a place that is not on the page any more says so). */
export const placeName = (place: Place, lang: "en" | "bn" = "en"): string => {
  const d = drawnAs(place)
  return d ? SPOTS[d].name[lang] : lang === "bn" ? "হোম পেজে আর নেই" : "Not on the home page any more"
}
/** The picture size a place wants; anything not listed is the wide poster. */
export const sizeOf = (place: Place): { w: number; h: number } => {
  const d = drawnAs(place)
  return (d && SPOTS[d].size) || { w: 1600, h: 400 }
}
/** Does the place offer a separate phone picture? */
export const hasPhonePicture = (place: Place): boolean => {
  const d = drawnAs(place)
  return !!d && SPOTS[d].phone
}

export type MapBlock =
  | { kind: "section"; label: Words; h: number }
  | { kind: "spot"; place: Drawn }
/** The home page from top to bottom. Sections only show where the spots are; spots are what a banner can take. */
export const PAGE_MAP: MapBlock[] = [
  { kind: "section", label: { en: "Menu", bn: "মেনু" }, h: 14 },
  { kind: "spot", place: "hero" },
  { kind: "spot", place: "slide" },
  { kind: "spot", place: "after_hero" },
  { kind: "spot", place: "strip" },
  { kind: "spot", place: "deals" },
  { kind: "section", label: { en: "Shop by category", bn: "ক্যাটাগরি" }, h: 24 },
  { kind: "spot", place: "after_categories" },
  { kind: "section", label: { en: "Top products", bn: "টপ প্রোডাক্টস" }, h: 28 },
  { kind: "spot", place: "after_best_sellers" },
  { kind: "section", label: { en: "All products", bn: "সব পণ্য" }, h: 24 },
  { kind: "spot", place: "brands" },
  { kind: "spot", place: "offers" },
  { kind: "section", label: { en: "Category shelves", bn: "ক্যাটাগরি শেলফ" }, h: 30 },
  { kind: "spot", place: "after_shelves" },
  { kind: "spot", place: "concerns" },
  { kind: "section", label: { en: "Why KeenCares", bn: "কেন কিনকেয়ার্স" }, h: 18 },
  { kind: "spot", place: "after_why" },
  { kind: "section", label: { en: "Quick answers", bn: "দ্রুত উত্তর" }, h: 18 },
  { kind: "spot", place: "after_faq" },
  { kind: "section", label: { en: "Blog", bn: "ব্লগ" }, h: 18 },
  { kind: "spot", place: "after_blog" },
  { kind: "section", label: { en: "Footer", bn: "ফুটার" }, h: 16 },
]
