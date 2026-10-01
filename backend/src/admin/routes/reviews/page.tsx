import { defineRouteConfig } from "@medusajs/admin-sdk"
import { Star } from "@medusajs/icons"
import { Badge, Button, Container, Heading, Input, Text, Textarea, toast } from "@medusajs/ui"
import { keepPreviousData, useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { Link } from "react-router-dom"
import { sdk } from "../../lib/sdk"

type Review = {
  id: string; name: string; phone: string | null; rating: number; title: string | null; body: string | null
  images: string[] | null; verified: boolean; status: "pending" | "published" | "hidden"; reply: string | null
  helpful: number; created_at: string; product: { id: string; title: string; thumbnail: string | null } | null
}
const TABS = ["pending", "published", "hidden", "all"] as const
const PAGE = 20

const Stars = ({ n }: { n: number }) => (
  <span className="text-[15px] tracking-tight" aria-label={`${n} stars`}>
    <span style={{ color: "#f5a524" }}>{"★".repeat(n)}</span><span className="text-ui-fg-disabled">{"★".repeat(5 - n)}</span>
  </span>
)

const ReviewsPage = () => {
  const qc = useQueryClient()
  const [tab, setTab] = useState<(typeof TABS)[number]>("pending")
  const [q, setQ] = useState("")
  const [page, setPage] = useState(0)
  const [replying, setReplying] = useState<string | null>(null)
  const [reply, setReply] = useState("")
  const { data, isLoading } = useQuery({
    queryKey: ["kc-reviews", tab, q, page],
    queryFn: () => sdk.client.fetch<{ reviews: Review[]; count: number; pending_count: number }>("/admin/kc/reviews", {
      query: { status: tab, q: q || undefined, limit: PAGE, offset: page * PAGE },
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
      <div className="flex items-center justify-between px-6 py-4">
        <div>
          <Heading level="h1">Reviews</Heading>
          <Text size="small" className="text-ui-fg-subtle">Verified buyers are published automatically. Others wait here for approval. Review text can't be edited — only approved, hidden or replied to.</Text>
        </div>
      </div>
      <div className="flex flex-wrap items-center gap-2 px-6 py-3">
        {TABS.map((t) => (
          <button key={t} onClick={() => { setTab(t); setPage(0) }}
            className={`txt-compact-small-plus rounded-full px-3 py-1.5 capitalize transition-all ${tab === t ? "bg-ui-button-inverted text-white shadow" : "bg-ui-bg-subtle text-ui-fg-subtle hover:bg-ui-bg-subtle-hover"}`}>
            {t}{t === "pending" && data?.pending_count ? ` · ${data.pending_count}` : ""}
          </button>
        ))}
        <Input size="small" type="search" placeholder="Search name or text" className="ml-auto max-w-[240px]" value={q} onChange={(e) => { setQ(e.target.value); setPage(0) }} />
      </div>

      {!isLoading && !reviews.length && <Text size="small" className="px-6 py-10 text-center text-ui-fg-muted">No reviews here.</Text>}

      {reviews.map((r) => (
        <div key={r.id} className="flex gap-4 px-6 py-4">
          {r.product?.thumbnail ? <img src={r.product.thumbnail} className="h-12 w-12 shrink-0 rounded-md border object-contain" /> : <div className="h-12 w-12 shrink-0 rounded-md bg-ui-bg-subtle" />}
          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <Stars n={r.rating} />
              <Text size="small" weight="plus">{r.name}</Text>
              {r.verified ? <Badge size="2xsmall" color="green">Verified buyer</Badge> : <Badge size="2xsmall" color="grey">Not verified</Badge>}
              <Badge size="2xsmall" color={r.status === "published" ? "green" : r.status === "pending" ? "orange" : "red"}>{r.status}</Badge>
              <Text size="xsmall" className="text-ui-fg-muted">{new Date(r.created_at).toLocaleDateString("en-GB")} · {r.phone} · 👍 {r.helpful}</Text>
            </div>
            {r.product && <Link to={`/products/${r.product.id}`} className="txt-compact-xsmall text-ui-fg-interactive">{r.product.title}</Link>}
            {r.title && <Text size="small" weight="plus">{r.title}</Text>}
            <Text size="small" className="whitespace-pre-line">{r.body}</Text>
            {!!r.images?.length && (
              <div className="flex gap-2 pt-1">
                {r.images.map((u) => <a key={u} href={u} target="_blank" rel="noreferrer"><img src={u} className="h-16 w-16 rounded-md border object-cover" /></a>)}
              </div>
            )}
            {r.reply && replying !== r.id && <div className="mt-1 rounded-md bg-ui-bg-subtle px-3 py-2"><Text size="xsmall" weight="plus">KeenCares replied:</Text><Text size="small">{r.reply}</Text></div>}
            {replying === r.id && (
              <div className="space-y-2 pt-1">
                <Textarea rows={2} value={reply} onChange={(e) => setReply(e.target.value)} placeholder="Public reply shown under the review" />
                <div className="flex gap-2">
                  <Button size="small" isLoading={update.isPending} onClick={() => update.mutate({ id: r.id, reply })}>Post reply</Button>
                  <Button size="small" variant="secondary" onClick={() => setReplying(null)}>Cancel</Button>
                </div>
              </div>
            )}
          </div>
          <div className="flex shrink-0 flex-col gap-2">
            {r.status !== "published" && <Button size="small" onClick={() => update.mutate({ id: r.id, status: "published" })}>Approve</Button>}
            {r.status !== "hidden" && <Button size="small" variant="secondary" onClick={() => update.mutate({ id: r.id, status: "hidden" })}>Hide</Button>}
            <Button size="small" variant="transparent" onClick={() => { setReplying(r.id); setReply(r.reply || "") }}>{r.reply ? "Edit reply" : "Reply"}</Button>
          </div>
        </div>
      ))}

      {count > PAGE && (
        <div className="flex items-center justify-between px-6 py-3">
          <Text size="small" className="text-ui-fg-subtle">{page * PAGE + 1}–{Math.min(count, (page + 1) * PAGE)} of {count}</Text>
          <div className="flex gap-2">
            <Button size="small" variant="secondary" disabled={!page} onClick={() => setPage((p) => p - 1)}>Prev</Button>
            <Button size="small" variant="secondary" disabled={(page + 1) * PAGE >= count} onClick={() => setPage((p) => p + 1)}>Next</Button>
          </div>
        </div>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({ label: "Reviews", icon: Star })
export default ReviewsPage
