import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Clock } from "@medusajs/icons"
import { Container, Input, Text } from "@medusajs/ui"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Empty, LoadError, PageHead, Pager, RowsSkeleton } from "../../components/kc"
import { useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"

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
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["kc-activity", q, page],
    queryFn: () => sdk.client.fetch<{ items: Line[]; count: number }>("/admin/kc/activity", { query: { q, offset: page * PAGE, limit: PAGE } }),
    placeholderData: keepPreviousData,
  })
  return (
    <Container className="p-0">
      <PageHead title={t("History", "ইতিহাস")} hint={t("Who changed what, and when. This list cannot be edited.", "কে কী বদলেছে, কখন। এই তালিকা বদলানো যায় না।")}>
        <Input autoFocus type="search" className="w-full sm:w-64" placeholder={t("Search a product or a person", "পণ্য বা নাম খুঁজুন")} aria-label={t("Search history", "ইতিহাস খুঁজুন")} value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} />
      </PageHead>
      {isLoading ? <RowsSkeleton rows={8} />
        : isError ? <LoadError what={t("the history", "ইতিহাস")} onRetry={refetch} />
        : !data?.items.length ? <Empty title={q ? t("Nothing found", "কিছু পাওয়া যায়নি") : t("No changes yet", "এখনও কোনো পরিবর্তন নেই")} hint={t("Changes to prices, stock, expenses and settings will show here.", "দাম, স্টক, খরচ ও সেটিংসের পরিবর্তন এখানে দেখা যাবে।")} />
        : (
          <ul className="divide-y">
            {data.items.map((l) => (
              <li key={l.id} className="flex flex-col gap-x-4 gap-y-1 px-6 py-3 sm:flex-row sm:items-baseline">
                <Text size="small" className="text-ui-fg-muted w-36 shrink-0 tabular-nums">{when(l.created_at)}</Text>
                <div className="min-w-0 flex-1">
                  <Text size="small" weight="plus" className="break-words">{l.title}</Text>
                  {l.detail && <Text size="small" className="text-ui-fg-subtle break-words">{l.detail}</Text>}
                </div>
                <Text size="small" className="text-ui-fg-muted shrink-0 break-all sm:w-56 sm:text-right">{l.actor}</Text>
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
