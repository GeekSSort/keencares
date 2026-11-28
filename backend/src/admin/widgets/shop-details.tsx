import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Button, Container, Heading, Input, Label, Text, Textarea, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { T, useT } from "../lib/lang"
import { sdk } from "../lib/sdk"

type Details = Record<string, string>
// key, English label, Bangla label, an example shown grey, long text
type Box = [string, string, string, string, boolean?]

const GROUPS: { en: string; bn: string; boxes: Box[] }[] = [
  { en: "Contact", bn: "যোগাযোগ", boxes: [
    ["phone", "Phone", "ফোন", "+88 016210-20044"],
    ["alt_phone", "Second phone", "দ্বিতীয় ফোন", "+88 018862-98005"],
    ["whatsapp", "WhatsApp number", "WhatsApp নম্বর", "01XXXXXXXXX"],
    ["email", "E-mail", "ই-মেইল", "contact@keencares.com"],
  ] },
  { en: "Opening hours", bn: "খোলার সময়", boxes: [
    ["hours_en", "Hours (English)", "সময় (ইংরেজি)", "9 AM – 9 PM, every day"],
    ["hours_bn", "Hours (Bangla)", "সময় (বাংলা)", "সকাল 9টা – রাত 9টা, প্রতিদিন"],
  ] },
  { en: "Location", bn: "ঠিকানা", boxes: [
    ["address", "Full address", "পুরো ঠিকানা", "Azimpur Adhunik Nagar Market, Shop No-4, 1st Floor, Dhaka-1212", true],
    ["area_en", "Short place name (English)", "এলাকার নাম (ইংরেজি)", "Azimpur, Dhaka"],
    ["area_bn", "Short place name (Bangla)", "এলাকার নাম (বাংলা)", "আজিমপুর, ঢাকা"],
    ["map_url", "Google Maps link", "Google Maps লিংক", "https://maps.google.com/…"],
  ] },
  { en: "Social pages", bn: "সোশ্যাল পেজ", boxes: [
    ["facebook", "Facebook link", "Facebook লিংক", "https://www.facebook.com/keencares"],
    ["instagram", "Instagram link", "Instagram লিংক", "https://www.instagram.com/keencares/"],
  ] },
  { en: "Words at the bottom of the shop", bn: "দোকানের নিচের লেখা", boxes: [
    ["tagline_en", "Tagline (English)", "ট্যাগলাইন (ইংরেজি)", "Right product, right care"],
    ["tagline_bn", "Tagline (Bangla)", "ট্যাগলাইন (বাংলা)", "সঠিক পণ্য, সঠিক যত্ন"],
    ["about_en", "Description (English)", "বর্ণনা (ইংরেজি)", "Original supplements, health care, beauty and baby care…", true],
    ["about_bn", "Description (Bangla)", "বর্ণনা (বাংলা)", "অরিজিনাল সাপ্লিমেন্ট, হেলথকেয়ার, বিউটি ও বেবি কেয়ার পণ্য…", true],
  ] },
]

/**
 * Settings > Store > "Shop details": the phone numbers, e-mail, hours, address, social links and footer words the shop prints.
 * An empty box keeps what the shop already shows, so only what changes has to be typed.
 */
const ShopDetails = () => {
  const qc = useQueryClient()
  const t = useT()
  const { data, isError } = useQuery({ queryKey: ["kc-shop-details"], queryFn: () => sdk.client.fetch<{ shop_details: Details }>("/admin/kc/shop-details") })
  const [s, setS] = useState<Details | null>(null)
  useEffect(() => { if (data && !s) setS(data.shop_details) }, [data, s])

  const save = useMutation({
    mutationFn: (body: Details) => sdk.client.fetch<{ shop_details: Details }>("/admin/kc/shop-details", { method: "POST", body }),
    onSuccess: (r) => {
      toast.success(t("Shop details saved", "দোকানের তথ্য সেভ হয়েছে"), { description: t("The shop picks it up within a few minutes.", "দোকানে কয়েক মিনিটের মধ্যে বদলে যাবে।") })
      setS(r.shop_details)
      qc.invalidateQueries({ queryKey: ["kc-shop-details"] })
    },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }),
  })

  if (isError) return <Container className="px-6 py-4"><Text size="small" className="text-ui-fg-subtle"><T en="Could not load the shop details. Reload the page." bn="দোকানের তথ্য লোড হয়নি। পেজটা আবার খুলুন।" /></Text></Container>
  if (!s) return <Container className="px-6 py-4"><Text size="small" className="text-ui-fg-subtle"><T en="Loading…" bn="লোড হচ্ছে…" /></Text></Container>
  const dirty = !!data && Object.keys(s).some((k) => s[k] !== data.shop_details[k])

  return (
    <Container className="space-y-5 px-6 py-4">
      <div>
        <Heading level="h2"><T en="Shop details" bn="দোকানের তথ্য" /></Heading>
        <Text size="small" className="text-ui-fg-subtle"><T en="Phone, e-mail, hours, address and the words at the bottom of the shop. Leave a box empty to keep what the shop shows now (grey)." bn="ফোন, ই-মেইল, সময়, ঠিকানা আর দোকানের নিচের লেখা। ঘর খালি রাখলে এখন যা আছে তা-ই থাকবে (ধূসর লেখা)।" /></Text>
      </div>
      <form className="space-y-5" onSubmit={(e) => { e.preventDefault(); if (dirty) save.mutate(s) }}>
        {GROUPS.map((g) => (
          <fieldset key={g.en} className="space-y-3 border-t pt-4">
            <legend className="txt-compact-medium-plus pr-2">{t(g.en, g.bn)}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              {g.boxes.map(([key, en, bn, example, long]) => (
                <div key={key} className={`space-y-1 ${long ? "sm:col-span-2" : ""}`}>
                  <Label size="small" htmlFor={`shop-${key}`}>{t(en, bn)}</Label>
                  {long
                    ? <Textarea id={`shop-${key}`} rows={2} placeholder={example} value={s[key] || ""} onChange={(e) => setS({ ...s, [key]: e.target.value })} />
                    : <Input id={`shop-${key}`} size="small" placeholder={example} value={s[key] || ""} onChange={(e) => setS({ ...s, [key]: e.target.value })} />}
                </div>
              ))}
            </div>
          </fieldset>
        ))}
        <div className="flex justify-end">
          <Button size="small" type="submit" disabled={!dirty} isLoading={save.isPending}><T en="Save" bn="সেভ" /></Button>
        </div>
      </form>
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "store.details.after" })
export default ShopDetails
