import { Button, Container, Heading, Input, Label, Switch, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { T, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"
import { numberBox } from "../../lib/number-box"

type Show = { logo: boolean; phone: boolean; tax_no: boolean; customer: boolean; barcode: boolean; qr: boolean; web: boolean }
export type Receipt = { paper: 58 | 80; size: "small" | "normal" | "large"; show: Show; thanks_en: string; thanks_bn: string; footer_en: string; footer_bn: string; return_days: number }

export const useReceipt = () => useQuery({ queryKey: ["kc-receipt"], queryFn: () => sdk.client.fetch<{ receipt: Receipt }>("/admin/kc/receipt") })

const SHOW: { key: keyof Show; en: string; bn: string }[] = [
  { key: "logo", en: "Logo (else the shop's name)", bn: "লোগো (না হলে দোকানের নাম)" },
  { key: "phone", en: "The shop's phone", bn: "দোকানের ফোন" },
  { key: "tax_no", en: "Tax number", bn: "ট্যাক্স নম্বর" },
  { key: "customer", en: "Customer's name and number", bn: "ক্রেতার নাম ও নম্বর" },
  { key: "barcode", en: "Barcode (scanned for a return)", bn: "বারকোড (ফেরতের সময় স্ক্যান হয়)" },
  { key: "qr", en: "QR code (scanned for a return)", bn: "QR কোড (ফেরতের সময় স্ক্যান হয়)" },
  { key: "web", en: "The shop's web address", bn: "দোকানের ওয়েব ঠিকানা" },
]

/**
 * Shop settings > Receipt (taken from SortPi's "Invoice layout", without its drag-and-drop designer): the roll's width, the text size,
 * which parts print, the owner's own thank-you and closing lines in English and Bangla, and a returns line. A preview beside it prints
 * a made-up sale with what is typed, before anything is saved. The printer's fit and what happens after a sale are set on each till.
 */
const ReceiptSettings = () => {
  const t = useT()
  const qc = useQueryClient()
  const { data } = useReceipt()
  const [r, setR] = useState<Receipt | null>(null)
  const [html, setHtml] = useState("")
  useEffect(() => { if (data && !r) setR(data.receipt) }, [data])

  // the preview follows the typing, a moment after it stops
  useEffect(() => {
    if (!r) return
    const later = setTimeout(() => {
      fetch(`${import.meta.env.VITE_BACKEND_URL || ""}/admin/kc/receipt/preview`, { method: "POST", credentials: "include", headers: { "content-type": "application/json" }, body: JSON.stringify(r) })
        .then((res) => (res.ok ? res.text() : Promise.reject(new Error(String(res.status))))).then(setHtml, () => {})
    }, 350)
    return () => clearTimeout(later)
  }, [r])

  const save = useMutation({
    mutationFn: (body: Receipt) => sdk.client.fetch<{ receipt: Receipt }>("/admin/kc/receipt", { method: "POST", body }),
    onSuccess: (res) => {
      toast.success(t("Receipt saved", "রসিদ সেভ হয়েছে"), { description: t("The next receipt prints this way.", "পরের রসিদ এভাবেই ছাপা হবে।") })
      setR(res.receipt)
      qc.setQueryData(["kc-receipt"], res)
    },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }),
  })

  if (!r) return <Container className="px-6 py-4"><Text size="small" className="text-ui-fg-subtle">…</Text></Container>
  const set = (next: Partial<Receipt>) => setR({ ...r, ...next })
  const changed = JSON.stringify(r) !== JSON.stringify(data?.receipt)
  const pick = (on: boolean) => `txt-compact-small-plus rounded-lg border px-3 py-2 ${on ? "border-[#00873F] bg-ui-tag-green-bg" : "border-ui-border-base hover:bg-ui-bg-subtle-hover"}`

  return (
    <Container className="grid gap-6 px-6 py-4 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="space-y-5">
        <Heading level="h2"><T en="Receipt" bn="রসিদ" /></Heading>

        <div className="space-y-2">
          <Label size="small"><T en="Paper roll" bn="কাগজের রোল" /></Label>
          <div className="flex flex-wrap gap-2">
            {([80, 58] as const).map((p) => <button key={p} type="button" aria-pressed={r.paper === p} className={pick(r.paper === p)} onClick={() => set({ paper: p })}>{p} mm</button>)}
          </div>
          <Text size="xsmall" className="text-ui-fg-subtle"><T en="The width of the paper in the receipt printer. Most shops use 80 mm; small printers use 58 mm." bn="রসিদ প্রিন্টারের কাগজের চওড়া। বেশির ভাগ দোকানে ৮০ মিমি; ছোট প্রিন্টারে ৫৮ মিমি।" /></Text>
        </div>

        <div className="space-y-2">
          <Label size="small"><T en="Text size" bn="লেখার আকার" /></Label>
          <div className="flex flex-wrap gap-2">
            {([["small", "Small", "ছোট"], ["normal", "Normal", "সাধারণ"], ["large", "Large", "বড়"]] as const).map(([k, en, bn]) => <button key={k} type="button" aria-pressed={r.size === k} className={pick(r.size === k)} onClick={() => set({ size: k })}>{t(en, bn)}</button>)}
          </div>
        </div>

        <div className="space-y-2">
          <Label size="small"><T en="What prints" bn="যা ছাপা হবে" /></Label>
          <div className="grid gap-2 sm:grid-cols-2">
            {SHOW.map((s) => (
              <label key={s.key} className="flex items-center gap-3 rounded-lg border border-ui-border-base px-3 py-2">
                <Switch checked={r.show[s.key]} onCheckedChange={(v) => set({ show: { ...r.show, [s.key]: v } })} />
                <span className="txt-compact-small">{t(s.en, s.bn)}</span>
              </label>
            ))}
          </div>
          {!r.show.barcode && !r.show.qr && <Text size="xsmall" className="text-ui-tag-orange-text"><T en="With no barcode and no QR code, a return cannot be found by scanning the receipt: staff type the receipt number instead." bn="বারকোড আর QR কোড দুটোই না থাকলে রসিদ স্ক্যান করে ফেরত খোঁজা যাবে না: রসিদ নম্বর লিখে খুঁজতে হবে।" /></Text>}
        </div>

        <div className="space-y-2">
          <Label size="small"><T en="Thank-you line" bn="ধন্যবাদের লাইন" /></Label>
          <div className="grid gap-2 sm:grid-cols-2">
            <Input aria-label={t("Thank-you line in English", "ইংরেজিতে ধন্যবাদের লাইন")} maxLength={120} placeholder="Thank you. 100% original products." value={r.thanks_en} onChange={(e) => set({ thanks_en: e.target.value })} />
            <Input aria-label={t("Thank-you line in Bangla", "বাংলায় ধন্যবাদের লাইন")} maxLength={120} placeholder="ধন্যবাদ। ১০০% অরিজিনাল পণ্য।" value={r.thanks_bn} onChange={(e) => set({ thanks_bn: e.target.value })} />
          </div>
          <Text size="xsmall" className="text-ui-fg-subtle"><T en="English, Bangla or both: what is typed prints. Both empty prints the standard English line." bn="ইংরেজি, বাংলা বা দুটোই: যা লিখবেন তা-ই ছাপবে। দুটোই খালি থাকলে আগের ইংরেজি লাইন ছাপবে।" /></Text>
        </div>

        <div className="space-y-2">
          <Label size="small"><T en="Last line (optional)" bn="শেষ লাইন (চাইলে)" /></Label>
          <div className="grid gap-2 sm:grid-cols-2">
            <Input aria-label={t("Last line in English", "ইংরেজিতে শেষ লাইন")} maxLength={160} placeholder={t("e.g. Order on WhatsApp 01XXXXXXXXX", "যেমন: WhatsApp-এ অর্ডার 01XXXXXXXXX")} value={r.footer_en} onChange={(e) => set({ footer_en: e.target.value })} />
            <Input aria-label={t("Last line in Bangla", "বাংলায় শেষ লাইন")} maxLength={160} placeholder="যেমন: হোম ডেলিভারি পুরো বাংলাদেশে" value={r.footer_bn} onChange={(e) => set({ footer_bn: e.target.value })} />
          </div>
        </div>

        <div className="space-y-2">
          <Label size="small" htmlFor="rc-days"><T en="Returns line" bn="ফেরতের লাইন" /></Label>
          <div className="flex items-center gap-2">
            <Input id="rc-days" className="w-24 tabular-nums" value={r.return_days ? String(r.return_days) : ""} placeholder="0"
              {...numberBox((e) => set({ return_days: Math.min(365, Math.max(0, Math.round(Number(e.target.value) || 0))) }))} />
            <Text size="small" className="text-ui-fg-subtle"><T en="days. 0 prints “Keep this receipt for returns”; a number prints “Returns within N days with this receipt”." bn="দিন। ০ দিলে ছাপবে “ফেরতের জন্য রসিদটি রাখুন”; সংখ্যা দিলে “এই রসিদ দেখিয়ে N দিনের মধ্যে ফেরত”।" /></Text>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 border-t pt-4">
          <Button type="button" disabled={!changed} isLoading={save.isPending} onClick={() => save.mutate(r)}><T en="Save" bn="সেভ করুন" /></Button>
          {changed && <Button type="button" variant="secondary" onClick={() => setR(data!.receipt)}><T en="Undo changes" bn="পরিবর্তন বাতিল" /></Button>}
          <Text size="xsmall" className="text-ui-fg-subtle"><T en="Each till computer sets its own printer (after a sale, copies, fit, cash drawer): Counter sale > Printer." bn="প্রতিটি কাউন্টার কম্পিউটারের প্রিন্টার আলাদা ঠিক হয় (বিক্রির পরে, কপি, মাপ, ক্যাশ ড্রয়ার): কাউন্টার বিক্রি > প্রিন্টার।" /></Text>
        </div>
      </div>

      <div className="space-y-2">
        <Text size="small" weight="plus"><T en="Preview" bn="প্রিভিউ" /></Text>
        <iframe title={t("Receipt preview", "রসিদের প্রিভিউ")} srcDoc={html} sandbox="" className="h-[640px] w-full rounded-xl border border-ui-border-base bg-[#e9ece8]" />
        <Text size="xsmall" className="text-ui-fg-muted"><T en="A made-up sale. The real receipt has the sale's own items and number." bn="বানানো একটি বিক্রি। আসল রসিদে বিক্রির নিজের পণ্য ও নম্বর থাকে।" /></Text>
      </div>
    </Container>
  )
}

export default ReceiptSettings
