/**
 * Dhaka city neighbourhoods a shopper types in "Area / Thana": when one is there and no district is chosen yet, the checkout picks
 * "Dhaka City" by itself (and says so, with a way to change it), so most Dhaka orders never open the district list.
 *
 * The names are the backend's `AREAS` in `lib/order-places.ts` (the Order map's thana matcher), WITHOUT the ones that also name a place
 * outside the city: a bare "Mirpur" (Kushtia), "Mohammadpur" (Magura), "Kotwali" and "Sadarghat" (every district or Chattogram),
 * "Chawkbazar" (Chattogram), "Cantonment" (Cumilla, Chattogram), "Islampur" (Jamalpur), "Shahjahanpur" (Bogura), and generic words such as
 * "section", "sector", "airport", "new market", "town hall", "ring road", "green road", "link road". A numbered "Mirpur 10" is Dhaka.
 * Pure, checked by `dhaka-areas.check.mts`.
 */
const NAMES = [
  "adabor", "adabar", "shekhertek", "আদাবর",
  "badda", "merul badda", "middle badda", "north badda", "south badda", "uttar badda", "notun bazar", "natun bazar", "vatara", "bhatara", "bashundhara", "basundhara", "nadda", "shahjadpur", "shahzadpur", "বাড্ডা", "বসুন্ধরা", "ভাটারা",
  "bangshal", "bongshal", "nayabazar", "naya bazar", "nawabpur", "siddique bazar", "বংশাল",
  "biman bandar", "kawla", "kaola",
  "mohakhali dohs", "manikdi", "matikata", "ecb chattar", "baridhara dohs",
  "dakshinkhan", "dakkhinkhan", "dokkhinkhan", "ashkona", "askona", "দক্ষিণখান",
  "darus salam", "darussalam", "gabtoli", "gabtali", "গাবতলী",
  "demra", "sarulia", "konapara", "ডেমরা",
  "dhanmondi", "jigatola", "zigatola", "jhigatola", "ধানমন্ডি",
  "gendaria", "dhupkhola", "গেন্ডারিয়া",
  "gulshan", "niketon", "niketan", "baridhara", "banani", "mohakhali", "korail", "গুলশান", "বনানী", "মহাখালী", "বারিধারা",
  "hazaribagh", "hazaribag", "hajaribag", "rayer bazar", "rayerbazar", "jafrabad", "হাজারীবাগ",
  "jatrabari", "shonir akhra", "dholpur", "matuail", "saidabad", "যাত্রাবাড়ী",
  "kadamtali", "kadamtoli", "rayerbag", "কদমতলী",
  "kafrul", "ibrahimpur", "kazipara", "shewrapara", "senpara", "kachukhet", "কাফরুল",
  "kalabagan", "panthapath", "lake circus", "kathalbagan", "hatirpool", "কলাবাগান",
  "kamrangirchar", "kamrangir char", "কামরাঙ্গীরচর",
  "khilgaon", "goran", "meradia", "খিলগাঁও",
  "khilkhet", "nikunja", "kuril", "joar sahara", "খিলক্ষেত", "নিকুঞ্জ",
  "patuatuli", "laxmibazar", "lakshmibazar", "tanti bazar", "shakhari bazar",
  "lalbagh", "azimpur", "palashi", "লালবাগ", "আজিমপুর",
  "mirpur 1", "mirpur 2", "mirpur 6", "mirpur 7", "mirpur 10", "mirpur 11", "mirpur 12", "mirpur 13", "mirpur 14", "mirpur dohs", "rupnagar", "pallabi", "পল্লবী",
  "mohammadpur housing", "lalmatia", "shyamoli", "shamoli", "japan garden", "tajmahal road", "nurjahan road", "asad gate", "asadgate", "bosila", "krishi market", "katasur", "শ্যামলী", "লালমাটিয়া",
  "motijheel", "dilkusha", "arambagh", "fakirapool", "fakirerpool", "মতিঝিল",
  "nilkhet", "elephant road", "science lab", "katabon",
  "paltan", "purana paltan", "naya paltan", "bijoynagar", "kakrail", "shantinagar", "shanti nagar", "পল্টন",
  "ramna", "moghbazar", "maghbazar", "mogbazar", "eskaton", "siddheshwari", "siddeshwari", "baily road", "malibagh", "mouchak", "segunbagicha", "bangla motor", "banglamotor", "রমনা", "মগবাজার", "মালিবাগ",
  "rampura", "banasree", "banasri", "banashree", "aftabnagar", "রামপুরা", "বনশ্রী",
  "sabujbagh", "basabo", "bashabo", "mugda", "madartek", "maniknagar", "manik nagar", "shantibagh", "সবুজবাগ", "বাসাবো", "মুগদা",
  "shah ali", "শাহ আলী",
  "shahbagh", "dhaka university", "paribagh", "শাহবাগ",
  "sher e bangla nagar", "agargaon", "sobhanbag", "manik mia avenue", "আগারগাঁও",
  "shyampur", "postogola", "jurain", "dholaipar", "শ্যামপুর",
  "sutrapur", "wari", "tikatuli", "gopibag", "narinda", "dayaganj", "dholaikhal", "সূত্রাপুর", "ওয়ারী",
  "tejgaon", "farmgate", "karwan bazar", "kawran bazar", "karwanbazar", "tejturi bazar", "tejkunipara", "nakhalpara", "monipuripara", "indira road", "rajabazar", "তেজগাঁও", "ফার্মগেট",
  "begunbari", "satrasta",
  "turag", "diabari", "ranavola", "তুরাগ",
  "uttar khan", "uttarkhan", "উত্তরখান",
  "uttara", "azampur", "abdullahpur", "উত্তরা",
]

const BN_DIGITS = "০১২৩৪৫৬৭৮৯"
const BN_WORDS: [RegExp, string][] = [[/মিরপুর/g, "mirpur"], [/গুলশান/g, "gulshan"], [/ধানমন্ডি/g, "dhanmondi"], [/উত্তরা/g, "uttara"], [/নিকুঞ্জ/g, "nikunja"]]
/** Lower case, Bangla digits as digits, "mirpur-10" / "mirpur10" as "mirpur 10", punctuation as spaces, padded (the backend's `areaText`). */
function areaText(s: string): string {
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

// longest first, so "merul badda" is the name shown rather than "badda"; whole words only (the padding)
const LOOKUP = NAMES.map((n) => ({ key: areaText(n), name: n })).sort((a, b) => b.key.length - a.key.length)

/** The Dhaka city neighbourhood the text names (as typed in the list), or null. A bare "Mirpur 1" is not "Mirpur 10": whole words. */
export function dhakaAreaIn(text?: string | null): string | null {
  if (!text) return null
  const t = areaText(text)
  return LOOKUP.find((l) => t.includes(l.key))?.name ?? null
}
