/**
 * Where an order went, for the Order map (lib/order-map.ts): its district, and for Dhaka city its thana.
 *
 * The checkout stores the district in `shipping_address.city` (storefront `lib/util/bd-districts.ts`: the 64 districts, with
 * "Dhaka City" for inside Dhaka and "Dhaka (outside the city)"), and the area the customer typed in `address_2` ("Mirpur 10",
 * "dhanmondi 27", "মিরপুর"). The district names here are the map's (`admin/routes/order-map/districts.json`, from geoBoundaries,
 * renamed to the checkout's spelling); the thanas are the 41 Dhaka city thanas of `dhaka-thanas.json`. Typed areas are matched
 * to a thana by a list of common neighbourhood names (below); where a neighbourhood sits on a thana border the nearer or
 * larger part was chosen, so a few orders can land in the thana next door. Pure, checked by __tests__/order-places.unit.spec.ts.
 */

export const DISTRICTS = [
  "Bagerhat", "Bandarban", "Barguna", "Barishal", "Bhola", "Bogura", "Brahmanbaria", "Chandpur", "Chapai Nawabganj", "Chattogram",
  "Chuadanga", "Cox's Bazar", "Cumilla", "Dhaka", "Dinajpur", "Faridpur", "Feni", "Gaibandha", "Gazipur", "Gopalganj", "Habiganj",
  "Jamalpur", "Jashore", "Jhalokati", "Jhenaidah", "Joypurhat", "Khagrachhari", "Khulna", "Kishoreganj", "Kurigram", "Kushtia",
  "Lakshmipur", "Lalmonirhat", "Madaripur", "Magura", "Manikganj", "Meherpur", "Moulvibazar", "Munshiganj", "Mymensingh", "Naogaon",
  "Narail", "Narayanganj", "Narsingdi", "Natore", "Netrokona", "Nilphamari", "Noakhali", "Pabna", "Panchagarh", "Patuakhali",
  "Pirojpur", "Rajbari", "Rajshahi", "Rangamati", "Rangpur", "Satkhira", "Shariatpur", "Sherpur", "Sirajganj", "Sunamganj",
  "Sylhet", "Tangail", "Thakurgaon",
] as const

/** Older or other spellings of a district, as an address may carry them. */
const DISTRICT_ALIASES: Record<string, string> = {
  barisal: "Barishal", bogra: "Bogura", brahamanbaria: "Brahmanbaria", chittagong: "Chattogram", chattagram: "Chattogram",
  comilla: "Cumilla", jessore: "Jashore", maulvibazar: "Moulvibazar", "moulvi bazar": "Moulvibazar", netrakona: "Netrokona",
  nawabganj: "Chapai Nawabganj", chapainawabganj: "Chapai Nawabganj", "chapai nawabganj": "Chapai Nawabganj", khagrachari: "Khagrachhari",
  sirajgonj: "Sirajganj", jhalakathi: "Jhalokati", "coxs bazar": "Cox's Bazar", "cox bazar": "Cox's Bazar", laxmipur: "Lakshmipur",
}
const DISTRICT_KEY = new Map<string, string>(DISTRICTS.map((d) => [d.toLowerCase(), d]))

export type Place = { district: string | null; inside_dhaka: boolean }

/** The map district of an address's `city`; null when it is empty or not a district (an old free-typed address). */
export function placeOf(city: string | null | undefined): Place {
  const raw = (city || "").trim()
  if (!raw) return { district: null, inside_dhaka: false }
  if (raw === "Dhaka City") return { district: "Dhaka", inside_dhaka: true }
  const key = raw.toLowerCase().replace(/\(.*?\)/g, "").replace(/['’]/g, "").replace(/\s+/g, " ").trim()
  const name = DISTRICT_KEY.get(key) || DISTRICT_ALIASES[key] || DISTRICT_KEY.get(key.replace(/ district$/, "")) || null
  return { district: name, inside_dhaka: false }
}

export const THANAS = [
  "Adabor", "Badda", "Bangshal", "Biman Bandar", "Cantonment", "Chak Bazar", "Dakshinkhan", "Darus Salam", "Demra", "Dhanmondi",
  "Gendaria", "Gulshan", "Hazaribagh", "Jatrabari", "Kadamtali", "Kafrul", "Kalabagan", "Kamrangir Char", "Khilgaon", "Khilkhet",
  "Kotwali", "Lalbagh", "Mirpur", "Mohammadpur", "Motijheel", "New Market", "Pallabi", "Paltan", "Ramna", "Rampura", "Sabujbagh",
  "Shah Ali", "Shahbagh", "Sher-e-bangla Nagar", "Shyampur", "Sutrapur", "Tejgaon", "Tejgaon Ind. Area", "Turag", "Uttar Khan", "Uttara",
] as const
export type Thana = (typeof THANAS)[number]

/** Neighbourhood names people type, by the thana they sit in (lower case, English and Bangla; numbers are matched as digits). */
const AREAS: Record<Thana, string[]> = {
  Adabor: ["adabor", "adabar", "shekhertek", "sekhertek", "আদাবর"],
  Badda: ["badda", "merul badda", "middle badda", "north badda", "south badda", "uttar badda", "link road", "notun bazar", "natun bazar", "vatara", "bhatara", "bashundhara", "basundhara", "bashundhara r a", "nadda", "shahjadpur", "shahzadpur", "বাড্ডা", "বসুন্ধরা", "ভাটারা"],
  Bangshal: ["bangshal", "bongshal", "nayabazar", "naya bazar", "nawabpur", "siddique bazar", "বংশাল"],
  "Biman Bandar": ["airport", "biman bandar", "kawla", "kaola", "বিমানবন্দর"],
  Cantonment: ["cantonment", "dhaka cantonment", "mohakhali dohs", "manikdi", "matikata", "ecb", "ecb chattar", "baridhara dohs", "ক্যান্টনমেন্ট"],
  "Chak Bazar": ["chawkbazar", "chakbazar", "chowkbazar", "chawk bazar", "chak bazar", "চকবাজার"],
  Dakshinkhan: ["dakshinkhan", "dakkhinkhan", "dokkhinkhan", "ashkona", "askona", "faydabad", "দক্ষিণখান"],
  "Darus Salam": ["darus salam", "darussalam", "gabtoli", "gabtali", "গাবতলী", "দারুস সালাম"],
  Demra: ["demra", "sarulia", "konapara", "staff quarter", "ডেমরা"],
  Dhanmondi: ["dhanmondi", "dhanmondi 27", "dhanmondi 32", "jigatola", "zigatola", "jhigatola", "shankar", "sankar", "green road", "ধানমন্ডি"],
  Gendaria: ["gendaria", "faridabad", "dhupkhola", "গেন্ডারিয়া"],
  Gulshan: ["gulshan", "gulshan 1", "gulshan 2", "niketon", "niketan", "baridhara", "banani", "mohakhali", "korail", "gulshan model town", "গুলশান", "বনানী", "মহাখালী", "বারিধারা"],
  Hazaribagh: ["hazaribagh", "hazaribag", "hajaribag", "rayer bazar", "rayerbazar", "jafrabad", "হাজারীবাগ"],
  Jatrabari: ["jatrabari", "jatrabari chowrasta", "shonir akhra", "dholpur", "dhalpur", "kajla", "matuail", "donia", "saidabad", "যাত্রাবাড়ী"],
  Kadamtali: ["kadamtali", "kadamtoli", "muradpur", "rayerbag", "কদমতলী"],
  Kafrul: ["kafrul", "ibrahimpur", "kazipara", "shewrapara", "senpara", "kachukhet", "mirpur 13", "mirpur 14", "কাফরুল"],
  Kalabagan: ["kalabagan", "panthapath", "lake circus", "kathalbagan", "hatirpool", "কলাবাগান"],
  "Kamrangir Char": ["kamrangirchar", "kamrangir char", "কামরাঙ্গীরচর"],
  Khilgaon: ["khilgaon", "khilgaon taltola", "goran", "meradia", "malibagh chowdhurypara", "খিলগাঁও"],
  Khilkhet: ["khilkhet", "nikunja", "nikunja 1", "nikunja 2", "kuril", "joar sahara", "namapara", "lake city", "খিলক্ষেত", "নিকুঞ্জ"],
  Kotwali: ["kotwali", "sadarghat", "islampur", "patuatuli", "laxmibazar", "lakshmibazar", "tanti bazar", "shakhari bazar", "কোতোয়ালী", "সদরঘাট"],
  Lalbagh: ["lalbagh", "azimpur", "palashi", "shahidnagar", "islambagh", "posta", "লালবাগ", "আজিমপুর"],
  Mirpur: ["mirpur", "mirpur 2", "mirpur 10", "section", "rupnagar", "paikpara", "ahmed nagar", "ahmednagar", "monipur", "মিরপুর"],
  Mohammadpur: ["mohammadpur", "mohammadpur housing", "lalmatia", "shyamoli", "shamoli", "ring road", "japan garden", "tajmahal road", "nurjahan road", "asad gate", "asadgate", "bosila", "krishi market", "katasur", "town hall", "মোহাম্মদপুর", "শ্যামলী", "লালমাটিয়া"],
  Motijheel: ["motijheel", "dilkusha", "arambagh", "fakirapool", "fakirerpool", "kamalapur", "shahjahanpur", "মতিঝিল"],
  "New Market": ["new market", "newmarket", "nilkhet", "elephant road", "science lab", "katabon", "নিউ মার্কেট"],
  Pallabi: ["pallabi", "mirpur 6", "mirpur 7", "mirpur 11", "mirpur 12", "mirpur dohs", "kalshi", "পল্লবী"],
  Paltan: ["paltan", "purana paltan", "naya paltan", "bijoynagar", "kakrail", "shantinagar", "shanti nagar", "পল্টন"],
  Ramna: ["ramna", "moghbazar", "maghbazar", "mogbazar", "eskaton", "siddheshwari", "siddeshwari", "baily road", "malibagh", "mouchak", "segunbagicha", "bangla motor", "banglamotor", "রমনা", "মগবাজার", "মালিবাগ"],
  Rampura: ["rampura", "west rampura", "east rampura", "banasree", "banasri", "banashree", "ulon", "aftabnagar", "রামপুরা", "বনশ্রী"],
  Sabujbagh: ["sabujbagh", "basabo", "bashabo", "mugda", "south mugda", "madartek", "manik nagar", "maniknagar", "shantibagh", "সবুজবাগ", "বাসাবো", "মুগদা"],
  "Shah Ali": ["shah ali", "mirpur 1", "mazar road", "শাহ আলী"],
  Shahbagh: ["shahbagh", "dhaka university", "paribagh", "শাহবাগ"],
  "Sher-e-bangla Nagar": ["sher e bangla nagar", "sher-e-bangla nagar", "agargaon", "sobhanbag", "manik mia avenue", "আগারগাঁও"],
  Shyampur: ["shyampur", "shampur", "postogola", "jurain", "dholaipar", "শ্যামপুর"],
  Sutrapur: ["sutrapur", "wari", "tikatuli", "gopibag", "narinda", "dayaganj", "dholaikhal", "সূত্রাপুর", "ওয়ারী"],
  Tejgaon: ["tejgaon", "farmgate", "karwan bazar", "kawran bazar", "karwanbazar", "tejturi bazar", "tejkunipara", "nakhalpara", "monipuripara", "indira road", "rajabazar", "তেজগাঁও", "ফার্মগেট"],
  "Tejgaon Ind. Area": ["tejgaon industrial", "tejgaon industrial area", "tejgaon i a", "begunbari", "nabisco", "satrasta", "love road"],
  Turag: ["turag", "diabari", "dhour", "kamarpara", "ranavola", "bamnartek", "তুরাগ"],
  "Uttar Khan": ["uttar khan", "uttarkhan", "mainartek", "chanpara", "উত্তরখান"],
  Uttara: ["uttara", "sector", "house building", "azampur", "abdullahpur", "jasimuddin", "rajlakshmi", "উত্তরা"],
}

const BN_DIGITS = "০১২৩৪৫৬৭৮৯"
/** Bangla words that are followed by a number ("মিরপুর ১০", "গুলশান ২"), turned into the English name the numbered entries use. */
const BN_WORDS: [RegExp, string][] = [[/মিরপুর/g, "mirpur"], [/গুলশান/g, "gulshan"], [/ধানমন্ডি/g, "dhanmondi"], [/উত্তরা/g, "uttara"], [/নিকুঞ্জ/g, "nikunja"], [/সেক্টর/g, "sector"]]
/** Lower case, Bangla digits as digits, "mirpur-10" / "mirpur10" as "mirpur 10", punctuation as spaces, padded with spaces. */
export function areaText(s: string): string {
  let t = s.toLowerCase()
  for (const [bn, en] of BN_WORDS) t = t.replace(bn, ` ${en} `)
  t = t
    .replace(/[০-৯]/g, (d) => String(BN_DIGITS.indexOf(d)))
    .replace(/([a-z])(\d)/g, "$1 $2")
    .replace(/[^\p{L}\p{M}\d]+/gu, " ")
    .replace(/\s+/g, " ")
    .trim()
  return ` ${t} `
}

// the longest name first, so "mirpur 10" wins over "mirpur" and "merul badda" over "badda"
const LOOKUP: { key: string; thana: Thana }[] = (Object.entries(AREAS) as [Thana, string[]][])
  .flatMap(([thana, names]) => names.map((n) => ({ key: areaText(n), thana })))
  .sort((a, b) => b.key.length - a.key.length)

/** The Dhaka city thana a typed area (and the address line) point at, or null when nothing known is mentioned. */
export function thanaOf(area: string | null | undefined, address?: string | null): Thana | null {
  for (const text of [area, address]) {
    if (!text) continue
    const t = areaText(text)
    const hit = LOOKUP.find((l) => t.includes(l.key))
    if (hit) return hit.thana
  }
  return null
}
