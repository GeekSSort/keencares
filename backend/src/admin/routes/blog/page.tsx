import { defineRouteConfig } from "@medusajs/admin-sdk"
import { CheckCircle, DocumentText, PencilSquare, Plus } from "@medusajs/icons"
import { Badge, Button, Container, Input, Table, Text } from "@medusajs/ui"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { useState } from "react"
import type { JSX } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Empty, LoadError, RowsSkeleton } from "../../components/kc"
import { Hero, StatCard, type Tone } from "../../components/visual"
import { listPosts } from "../../lib/blog"

const PAGE = 20
const FILTERS: { key: string; label: string; tone: Tone; icon: JSX.Element }[] = [
  { key: "all", label: "All posts", tone: "blue", icon: <DocumentText /> },
  { key: "published", label: "Published", tone: "green", icon: <CheckCircle /> },
  { key: "draft", label: "Drafts", tone: "orange", icon: <PencilSquare /> },
]

const BlogListPage = () => {
  const navigate = useNavigate()
  const [q, setQ] = useState("")
  const [status, setStatus] = useState("all")
  const [page, setPage] = useState(0)

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ["blog-posts", q, status, page],
    queryFn: () =>
      listPosts({ q: q || undefined, status: status === "all" ? undefined : status, limit: PAGE, offset: page * PAGE }),
    placeholderData: keepPreviousData,
  })

  const posts = data?.posts ?? []
  const count = data?.count ?? 0

  return (
    <Container className="divide-y p-0">
      <Hero icon={<DocumentText />} title="Blog" hint="Write articles for the shop. Published posts appear at /blog.">
        <Button size="small" variant="secondary" data-kc-fab onClick={() => navigate("/blog/new")}>
          <Plus /> New post
        </Button>
      </Hero>

      {/* the cards are the post filter: the open one shows how many posts match, the others just say where they lead */}
      <div role="tablist" aria-label="Show posts" className="grid grid-cols-3 gap-3 px-6 pb-2 max-md:px-4">
        {FILTERS.map((f) => (
          <StatCard key={f.key} tone={f.tone} icon={f.icon} label={f.label} active={status === f.key}
            value={status === f.key ? count : "View"} valueClass={status === f.key ? "" : "md:!text-base !font-medium !text-ui-fg-muted"}
            onClick={() => { setStatus(f.key); setPage(0) }} />
        ))}
      </div>

      <div className="flex flex-wrap items-center gap-3 px-6 py-4">
        <div className="w-full max-w-xs">
          <Input
            type="search"
            size="small"
            placeholder="Search titles"
            aria-label="Search posts"
            value={q}
            onChange={(e) => {
              setQ(e.target.value)
              setPage(0)
            }}
          />
        </div>
      </div>

      {isError ? (
        <LoadError what="posts" onRetry={() => refetch()} />
      ) : isLoading ? (
        <RowsSkeleton />
      ) : posts.length === 0 ? (
        <Empty title={q || status !== "all" ? "No posts match" : "No posts yet"} hint={q || status !== "all" ? undefined : "Articles help shoppers choose and bring visitors from search."}>
          <Button size="small" variant="secondary" onClick={() => navigate("/blog/new")}>Write a post</Button>
        </Empty>
      ) : (
        <>
          <Table className="kc-blog">
            <Table.Header>
              <Table.Row>
                <Table.HeaderCell>Post</Table.HeaderCell>
                <Table.HeaderCell>Status</Table.HeaderCell>
                <Table.HeaderCell>Language</Table.HeaderCell>
                <Table.HeaderCell>Published</Table.HeaderCell>
                <Table.HeaderCell>Updated</Table.HeaderCell>
              </Table.Row>
            </Table.Header>
            <Table.Body>
              {posts.map((p) => (
                <Table.Row key={p.id} className="cursor-pointer" onClick={() => navigate(`/blog/${p.id}`)}>
                  <Table.Cell>
                    <Link to={`/blog/${p.id}`} className="flex items-center gap-3 py-1" onClick={(e) => e.stopPropagation()}>
                      <div className="h-10 w-14 shrink-0 overflow-hidden rounded-md bg-ui-bg-subtle">
                        {p.cover_image && <img src={p.cover_image} alt="" className="h-full w-full object-cover" />}
                      </div>
                      <div className="min-w-0">
                        <Text size="small" weight="plus" className="truncate">{p.title}</Text>
                        <Text size="xsmall" className="truncate text-ui-fg-muted">/blog/{p.slug}</Text>
                      </div>
                    </Link>
                  </Table.Cell>
                  <Table.Cell>
                    <Badge size="2xsmall" color={p.status === "published" ? "green" : "grey"}>
                      {p.status === "published" ? "Published" : "Draft"}
                    </Badge>
                  </Table.Cell>
                  <Table.Cell><Badge size="2xsmall" color={p.lang === "bn" ? "purple" : "blue"}>{p.lang === "bn" ? "বাংলা" : "English"}</Badge></Table.Cell>
                  <Table.Cell>{p.published_at ? new Date(p.published_at).toLocaleDateString() : "—"}</Table.Cell>
                  <Table.Cell>{new Date(p.updated_at).toLocaleDateString()}</Table.Cell>
                </Table.Row>
              ))}
            </Table.Body>
          </Table>
          <Table.Pagination
            count={count}
            pageSize={PAGE}
            pageIndex={page}
            pageCount={Math.max(1, Math.ceil(count / PAGE))}
            canPreviousPage={page > 0}
            canNextPage={(page + 1) * PAGE < count}
            previousPage={() => setPage((n) => n - 1)}
            nextPage={() => setPage((n) => n + 1)}
          />
        </>
      )}
    </Container>
  )
}

export const config = defineRouteConfig({
  label: "Blog",
  icon: DocumentText,
})

export default BlogListPage
