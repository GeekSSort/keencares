/** Bangladesh's 64 districts by division. "Dhaka City" = Inside Dhaka delivery; every other choice = Outside Dhaka. */
export const INSIDE_DHAKA = "Dhaka City"

export const DIVISIONS: { division: string; districts: string[] }[] = [
  { division: "Dhaka", districts: ["Dhaka (outside the city)", "Faridpur", "Gazipur", "Gopalganj", "Kishoreganj", "Madaripur", "Manikganj", "Munshiganj", "Narayanganj", "Narsingdi", "Rajbari", "Shariatpur", "Tangail"] },
  { division: "Chattogram", districts: ["Bandarban", "Brahmanbaria", "Chandpur", "Chattogram", "Cox's Bazar", "Cumilla", "Feni", "Khagrachhari", "Lakshmipur", "Noakhali", "Rangamati"] },
  { division: "Rajshahi", districts: ["Bogura", "Chapai Nawabganj", "Joypurhat", "Naogaon", "Natore", "Pabna", "Rajshahi", "Sirajganj"] },
  { division: "Khulna", districts: ["Bagerhat", "Chuadanga", "Jashore", "Jhenaidah", "Khulna", "Kushtia", "Magura", "Meherpur", "Narail", "Satkhira"] },
  { division: "Barishal", districts: ["Barguna", "Barishal", "Bhola", "Jhalokati", "Patuakhali", "Pirojpur"] },
  { division: "Sylhet", districts: ["Habiganj", "Moulvibazar", "Sunamganj", "Sylhet"] },
  { division: "Rangpur", districts: ["Dinajpur", "Gaibandha", "Kurigram", "Lalmonirhat", "Nilphamari", "Panchagarh", "Rangpur", "Thakurgaon"] },
  { division: "Mymensingh", districts: ["Jamalpur", "Mymensingh", "Netrokona", "Sherpur"] },
]

/** Bangla names for the picker. The English name is what is stored on the address, so only the label changes. */
const BN: Record<string, string> = {
  "Dhaka City": "ঢাকা সিটি (ঢাকার ভিতরে)", "Dhaka (outside the city)": "ঢাকা (সিটির বাইরে)",
  Dhaka: "ঢাকা", Faridpur: "ফরিদপুর", Gazipur: "গাজীপুর", Gopalganj: "গোপালগঞ্জ", Kishoreganj: "কিশোরগঞ্জ", Madaripur: "মাদারীপুর", Manikganj: "মানিকগঞ্জ", Munshiganj: "মুন্সীগঞ্জ", Narayanganj: "নারায়ণগঞ্জ", Narsingdi: "নরসিংদী", Rajbari: "রাজবাড়ী", Shariatpur: "শরীয়তপুর", Tangail: "টাঙ্গাইল",
  Bandarban: "বান্দরবান", Brahmanbaria: "ব্রাহ্মণবাড়িয়া", Chandpur: "চাঁদপুর", Chattogram: "চট্টগ্রাম", "Cox's Bazar": "কক্সবাজার", Cumilla: "কুমিল্লা", Feni: "ফেনী", Khagrachhari: "খাগড়াছড়ি", Lakshmipur: "লক্ষ্মীপুর", Noakhali: "নোয়াখালী", Rangamati: "রাঙ্গামাটি",
  Bogura: "বগুড়া", "Chapai Nawabganj": "চাঁপাইনবাবগঞ্জ", Joypurhat: "জয়পুরহাট", Naogaon: "নওগাঁ", Natore: "নাটোর", Pabna: "পাবনা", Rajshahi: "রাজশাহী", Sirajganj: "সিরাজগঞ্জ",
  Bagerhat: "বাগেরহাট", Chuadanga: "চুয়াডাঙ্গা", Jashore: "যশোর", Jhenaidah: "ঝিনাইদহ", Khulna: "খুলনা", Kushtia: "কুষ্টিয়া", Magura: "মাগুরা", Meherpur: "মেহেরপুর", Narail: "নড়াইল", Satkhira: "সাতক্ষীরা",
  Barguna: "বরগুনা", Barishal: "বরিশাল", Bhola: "ভোলা", Jhalokati: "ঝালকাঠি", Patuakhali: "পটুয়াখালী", Pirojpur: "পিরোজপুর",
  Habiganj: "হবিগঞ্জ", Moulvibazar: "মৌলভীবাজার", Sunamganj: "সুনামগঞ্জ", Sylhet: "সিলেট",
  Dinajpur: "দিনাজপুর", Gaibandha: "গাইবান্ধা", Kurigram: "কুড়িগ্রাম", Lalmonirhat: "লালমনিরহাট", Nilphamari: "নীলফামারী", Panchagarh: "পঞ্চগড়", Rangpur: "রংপুর", Thakurgaon: "ঠাকুরগাঁও",
  Jamalpur: "জামালপুর", Mymensingh: "ময়মনসিংহ", Netrokona: "নেত্রকোনা", Sherpur: "শেরপুর",
}
/** What the shopper reads for a district or division; an unknown name (an old address) is shown as it is. */
export const placeLabel = (name: string, lang: "en" | "bn") =>
  lang === "bn" ? BN[name] || name : name === INSIDE_DHAKA ? "Dhaka City (inside Dhaka)" : name

export const divisionOf = (district: string) =>
  district === INSIDE_DHAKA ? "Dhaka" : DIVISIONS.find((d) => d.districts.includes(district))?.division || ""

export const isInsideDhaka = (district: string) => district === INSIDE_DHAKA

/** Spellings people type instead of the official name, and places just outside the city that still belong to Dhaka district.
 * Deliberately NOT matched, because the same word names places in several districts:
 *   bare "Dhaka" (city or district?), "Nawabganj" (Chapai district or Dhaka thana), "Mirpur",
 *   "Kaliganj" (4 districts), "Sadar", "Kotwali" (every district has one), "Uttara", "Dhanmondi". */
const MENTIONS: Record<string, string[]> = {
  [INSIDE_DHAKA]: ["dhaka city", "ঢাকা সিটি"],
  "Dhaka (outside the city)": ["savar", "ashulia", "dhamrai", "dohar", "keraniganj"],
  Cumilla: ["comilla"],
  Chattogram: ["chittagong"],
  Jashore: ["jessore"],
  Bogura: ["bogra"],
  Barishal: ["barisal"],
  "Cox's Bazar": ["coxs bazar", "cox bazar", "coxbazar", "coxsbazar"],
  Gazipur: ["tongi"],
  Narayanganj: ["narayangonj"],
  Sirajganj: ["sirajgonj"],
  Narsingdi: ["narsindi"],
}

/** Every spelling we search for. When several match, the earliest one in the text wins; a longer spelling beats a shorter one at the same spot. */
const MENTION_MATCHERS: ((text: string) => [number, number, string] | null)[] = (() => {
  const pairs: [string, string][] = []
  for (const d of DIVISIONS.flatMap((x) => x.districts)) {
    pairs.push([d.toLowerCase(), d])
    pairs.push([BN[d], d])
  }
  for (const [district, spellings] of Object.entries(MENTIONS)) for (const s of spellings) pairs.push([s.toLowerCase(), district])
  return pairs.map(([spelling, district]) => {
    const re = /^[\w\s'-]+$/.test(spelling) ? new RegExp(`\\b${spelling.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\b`) : null
    return (text: string): [number, number, string] | null => {
      const at = re ? (text.match(re)?.index ?? -1) : text.indexOf(spelling)
      return at < 0 ? null : [at, spelling.length, district]
    }
  })
})()

/**
 * Location detect: reads the area and address the shopper typed and returns every district it
 * mentions, in order of appearance — English or Bangla spelling, common variants included.
 * Bangladesh reuses names (Sherpur is a district and a Bogura thana), so callers get the whole
 * list and decide: a mention that matches the picked district counts as agreement.
 */
export function detectDistricts(text?: string): string[] {
  if (!text) return []
  const t = text.toLowerCase().replace(/[’‘]/g, "'")
  const hits: [number, number, string][] = []
  for (const match of MENTION_MATCHERS) {
    const m = match(t)
    if (m) hits.push(m)
  }
  hits.sort((a, b) => a[0] - b[0] || b[1] - a[1])
  const seen = new Set<string>()
  const out: string[] = []
  for (const h of hits) {
    if (!seen.has(h[2])) {
      seen.add(h[2])
      out.push(h[2])
    }
  }
  return out
}

/** The first district the text mentions, or null. */
export const detectDistrict = (text?: string): string | null => detectDistricts(text)[0] ?? null

export function normalizeBdPhone(input?: string | null): string | null {
  if (!input) return null
  let d = String(input).replace(/[০-৯]/g, (c) => String("০১২৩৪৫৬৭৮৯".indexOf(c))).replace(/\D/g, "")
  if (d.startsWith("880")) d = d.slice(2)
  else if (d.startsWith("88")) d = d.slice(2)
  if (d.length === 10 && d.startsWith("1")) d = "0" + d
  return /^01[3-9]\d{8}$/.test(d) ? d : null
}
