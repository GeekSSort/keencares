import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Adjustments, Clock } from "@medusajs/icons"
import { Container, Input, Text } from "@medusajs/ui"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { ClearFilters, Empty, LoadError, Pager, Pick, RowsSkeleton } from "../../components/kc"
import { Avatar, Hero } from "../../components/visual"
import { useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"
import { StaffAvatar } from "../../components/color-code"

type Line = { id: string; actor: string; kind: string; title: string; detail: string | null; created_at: string }
const PAGE = 50
const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { timeZone: "Asia/Dhaka", day: "numeric", month: "short", hour: "numeric", minute: "2-digit", hour12: true })

/**
 * History: who changed what, and when. Every correction, deletion, price / cost / stock change, return, till
 * discount and settings change writes a line here (lib/activity.ts). Nothing on this page can be edited.
 */
const HistoryPage = () => {
  const t = useT()
  const [q, setQ] = useState("")
  const [page, setPage] = useState(0)
  const [f, setF] = useState({ group: "", actor: "", from: "", to: "" })
  const set = (patch: Partial<typeof f>) => { setF({ ...f, ...patch }); setPage(0) }
  const filtered = !!(f.group || f.actor || f.from || f.to)
  const [filtering, setFiltering] = useState(false) // the four filters, folded away on a phone
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["kc-activity", q, f, page],
    queryFn: () => sdk.client.fetch<{ items: Line[]; count: number; actors: string[] }>("/admin/kc/activity", { query: { q, ...f, offset: page * PAGE, limit: PAGE } }),
    placeholderData: keepPreviousData,
  })
  return (
    <Container className="p-0">
      <Hero icon={<Clock />} title={t("History", "ইতিহাস")} hint={t("Who changed what, and when. This list cannot be edited.", "কে কী বদলেছে, কখন। এই তালিকা বদলানো যায় না।")}>
        <Input autoFocus type="search" className="w-full !bg-white !text-[#10201A] placeholder:!text-[#5b6b64] sm:w-64" placeholder={t("Search a product or a person", "পণ্য বা নাম খুঁজুন")} aria-label={t("Search history", "ইতিহাস খুঁজুন")} value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} />
      </Hero>
      <div className="flex items-center justify-between gap-2 px-4 py-2 md:hidden">
        <button type="button" aria-expanded={filtering || filtered} onClick={() => setFiltering(!filtering)} disabled={filtered} className="txt-compact-small-plus flex min-h-11 items-center gap-2 rounded-lg border border-ui-border-base bg-ui-bg-base px-3"><Adjustments />{t("Filter", "বাছুন")}</button>
        {!!data && <Text size="small" className="tabular-nums text-ui-fg-muted">{t(`${data.count} lines`, `${data.count}টি লাইন`)}</Text>}
      </div>
      <div className={`flex flex-wrap items-center gap-2 px-6 pb-3 max-md:px-4 ${filtering || filtered ? "" : "max-md:hidden"}`}>
        <Pick label={t("Any kind of change", "সব ধরনের পরিবর্তন")} value={f.group} onChange={(group) => set({ group })} options={[
          { value: "sales", label: t("Sales and cash", "বিক্রি ও ক্যাশ") }, { value: "stock", label: t("Products, stock and prices", "পণ্য, স্টক ও দাম") },
          { value: "buying", label: t("Purchases and expenses", "মাল কেনা ও খরচ") }, { value: "customers", label: t("Customers", "ক্রেতা") }, { value: "settings", label: t("Settings and staff", "সেটিংস ও কর্মী") },
        ]} />
        <Pick label={t("Anyone", "যে কেউ")} value={f.actor} onChange={(actor) => set({ actor })} options={(data?.actors || []).map((a) => ({ value: a, label: a === "auto" ? t("Automatic", "নিজে থেকে") : a }))} />
        <label className="txt-compact-small flex items-center gap-1.5 text-ui-fg-subtle">{t("From", "থেকে")}<Input size="small" type="date" className="w-36" max={f.to || undefined} value={f.from} onChange={(e) => set({ from: e.target.value })} /></label>
        <label className="txt-compact-small flex items-center gap-1.5 text-ui-fg-subtle">{t("to", "পর্যন্ত")}<Input size="small" type="date" className="w-36" min={f.from || undefined} value={f.to} onChange={(e) => set({ to: e.target.value })} /></label>
        <ClearFilters on={filtered} onClear={() => set({ group: "", actor: "", from: "", to: "" })} />
        {!!data && <Text size="small" className="ml-auto tabular-nums text-ui-fg-muted max-md:hidden">{t(`${data.count} lines`, `${data.count}টি লাইন`)}</Text>}
      </div>
      {isLoading ? <RowsSkeleton rows={8} />
        : isError ? <LoadError what={t("the history", "ইতিহাস")} onRetry={refetch} />
        : !data?.items.length ? <Empty title={q || filtered ? t("Nothing found", "কিছু পাওয়া যায়নি") : t("No changes yet", "এখনও কোনো পরিবর্তন নেই")} hint={t("Changes to prices, stock, expenses and settings will show here.", "দাম, স্টক, খরচ ও সেটিংসের পরিবর্তন এখানে দেখা যাবে।")} />
        : (
          <ul className="divide-y">
            {data.items.map((l) => (
              <li key={l.id} className="flex items-start gap-3 px-6 py-3 transition-colors hover:bg-ui-bg-base-hover">
                {l.actor === "auto" ? <Avatar name="A" className="mt-0.5" /> : <StaffAvatar email={l.actor} name={l.actor.split("@")[0]} size={32} className="mt-0.5" />}
                <div className="min-w-0 flex-1">
                  <Text size="small" weight="plus" className="break-words">{l.title}</Text>
                  {l.detail && <Text size="small" className="break-words text-ui-fg-subtle">{l.detail}</Text>}
                  <Text size="xsmall" className="mt-0.5 break-all text-ui-fg-muted">{l.actor === "auto" ? t("Automatic", "নিজে থেকে") : l.actor}</Text>
                </div>
                <Text size="small" className="w-28 shrink-0 text-right tabular-nums text-ui-fg-muted max-sm:w-20">{when(l.created_at)}</Text>
              </li>
            ))}
          </ul>
        )}
      <Pager page={page} pageSize={PAGE} count={data?.count || 0} onPage={setPage} />
    </Container>
  )
}

export const config = defineRouteConfig({ label: "History", icon: Clock })
export default HistoryPage
