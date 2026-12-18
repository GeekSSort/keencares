import { Plus, Trash } from "@medusajs/icons"
import { Button, Container, Heading, Input, Label, Switch, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { T, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"
import { asciiDigits } from "../../lib/digits.js"

type Pair = { en: string; bn: string }
type Row = { q: Pair; us: Pair; them: Pair }
type Settings = {
  strip: { on: boolean; lines: Pair[] }
  compare: { on: boolean; title: Pair; rows: Row[] }
  help: { on: boolean; title: Pair; text: Pair }
  packs: { on: boolean; options: number[] }
}
const empty = (): Pair => ({ en: "", bn: "" })
const MAX_ROWS = 6

// the shop's standard wording, shown grey in an empty box so the owner sees what a visitor sees when it is left empty
const STRIP_STD = ["100% original, from authorised distributors", "Cash on delivery", "Dhaka delivery {dhaka}"]
const STD_ROWS: Row[] = [
  { q: { en: "Where it comes from", bn: "কোথা থেকে আসে" }, us: { en: "Authorised importers and distributors", bn: "অনুমোদিত আমদানিকারক ও ডিস্ট্রিবিউটর" }, them: { en: "Not always shown", bn: "সব সময় জানানো হয় না" } },
  { q: { en: "Batch and expiry", bn: "ব্যাচ ও মেয়াদ" }, us: { en: "Checked before packing, shown on the product page", bn: "প্যাক করার আগে দেখা হয়, পণ্যের পাতায় দেওয়া থাকে" }, them: { en: "Rarely shown", bn: "প্রায়ই দেখানো হয় না" } },
  { q: { en: "How you pay", bn: "কীভাবে টাকা দেবেন" }, us: { en: "Open the parcel, then pay on delivery", bn: "পার্সেল খুলে দেখে, তারপর টাকা দিন" }, them: { en: "Often pay first", bn: "অনেক সময় আগে টাকা দিতে হয়" } },
  { q: { en: "If something is wrong", bn: "কিছু ঠিক না হলে" }, us: { en: "Tell us within {request_days} days, send it back within {return_days}", bn: "{request_days} দিনের মধ্যে জানান, {return_days} দিনের মধ্যে ফেরত পাঠান" }, them: { en: "Return rules are not always clear", bn: "রিটার্নের নিয়ম সব সময় স্পষ্ট নয়" } },
]

/** An English box and a Bangla box for one text. Empty means the standard wording. */
const PairFields = ({ id, label, value, onChange, placeholder }: { id: string; label?: string; value: Pair; onChange: (p: Pair) => void; placeholder?: string }) => (
  <div className="space-y-1.5">
    {label && <Label size="small" htmlFor={`${id}-en`}>{label}</Label>}
    <div className="grid gap-2 sm:grid-cols-2">
      <Input id={`${id}-en`} size="small" aria-label={`${label || id} (English)`} placeholder={placeholder || "English"} value={value.en} maxLength={200} onChange={(e) => onChange({ ...value, en: e.target.value })} />
      <Input id={`${id}-bn`} size="small" aria-label={`${label || id} (বাংলা)`} placeholder="বাংলা" value={value.bn} maxLength={200} onChange={(e) => onChange({ ...value, bn: e.target.value })} />
    </div>
  </div>
)

const Block = ({ id, title, help, on, setOn, children }: { id: string; title: React.ReactNode; help: React.ReactNode; on: boolean; setOn: (v: boolean) => void; children: React.ReactNode }) => (
  <div className="space-y-3 border-t pt-4 first:border-t-0 first:pt-0">
    <div className="flex items-start gap-3">
      <Switch id={id} className="shrink-0" checked={on} onCheckedChange={setOn} />
      <div className="space-y-0.5">
        <label htmlFor={id} className="txt-compact-medium-plus cursor-pointer">{title}</label>
        <Text size="small" className="text-ui-fg-subtle">{help}</Text>
      </div>
    </div>
    {on && <div className="space-y-3 pl-11">{children}</div>}
  </div>
)

/**
 * Shop settings > "Product page": reword the shared blocks every product page carries. Each text has an English and a Bangla box; an empty
 * box keeps the shop's standard wording, so nothing has to be filled in. The product-specific text (benefits, ingredients, questions...)
 * is on each product's own page, not here.
 */
const ProductPageSettings = () => {
  const qc = useQueryClient()
  const t = useT()
  const { data } = useQuery({ queryKey: ["kc-product-page"], queryFn: () => sdk.client.fetch<{ product_page: Settings }>("/admin/kc/product-page") })
  const [s, setS] = useState<Settings | null>(null)
  const [packText, setPackText] = useState("")
  useEffect(() => {
    if (data && !s) {
      setS(data.product_page)
      setPackText(data.product_page.packs.options.join(", "))
    }
  }, [data, s])

  const save = useMutation({
    mutationFn: (body: Settings) => sdk.client.fetch<{ product_page: Settings }>("/admin/kc/product-page", { method: "POST", body }),
    onSuccess: (r) => {
      toast.success(t("Product page saved", "প্রোডাক্ট পেজ সেভ হয়েছে"), { description: t("The shop picks it up within a minute.", "দোকানে এক মিনিটের মধ্যে বদলে যাবে।") })
      setS(r.product_page)
      setPackText(r.product_page.packs.options.join(", "))
      qc.invalidateQueries({ queryKey: ["kc-product-page"] })
    },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }),
  })

  if (!s) return <Container className="px-6 py-4"><Text size="small" className="text-ui-fg-subtle"><T en="Loading…" bn="লোড হচ্ছে…" /></Text></Container>
  const set = (patch: Partial<Settings>) => setS({ ...s, ...patch })
  const setRow = (i: number, patch: Partial<Row>) => set({ compare: { ...s.compare, rows: s.compare.rows.map((r, n) => (n === i ? { ...r, ...patch } : r)) } })
  const packs = () => packText.split(/[,\s]+/).map(Number).filter((n) => Number.isInteger(n) && n >= 1 && n <= 10)
  const submit = () => save.mutate({ ...s, packs: { ...s.packs, options: packs() } })

  return (
    <Container className="space-y-5 px-6 py-4">
      <div>
        <Heading level="h2"><T en="Product page" bn="প্রোডাক্ট পেজ" /></Heading>
        <Text size="small" className="text-ui-fg-subtle">
          <T
            en="Reword the shared blocks on every product page. Leave a box empty to keep the standard wording shown in grey. Benefits, ingredients and questions are written on each product's own page."
            bn="প্রতিটি প্রোডাক্ট পেজের সবার জন্য এক রকম অংশগুলোর লেখা বদলান। ঘর খালি রাখলে ধূসর রঙে দেখানো সাধারণ লেখা থাকবে। বেনিফিট, উপাদান ও প্রশ্ন প্রতিটি প্রোডাক্টের নিজের পেজে লিখুন।"
          />
        </Text>
      </div>

      <Block id="pp-strip" on={s.strip.on} setOn={(on) => set({ strip: { ...s.strip, on } })} title={<T en="Promise line at the top" bn="ওপরের প্রতিশ্রুতির লাইন" />} help={<T en="The deep-green line above the product page on computers: three short promises. {dhaka} becomes the Dhaka delivery dates." bn="কম্পিউটারে প্রোডাক্ট পেজের ওপরের গাঢ় সবুজ লাইন: তিনটি ছোট প্রতিশ্রুতি। {dhaka} লিখলে ঢাকার ডেলিভারির তারিখ বসে যায়।" />}>
        {[0, 1, 2].map((i) => (
          <PairFields key={i} id={`pp-strip-${i}`} label={t(`Promise ${i + 1}`, `প্রতিশ্রুতি ${i + 1}`)} placeholder={STRIP_STD[i]} value={s.strip.lines[i] || empty()} onChange={(p) => set({ strip: { ...s.strip, lines: [0, 1, 2].map((n) => (n === i ? p : s.strip.lines[n] || empty())) } })} />
        ))}
      </Block>

      <Block id="pp-compare" on={s.compare.on} setOn={(on) => set({ compare: { ...s.compare, on } })} title={<T en="Why buy it from KeenCares (comparison table)" bn="কেন কিনকেয়ার্স থেকে কিনবেন (তুলনার টেবিল)" />} help={<T en="KeenCares against other online sellers. If you add rows here they replace the standard four. {request_days} and {return_days} become the shop's return days." bn="কিনকেয়ার্স বনাম অন্যান্য অনলাইন বিক্রেতা। এখানে সারি যোগ করলে সাধারণ চারটির জায়গায় সেগুলো দেখাবে। {request_days} ও {return_days} লিখলে দোকানের রিটার্নের দিন বসে যায়।" />}>
        <PairFields id="pp-compare-title" label={t("Heading", "শিরোনাম")} placeholder="Why buy it from KeenCares" value={s.compare.title} onChange={(title) => set({ compare: { ...s.compare, title } })} />
        <div className="note rounded-md bg-ui-bg-subtle px-3 py-2 text-ui-fg-subtle">
          <Text size="small"><T en="Each row needs a question, what KeenCares does and what other sellers do. This column of wording is a claim about other sellers: make sure you can stand behind it." bn="প্রতিটি সারিতে একটি প্রশ্ন, কিনকেয়ার্স কী করে এবং অন্য বিক্রেতারা কী করে লিখতে হবে। শেষ কলামটি অন্যদের নিয়ে দাবি: যা লিখছেন তা প্রমাণ করতে পারবেন কিনা দেখে নিন।" /></Text>
        </div>
        {s.compare.rows.map((r, i) => (
          <div key={i} className="space-y-2 rounded-lg border p-3">
            <div className="flex items-center justify-between">
              <Text size="small" weight="plus"><T en={`Row ${i + 1}`} bn={`সারি ${i + 1}`} /></Text>
              <Button size="small" variant="transparent" type="button" aria-label={t(`Remove row ${i + 1}`, `সারি ${i + 1} সরান`)} onClick={() => set({ compare: { ...s.compare, rows: s.compare.rows.filter((_, n) => n !== i) } })}><Trash /></Button>
            </div>
            <PairFields id={`pp-row-${i}-q`} label={t("Question", "প্রশ্ন")} value={r.q} onChange={(q) => setRow(i, { q })} />
            <PairFields id={`pp-row-${i}-us`} label="KeenCares" value={r.us} onChange={(us) => setRow(i, { us })} />
            <PairFields id={`pp-row-${i}-them`} label={t("Other online sellers", "অন্যান্য অনলাইন বিক্রেতা")} value={r.them} onChange={(them) => setRow(i, { them })} />
          </div>
        ))}
        <div className="flex flex-wrap gap-2">
          {s.compare.rows.length < MAX_ROWS && (
            <Button size="small" variant="secondary" type="button" onClick={() => set({ compare: { ...s.compare, rows: [...s.compare.rows, { q: empty(), us: empty(), them: empty() }] } })}><Plus /><T en="Add a row" bn="সারি যোগ করুন" /></Button>
          )}
          {s.compare.rows.length === 0 && (
            <Button size="small" variant="secondary" type="button" onClick={() => set({ compare: { ...s.compare, rows: STD_ROWS } })}><T en="Edit the standard rows" bn="সাধারণ সারিগুলো বদলান" /></Button>
          )}
          {s.compare.rows.length > 0 && (
            <Button size="small" variant="transparent" type="button" onClick={() => set({ compare: { ...s.compare, rows: [] } })}><T en="Go back to the standard rows" bn="সাধারণ সারিতে ফিরুন" /></Button>
          )}
        </div>
      </Block>

      <Block id="pp-help" on={s.help.on} setOn={(on) => set({ help: { ...s.help, on } })} title={<T en="Need help choosing? block" bn="“কোনটা নেবেন বুঝতে পারছেন না?” অংশ" />} help={<T en="The green block at the end of the page with a call button. The phone number and hours come from the shop's contact settings. {hours} becomes the opening hours." bn="পেজের শেষে কল বোতামসহ সবুজ অংশ। ফোন নম্বর ও সময় দোকানের যোগাযোগের সেটিং থেকে আসে। {hours} লিখলে খোলার সময় বসে যায়।" />}>
        <PairFields id="pp-help-title" label={t("Heading", "শিরোনাম")} placeholder="Need help choosing?" value={s.help.title} onChange={(title) => set({ help: { ...s.help, title } })} />
        <PairFields id="pp-help-text" label={t("Text", "লেখা")} placeholder="Our pharmacists answer {hours}." value={s.help.text} onChange={(text) => set({ help: { ...s.help, text } })} />
      </Block>

      <Block id="pp-packs" on={s.packs.on} setOn={(on) => set({ packs: { ...s.packs, on } })} title={<T en="Choose a pack" bn="প্যাক বেছে নিন" />} help={<T en="Radio rows (1, 2, 3 packs) under the price that set the quantity and show the plain total. There is no discount: a saving needs a pricing rule in the cart." bn="দামের নিচে রেডিও সারি (১, ২, ৩ প্যাক): পরিমাণ ঠিক করে ও মোট দাম দেখায়। কোনো ছাড় নেই: ছাড় দিতে হলে কার্টে আলাদা মূল্যের নিয়ম লাগবে।" />}>
        <div className="max-w-[280px] space-y-1.5">
          <Label size="small" htmlFor="pp-packs-list"><T en="Packs offered (numbers 1 to 10, up to 5)" bn="কোন কোন প্যাক দেখাবে (১ থেকে ১০, সর্বোচ্চ ৫টি)" /></Label>
          <Input id="pp-packs-list" size="small" inputMode="numeric" placeholder="1, 2, 3" value={packText} onChange={(e) => setPackText(asciiDigits(e.target.value))} />
        </div>
      </Block>

      <div className="flex justify-end border-t pt-4 max-md:sticky max-md:bottom-0 max-md:-mx-6 max-md:bg-ui-bg-base max-md:px-4 max-md:pb-3">
        <Button size="small" type="button" isLoading={save.isPending} onClick={submit}><T en="Save product page" bn="প্রোডাক্ট পেজ সেভ করুন" /></Button>
      </div>
    </Container>
  )
}

export default ProductPageSettings
