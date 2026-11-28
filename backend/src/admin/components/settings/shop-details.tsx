import { Button, Container, Input, Label, Text, Textarea, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useDraft } from "../../lib/drafts"
import { T, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"

export type Details = Record<string, string>
export type DetailGroup = "contact" | "hours" | "location" | "social" | "words"
// key, English label, Bangla label, an example shown grey, long text
type Box = [string, string, string, string, boolean?]

const KEEP: [string, string] = ["Leave a box empty to keep what the shop shows now.", "ঘর খালি রাখলে দোকানে এখন যা আছে তা-ই থাকবে।"]
const GROUPS: Record<DetailGroup, { note: [string, string]; boxes: Box[] }> = {
  contact: { note: KEEP, boxes: [
    ["phone", "Phone", "ফোন", "+88 016210-20044"],
    ["alt_phone", "Second phone", "দ্বিতীয় ফোন", "+88 018862-98005"],
    ["whatsapp", "WhatsApp number", "WhatsApp নম্বর", "01XXXXXXXXX"],
    ["email", "E-mail", "ই-মেইল", "contact@keencares.com"],
  ] },
  hours: { note: KEEP, boxes: [
    ["hours_en", "Hours (English)", "সময় (ইংরেজি)", "9 AM – 9 PM, every day"],
    ["hours_bn", "Hours (Bangla)", "সময় (বাংলা)", "সকাল 9টা – রাত 9টা, প্রতিদিন"],
  ] },
  location: { note: KEEP, boxes: [
    ["address", "Full address", "পুরো ঠিকানা", "Azimpur Adhunik Nagar Market, Shop No-4, 1st Floor, Dhaka-1212", true],
    ["area_en", "Short place name (English)", "এলাকার নাম (ইংরেজি)", "Azimpur, Dhaka"],
    ["area_bn", "Short place name (Bangla)", "এলাকার নাম (বাংলা)", "আজিমপুর, ঢাকা"],
    ["map_url", "Google Maps link", "Google Maps লিংক", "https://maps.google.com/…"],
  ] },
  social: { note: ["Paste your page's link. An empty Facebook or Instagram box keeps today's link; an empty YouTube or TikTok box shows no button.", "আপনার পেজের লিংক পেস্ট করুন। Facebook বা Instagram খালি রাখলে এখনকার লিংকই থাকবে; YouTube বা TikTok খালি রাখলে বোতাম দেখাবে না।"], boxes: [
    ["facebook", "Facebook", "Facebook", "facebook.com/keencares", true],
    ["instagram", "Instagram", "Instagram", "instagram.com/keencares", true],
    ["youtube", "YouTube", "YouTube", "youtube.com/@…", true],
    ["tiktok", "TikTok", "TikTok", "tiktok.com/@…", true],
  ] },
  words: { note: KEEP, boxes: [
    ["tagline_en", "Tagline (English)", "ট্যাগলাইন (ইংরেজি)", "Right product, right care"],
    ["tagline_bn", "Tagline (Bangla)", "ট্যাগলাইন (বাংলা)", "সঠিক পণ্য, সঠিক যত্ন"],
    ["about_en", "Description (English)", "বর্ণনা (ইংরেজি)", "Original supplements, health care, beauty and baby care…", true],
    ["about_bn", "Description (Bangla)", "বর্ণনা (বাংলা)", "অরিজিনাল সাপ্লিমেন্ট, হেলথকেয়ার, বিউটি ও বেবি কেয়ার পণ্য…", true],
  ] },
}

export const useShopDetails = () => useQuery({ queryKey: ["kc-shop-details"], queryFn: () => sdk.client.fetch<{ shop_details: Details }>("/admin/kc/shop-details") })

/**
 * Shop settings: one group of the shop's own details (phone and e-mail, hours, address, social links or footer words).
 * An empty box keeps what the shop already shows, so only what changes has to be typed. Only changed boxes are sent.
 */
const ShopDetails = ({ group }: { group: DetailGroup }) => {
  const qc = useQueryClient()
  const t = useT()
  const { data, isError } = useShopDetails()
  const [draft, setEdit] = useDraft<Details>(group)
  const edit = draft as Details
  const { note, boxes } = GROUPS[group]

  const save = useMutation({
    mutationFn: (body: Details) => sdk.client.fetch<{ shop_details: Details }>("/admin/kc/shop-details", { method: "POST", body }),
    onSuccess: (r) => {
      toast.success(t("Saved", "সেভ হয়েছে"), { description: t("The shop picks it up within a few minutes.", "দোকানে কয়েক মিনিটের মধ্যে বদলে যাবে।") })
      qc.setQueryData(["kc-shop-details"], r)
      setEdit({})
    },
    // the server names the boxes by their key; say them as the page does, all in one language
    onError: (e: any) => {
      const keys = /Please check: ([a-z_, ]+)\./.exec(String(e.message))?.[1].split(", ")
      const names = keys?.map((k) => { const b = boxes.find((x) => x[0] === k); return b ? t(b[1], b[2]) : k }).join(", ")
      toast.error(t("Not saved", "সেভ হয়নি"), { description: names ? t(`Please check: ${names}. A phone number is digits; a link is your page's full address.`, `ঠিক করে লিখুন: ${names}। ফোন নম্বরে শুধু সংখ্যা; লিংকে পেজের পুরো ঠিকানা দিন।`) : e.message })
    },
  })

  if (isError) return <Container className="px-6 py-4"><Text size="small" className="text-ui-fg-subtle"><T en="Could not load the shop details. Reload the page." bn="দোকানের তথ্য লোড হয়নি। পেজটা আবার খুলুন।" /></Text></Container>
  if (!data) return <Container className="px-6 py-4"><Text size="small" className="text-ui-fg-subtle"><T en="Loading…" bn="লোড হচ্ছে…" /></Text></Container>
  const saved = data.shop_details
  const changed = Object.fromEntries(Object.entries(edit).filter(([k, v]) => v !== (saved[k] ?? "")))
  const dirty = Object.keys(changed).length > 0

  return (
    <Container className="px-6 py-4">
      <form className="max-w-[720px] space-y-4" onSubmit={(e) => { e.preventDefault(); if (dirty && !save.isPending) save.mutate(changed) }}>
        <Text size="small" className="text-ui-fg-subtle">{t(note[0], note[1])}</Text>
        <div className="grid gap-4 sm:grid-cols-2">
          {boxes.map(([key, en, bn, example, long]) => {
            const value = edit[key] ?? saved[key] ?? ""
            // typed back to what is saved: nothing left to save for this box
            const set = (v: string) => { const next = { ...edit, [key]: v }; if (v === (saved[key] ?? "")) delete next[key]; setEdit(next) }
            return (
              <div key={key} className={`space-y-1 ${long ? "sm:col-span-2" : ""}`}>
                <Label htmlFor={`shop-${key}`}>{t(en, bn)}</Label>
                {long && group !== "social"
                  ? <Textarea id={`shop-${key}`} rows={2} placeholder={example} value={value} onChange={(e) => set(e.target.value)} />
                  : <Input id={`shop-${key}`} placeholder={example} value={value} onChange={(e) => set(e.target.value)} />}
              </div>
            )
          })}
        </div>
        <Button type="submit" className="w-full sm:w-auto" disabled={!dirty} isLoading={save.isPending}><T en="Save" bn="সেভ" /></Button>
      </form>
    </Container>
  )
}

export default ShopDetails
