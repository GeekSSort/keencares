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

export const divisionOf = (district: string) =>
  district === INSIDE_DHAKA ? "Dhaka" : DIVISIONS.find((d) => d.districts.includes(district))?.division || ""

export const isInsideDhaka = (district: string) => district === INSIDE_DHAKA

export function normalizeBdPhone(input?: string | null): string | null {
  if (!input) return null
  let d = String(input).replace(/[০-৯]/g, (c) => String("০১২৩৪৫৬৭৮৯".indexOf(c))).replace(/\D/g, "")
  if (d.startsWith("880")) d = d.slice(2)
  else if (d.startsWith("88")) d = d.slice(2)
  if (d.length === 10 && d.startsWith("1")) d = "0" + d
  return /^01[3-9]\d{8}$/.test(d) ? d : null
}
