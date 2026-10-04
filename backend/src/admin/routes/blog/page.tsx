import { defineRouteConfig } from "@medusajs/admin-sdk"
import { DocumentText, Plus } from "@medusajs/icons"
import { Badge, Button, Container, Input, Select, Table, Text } from "@medusajs/ui"
import { keepPreviousData, useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Link, useNavigate } from "react-router-dom"
import { Empty, LoadError, PageHead, RowsSkeleton } from "../../components/kc"
import { listPosts } from "../../lib/blog"

const PAGE = 20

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
      <PageHead title="Blog" hint="Write articles for the shop. Published posts appear at /blog.">
        <Button size="small" onClick={() => navigate("/blog/new")}>
          <Plus /> New post
        </Button>
      </PageHead>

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
        <div className="w-40">
          <Select size="small" value={status} onValueChange={(v) => { setStatus(v); setPage(0) }}>
            <Select.Trigger><Select.Value /></Select.Trigger>
            <Select.Content>
              <Select.Item value="all">All posts</Select.Item>
              <Select.Item value="published">Published</Select.Item>
              <Select.Item value="draft">Drafts</Select.Item>
            </Select.Content>
          </Select>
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
          <Table>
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
                  <Table.Cell>{p.lang === "bn" ? "বাংলা" : "English"}</Table.Cell>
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
