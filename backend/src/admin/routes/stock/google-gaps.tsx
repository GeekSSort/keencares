import { MagnifyingGlass } from "@medusajs/icons"
import { Callout } from "../../components/visual"
import { T, useT } from "../../lib/lang"

/** The server's gaps (`lib/google-ready.ts`) in plain words: what to change on the product. */
const WORDS: Record<string, [string, string]> = {
  twice: ["Listed twice: hide or merge one", "দুইবার আছে: একটি লুকান"],
  brand: ["No brand", "ব্র্যান্ড নেই"],
  name_long: ["Name too long", "নাম বেশি লম্বা"],
  name_untidy: ["Name has extra spaces or a |", "নামে বাড়তি ফাঁকা জায়গা বা | আছে"],
  text_short: ["Description too short", "বিবরণ খুব ছোট"],
  text_leftovers: ["Description has keyword leftovers", "বিবরণে বাড়তি কীওয়ার্ড রয়ে গেছে"],
}

/** Under a product's name while the "Not ready for Google" filter is on. The pencil beside the name opens the form that fixes them. */
export function GoogleGaps({ gaps }: { gaps: string[] }) {
  const t = useT()
  if (!gaps?.length) return null
  return <p className="txt-compact-xsmall mt-0.5 text-ui-tag-orange-text">{gaps.map((g) => (WORDS[g] ? t(...WORDS[g]) : g)).join(" · ")}</p>
}

export function GoogleSummary({ ready, total }: { ready: number; total: number }) {
  const t = useT()
  const share = total ? Math.floor((ready / total) * 100) : 0
  return (
    <div className="px-6 py-3 max-md:px-4">
      <Callout tone={share >= 80 ? "green" : "orange"} icon={<MagnifyingGlass />} title={t(`${ready} of ${total} products are ready for Google (${share}%). Aim for 80%.`, `${total}টির মধ্যে ${ready}টি পণ্য গুগলের জন্য তৈরি (${share}%)। লক্ষ্য 80%।`)}>
        <T en="Ready means a brand, a short clean name and a real description, listed once. Tap a product's name to fix it." bn="তৈরি মানে ব্র্যান্ড, ছোট পরিষ্কার নাম ও আসল বিবরণ আছে, আর পণ্যটি একবারই আছে। ঠিক করতে পণ্যের নামে চাপুন।" />{" "}
        <a href="/admin/kc/stock/google" className="inline-block text-ui-fg-interactive underline underline-offset-2 max-md:py-2"><T en="Download the whole list (Excel, CSV)" bn="পুরো তালিকা ডাউনলোড করুন (Excel, CSV)" /></a>
      </Callout>
    </div>
  )
}
