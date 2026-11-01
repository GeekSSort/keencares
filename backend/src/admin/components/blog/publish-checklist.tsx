import { CheckCircleSolid, ExclamationCircleSolid } from "@medusajs/icons"
import { Badge, Container, Heading, Text } from "@medusajs/ui"
import { useMemo } from "react"
import { blogChecks, type PostDraft } from "../../lib/blog-check"

/** The score alone ("9 of 11"), for the top bar. */
export function useChecklistScore(post: PostDraft) {
  const { checks } = useMemo(() => blogChecks(post), [post])
  const done = checks.filter((c) => c.ok).length
  return { done, total: checks.length, all: done === checks.length }
}

/** "Before you publish": what a good article has, worked out live from the post, and the contents list readers will see. */
export default function PublishChecklist({ post }: { post: PostDraft }) {
  return (
    <Container className="flex flex-col gap-4 px-6 py-5">
      <ChecklistBody post={post} />
    </Container>
  )
}

export function ChecklistBody({ post, title = "Before you publish" }: { post: PostDraft; title?: string }) {
  const { checks, words, minutes, outline } = useMemo(() => blogChecks(post), [post])
  const done = checks.filter((c) => c.ok).length
  const all = done === checks.length
  const h2 = outline.filter((o) => o.level === 2)

  return (
    <>
      <div className="flex items-center justify-between gap-2">
        <Heading level="h2">{title}</Heading>
        <Badge size="2xsmall" color={all ? "green" : done >= checks.length - 3 ? "orange" : "grey"}>
          {done} of {checks.length}
        </Badge>
      </div>
      <div className="h-1.5 overflow-hidden rounded-full bg-ui-bg-component" aria-hidden>
        <div className="h-full rounded-full bg-ui-tag-green-icon transition-[width] duration-300" style={{ width: `${(done / checks.length) * 100}%` }} />
      </div>
      <Text size="xsmall" className="text-ui-fg-muted">{words} words · about {minutes} min read</Text>

      <ul className="flex flex-col gap-2.5">
        {checks.map((c) => (
          <li key={c.id} className="flex gap-2.5">
            {c.ok ? (
              <CheckCircleSolid className="mt-0.5 shrink-0 text-ui-tag-green-icon" />
            ) : (
              <ExclamationCircleSolid className="mt-0.5 shrink-0 text-ui-tag-orange-icon" />
            )}
            <div className="min-w-0">
              <Text size="small" weight="plus" className={c.ok ? "text-ui-fg-subtle" : "text-ui-fg-base"}>{c.label}</Text>
              {!c.ok && <Text size="xsmall" className="text-pretty text-ui-fg-subtle">{c.hint}</Text>}
            </div>
          </li>
        ))}
      </ul>

      <div className="border-t border-ui-border-base pt-4">
        <Text size="small" weight="plus">Contents readers will see</Text>
        {h2.length >= 2 ? (
          <ol className="mt-2 flex flex-col gap-1 border-l-2 border-ui-border-strong pl-3">
            {h2.map((o, i) => (
              <li key={i}><Text size="xsmall" className="text-ui-fg-subtle">{o.text}</Text></li>
            ))}
          </ol>
        ) : (
          <Text size="xsmall" className="mt-1 text-ui-fg-muted">The list on the left of the article appears once the post has two H2 headings.</Text>
        )}
      </div>
    </>
  )
}
