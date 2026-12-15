import { Phone } from "@medusajs/icons"
import { Badge, Button, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Empty, LoadError, Pills, RowsSkeleton } from "./kc"
import { useT } from "../lib/lang"
import { sdk } from "../lib/sdk"

type Lead = {
  id: string; phone: string; name: string | null; district: string | null; address: string | null; qty: number
  status: string; note: string | null; updated_at: string; page: { title: string; handle: string } | null
}
type Tab = "open" | "called" | "dropped"

const ago = (iso: string, t: (en: string, bn: string) => string) => {
  const m = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 60_000))
  if (m < 60) return t(`${m} min ago`, `${m} মিনিট আগে`)
  const h = Math.round(m / 60)
  if (h < 24) return t(`${h} h ago`, `${h} ঘণ্টা আগে`)
  const d = Math.round(h / 24)
  return t(`${d} days ago`, `${d} দিন আগে`)
}

/**
 * Ad pages > Didn't finish: people who typed their mobile number on an ad page's order form and then left without ordering (nothing
 * typed for 10 minutes). Call or WhatsApp them, then mark them Called or Not interested. Someone who orders later leaves the list by itself.
 */
export default function AdLeads() {
  const t = useT()
  const qc = useQueryClient()
  const [tab, setTab] = useState<Tab>("open")
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-ad-leads", tab], queryFn: () => sdk.client.fetch<{ leads: Lead[] }>(`/admin/kc/ad-leads?status=${tab}`) })
  const leads = data?.leads ?? []
  const mark = useMutation({
    mutationFn: ({ id, status }: { id: string; status: Tab }) => sdk.client.fetch(`/admin/kc/ad-leads/${id}`, { method: "POST", body: { status } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["kc-ad-leads"] }); qc.invalidateQueries({ queryKey: ["kc-ad-pages"] }) },
    onError: (e: any) => toast.error(e.message),
  })
  const waText = (l: Lead) => encodeURIComponent(t(
    `Hello${l.name ? ` ${l.name}` : ""}, this is KeenCares. You were ordering ${l.page?.title ?? "from us"} and did not finish. Shall we place the order for you?`,
    `আসসালামু আলাইকুম${l.name ? ` ${l.name}` : ""}, KeenCares থেকে বলছি। আপনি ${l.page?.title ?? "আমাদের পণ্য"} অর্ডার করছিলেন, শেষ হয়নি। আপনার হয়ে অর্ডারটি করে দেব?`,
  ))

  return (
    <div className="space-y-3 px-6 py-5 max-md:px-4">
      <Pills<Tab> label={t("Which people", "কারা")} value={tab} onChange={setTab} tabs={[
        { key: "open", label: t("To call", "কল করতে হবে") },
        { key: "called", label: t("Called", "কল করা হয়েছে") },
        { key: "dropped", label: t("Not interested", "আগ্রহী নন") },
      ]} />
      <Text size="xsmall" className="block text-ui-fg-muted">{t("Numbers typed on an ad page in the last 30 days that did not order. The form tells shoppers their number is kept for this.", "গত ৩০ দিনে অ্যাড পেজে নম্বর লিখে যারা অর্ডার করেননি। ফর্মে ক্রেতাদের বলা থাকে যে এজন্য নম্বর রাখা হয়।")}</Text>
      {isError && <LoadError what={t("the list", "তালিকা")} onRetry={() => refetch()} />}
      {isLoading && <RowsSkeleton rows={3} />}
      {!isLoading && !isError && !leads.length && <Empty title={tab === "open" ? t("Nobody to call", "কল করার কেউ নেই") : t("Nobody here", "এখানে কেউ নেই")} hint={tab === "open" ? t("Everyone who typed a number on an ad page ordered.", "অ্যাড পেজে নম্বর লেখা সবাই অর্ডার করেছেন।") : undefined} />}
      <ul className="space-y-2">
        {leads.map((l) => (
          <li key={l.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 rounded-xl border border-ui-border-base p-3">
            <div className="min-w-0 flex-1 space-y-0.5">
              <div className="flex flex-wrap items-center gap-2">
                <Text size="small" weight="plus">{l.name || t("No name typed", "নাম লেখেননি")}</Text>
                <a href={`tel:${l.phone}`} className="text-[13px] font-medium text-ui-fg-interactive hover:underline">{l.phone}</a>
                <Badge size="2xsmall" color="grey">{ago(l.updated_at, t)}</Badge>
              </div>
              <Text size="xsmall" className="text-ui-fg-subtle">
                {[l.page?.title, t(`${l.qty} pc`, `${l.qty} পিস`), [l.address, l.district].filter(Boolean).join(", ")].filter(Boolean).join(" · ")}
              </Text>
            </div>
            <div className="flex flex-wrap items-center gap-2 max-md:w-full">
              <a href={`tel:${l.phone}`} className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#00873F] px-3 text-[13px] font-medium text-white hover:bg-[#006f33]"><Phone />{t("Call", "কল")}</a>
              <a href={`https://wa.me/88${l.phone}?text=${waText(l)}`} target="_blank" rel="noreferrer" className="inline-flex h-8 items-center rounded-lg border border-ui-border-base px-3 text-[13px] font-medium hover:bg-ui-bg-subtle">WhatsApp</a>
              {tab !== "called" && <Button size="small" variant="secondary" isLoading={mark.isPending && mark.variables?.id === l.id && mark.variables.status === "called"} onClick={() => mark.mutate({ id: l.id, status: "called" })}>{t("Called", "কল করেছি")}</Button>}
              {tab !== "dropped" && <Button size="small" variant="transparent" onClick={() => mark.mutate({ id: l.id, status: "dropped" })}>{t("Not interested", "আগ্রহী নন")}</Button>}
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
