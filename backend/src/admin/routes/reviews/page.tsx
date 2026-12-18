import { defineRouteConfig } from "@medusajs/admin-sdk"
import { ChatBubble, CheckCircle, Clock, EyeSlash, Star, ThumbUp } from "@medusajs/icons"
import { Badge, Button, Container, Input, Text, Textarea, toast } from "@medusajs/ui"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import type { JSX } from "react"
import { Link } from "react-router-dom"
import { Empty, LoadError, Pager, Pick, RowsSkeleton } from "../../components/kc"
import { Avatar, Callout, Hero, StatCard, type Tone } from "../../components/visual"
import { sdk } from "../../lib/sdk"

type Review = {
  id: string; name: string; phone: string | null; rating: number; title: string | null; body: string | null
  images: string[] | null; verified: boolean; status: "pending" | "published" | "hidden"; reply: string | null
  helpful: number; created_at: string; product: { id: string; title: string; thumbnail: string | null } | null
}
const TABS = ["pending", "published", "hidden", "all"] as const
const LABEL = { pending: "Pending", published: "Published", hidden: "Hidden", all: "All" } as const
const LOOK: Record<(typeof TABS)[number], { tone: Tone; icon: JSX.Element }> = {
  pending: { tone: "orange", icon: <Clock /> },
  published: { tone: "green", icon: <CheckCircle /> },
  hidden: { tone: "red", icon: <EyeSlash /> },
  all: { tone: "blue", icon: <Star /> },
}
const PAGE = 20

const Stars = ({ n }: { n: number }) => (
  <span className="text-[14px] tracking-tight" role="img" aria-label={`${n} out of 5 stars`}>
    <span style={{ color: "#f5a524" }}>{"★".repeat(n)}</span><span className="text-ui-fg-disabled">{"★".repeat(5 - n)}</span>
  </span>
)

const ReviewsPage = () => {
  const qc = useQueryClient()
  const [tab, setTab] = useState<(typeof TABS)[number]>("pending")
  const [q, setQ] = useState("")
  const [page, setPage] = useState(0)
  const [rating, setRating] = useState("")
  const [replying, setReplying] = useState<string | null>(null)
  const [reply, setReply] = useState("")
  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["kc-reviews", tab, q, rating, page],
    queryFn: () => sdk.client.fetch<{ reviews: Review[]; count: number; pending_count: number }>("/admin/kc/reviews", {
      query: { status: tab, q: q || undefined, rating: rating || undefined, limit: PAGE, offset: page * PAGE },
    }),
    placeholderData: keepPreviousData,
  })
  const update = useMutation({
    mutationFn: (v: { id: string; status?: string; reply?: string | null }) =>
      sdk.client.fetch(`/admin/kc/reviews/${v.id}`, { method: "POST", body: { status: v.status, reply: v.reply } }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ["kc-reviews"] }); setReplying(null); toast.success("Saved") },
    onError: (e: any) => toast.error(e.message),
  })
  const reviews = data?.reviews ?? []
  const count = data?.count ?? 0

  return (
    <Container className="divide-y p-0">
      <Hero icon={<Star />} title="Reviews" hint="Verified buyers are published automatically. Others wait here for approval. Review text can't be edited, only approved, hidden or replied to." />
      {/* the cards are the status tabs: pending always shows its count, the open one shows how many match, the rest say where they lead */}
      <div role="tablist" aria-label="Review status" className="grid grid-cols-4 gap-3 px-6 pb-2 max-md:grid-cols-2 max-md:px-4">
        {TABS.map((t) => {
          const known = t === "pending" ? data?.pending_count : tab === t ? count : undefined
          return <StatCard key={t} className="max-md:min-w-[140px] max-md:snap-start" tone={LOOK[t].tone} icon={LOOK[t].icon} label={LABEL[t]} active={tab === t}
            value={known ?? "View"} valueClass={known === undefined ? "md:!text-base !font-medium !text-ui-fg-muted" : ""} onClick={() => { setTab(t); setPage(0) }} />
        })}
      </div>
      <div className="flex flex-wrap items-center gap-3 px-6 py-3">
        <Pick label="Any rating" value={rating} onChange={(v) => { setRating(v); setPage(0) }} options={[5, 4, 3, 2, 1].map((n) => ({ value: String(n), label: `${n} star${n === 1 ? "" : "s"}` }))} />
        <div className="ml-auto w-full max-w-[240px] max-md:min-w-0 max-md:max-w-none max-md:flex-1"><Input size="small" type="search" placeholder="Search name or text" aria-label="Search reviews" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} /></div>
      </div>

      {isError && <LoadError what="reviews" onRetry={() => refetch()} />}
      {isLoading && <RowsSkeleton />}
      {!isLoading && !isError && !reviews.length && (
        <Empty title={q ? "No reviews match that search" : tab === "pending" ? "No reviews are waiting" : "No reviews here"}
          hint={tab === "pending" && !q ? "New reviews from people we can't match to an order show up here for approval." : undefined} />
      )}

      {reviews.map((r) => (
        <div key={r.id} className="flex gap-4 px-6 py-4 max-md:flex-wrap max-md:gap-x-3 max-md:gap-y-2 max-md:px-4 max-md:py-3">
          {r.product?.thumbnail ? <img src={r.product.thumbnail} alt="" className="h-12 w-12 shrink-0 rounded-md border border-ui-border-base bg-white object-contain" /> : <div className="h-12 w-12 shrink-0 rounded-md bg-ui-bg-subtle" />}
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Stars n={r.rating} />
              <Avatar name={r.name || "?"} className="!h-6 !w-6 !text-xs" /><Text size="small" weight="plus">{r.name}</Text>
              {r.verified ? <Badge size="2xsmall" color="green">Verified buyer</Badge> : <Badge size="2xsmall" color="grey">Not verified</Badge>}
              <Badge size="2xsmall" color={r.status === "published" ? "green" : r.status === "pending" ? "orange" : "red"}>{r.status}</Badge>
              <Text size="xsmall" className="inline-flex items-center gap-1 tabular-nums text-ui-fg-muted">{new Date(r.created_at).toLocaleDateString("en-GB")} · {r.phone} · <ThumbUp className="h-3.5 w-3.5" aria-label="Helpful votes" /> {r.helpful}</Text>
            </div>
            {r.product && <Link to={`/products/${r.product.id}`} className="txt-compact-xsmall text-ui-fg-interactive">{r.product.title}</Link>}
            {r.title && <Text size="small" weight="plus">{r.title}</Text>}
            <Text size="small" className="max-w-[70ch] whitespace-pre-line">{r.body}</Text>
            {!!r.images?.length && (
              <div className="flex gap-2 pt-1">
                {r.images.map((u, n) => <a key={u} href={u} target="_blank" rel="noreferrer" className="rounded-md outline-hidden focus-visible:shadow-borders-focus"><img src={u} alt={`Customer photo ${n + 1}`} className="h-16 w-16 rounded-md border border-ui-border-base object-cover transition-opacity duration-200 hover:opacity-80" /></a>)}
              </div>
            )}
            {r.reply && replying !== r.id && <Callout tone="green" icon={<ChatBubble />} title="KeenCares replied:" className="mt-1 !p-3">{r.reply}</Callout>}
            {replying === r.id && (
              <div className="space-y-2 pt-1">
                <Textarea rows={2} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Public reply shown under the review" aria-label="Public reply" autoFocus />
                <div className="flex gap-2">
                  <Button size="small" isLoading={update.isPending} onClick={() => update.mutate({ id: r.id, reply })}>Post reply</Button>
                  <Button size="small" variant="secondary" onClick={() => setReplying(null)}>Cancel</Button>
                </div>
              </div>
            )}
          </div>
          <div className="flex shrink-0 flex-col gap-2 max-md:w-full max-md:flex-row max-md:[&>button]:flex-1">
            {r.status !== "published" && <Button size="small" onClick={() => update.mutate({ id: r.id, status: "published" })}>Approve</Button>}
            {r.status !== "hidden" && <Button size="small" variant="secondary" onClick={() => update.mutate({ id: r.id, status: "hidden" })}>Hide</Button>}
            <Button size="small" variant="transparent" onClick={() => { setReplying(r.id); setReply(r.reply || "") }}>{r.reply ? "Edit reply" : "Reply"}</Button>
          </div>
        </div>
      ))}

      <Pager page={page} pageSize={PAGE} count={count} onPage={setPage} />
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Reviews", icon: Star })
export default ReviewsPage
