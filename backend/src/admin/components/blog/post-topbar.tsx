import { Adjustments, ArrowLeft, Eye } from "@medusajs/icons"
import { Badge, Button, IconButton, Text } from "@medusajs/ui"
import { Link } from "react-router-dom"
import { postState, type Form } from "../../lib/blog-form"

/** The strip across the top of the post screen: back, where the post stands, and the few things you do next. */
export default function PostTopbar({
  form, state, score, dirty, saving, onPreview, onDetails, onPublish, onSave,
}: {
  form: Pick<Form, "status" | "published_at">
  state: string
  score: { done: number; total: number; all: boolean }
  dirty: boolean
  saving: boolean
  onPreview: () => void
  onDetails: () => void
  onPublish: () => void
  onSave: () => void
}) {
  const st = postState(form)
  const live = st !== "draft"
  return (
    <div className="sticky top-0 z-[1] -mx-4 flex flex-wrap items-center justify-between gap-3 border-b border-ui-border-base bg-ui-bg-subtle/95 px-4 py-3 backdrop-blur-sm">
      <div className="flex min-w-0 items-center gap-3">
        <IconButton asChild size="small" variant="transparent">
          <Link to="/blog" aria-label="Back to all posts"><ArrowLeft /></Link>
        </IconButton>
        <Badge size="2xsmall" color={st === "live" ? "green" : st === "scheduled" ? "blue" : "grey"}>
          {st === "live" ? "Published" : st === "scheduled" ? "Scheduled" : "Draft"}
        </Badge>
        <Text size="small" className="truncate text-ui-fg-muted" aria-live="polite">{state}</Text>
      </div>
      <div className="flex items-center gap-2">
        <Button size="small" variant="transparent" onClick={onPreview}><Eye /> Preview</Button>
        <Button size="small" variant="transparent" onClick={onDetails}><Adjustments /> Details</Button>
        {live ? (
          <>
            <Button size="small" variant="secondary" onClick={onPublish}>Publishing</Button>
            <Button size="small" onClick={onSave} isLoading={saving} disabled={!dirty}>Save changes</Button>
          </>
        ) : (
          <Button size="small" onClick={onPublish}>
            Publish
            <span className={`ml-1 rounded-full px-1.5 text-[11px] font-semibold ${score.all ? "bg-ui-tag-green-bg text-ui-tag-green-text" : "bg-ui-tag-orange-bg text-ui-tag-orange-text"}`}>
              {score.done}/{score.total}
            </span>
          </Button>
        )}
      </div>
    </div>
  )
}
