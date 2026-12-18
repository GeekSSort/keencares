import { Button, Drawer, Input, Label, Text } from "@medusajs/ui"
import { useEffect, useState } from "react"
import { postState, type Form } from "../../lib/blog-form"
import { ChecklistBody } from "./publish-checklist"

/** "Ready to publish?": the checklist, when it goes out (now, or on a date), and the button. For a live post: its date, and Unpublish. */
export default function PublishDrawer({
  open, onOpenChange, form, saving, onPublish, onUnpublish,
}: {
  open: boolean
  onOpenChange: (o: boolean) => void
  form: Form
  saving: boolean
  onPublish: (publishedAt: string) => Promise<void>
  onUnpublish: () => Promise<void>
}) {
  const st = postState(form)
  const [later, setLater] = useState(false)
  const [date, setDate] = useState(form.published_at)
  useEffect(() => {
    if (open) {
      setLater(st === "scheduled")
      setDate(form.published_at)
    }
  }, [open]) // the choice is made again each time the panel opens

  const choice = "flex-1 rounded-lg border px-3 py-2 text-left outline-hidden focus-visible:shadow-borders-focus"
  return (
    <Drawer open={open} onOpenChange={onOpenChange}>
      <Drawer.Content>
        <Drawer.Header>
          <Drawer.Title>{st === "draft" ? "Ready to publish?" : "Publishing"}</Drawer.Title>
          <Drawer.Description className="sr-only">Check the post, choose when it goes out and publish it</Drawer.Description>
        </Drawer.Header>
        <Drawer.Body className="flex flex-col gap-6 overflow-y-auto">
          <ChecklistBody post={form} title="Checklist" />
          <p className="-mt-3 text-sm text-ui-fg-subtle">These are suggestions. You can publish with some of them left, and change the post afterwards.</p>

          {st === "draft" ? (
            <div className="flex flex-col gap-3">
              <Text size="base" weight="plus">When should it go out?</Text>
              <div className="flex gap-2">
                <button type="button" aria-pressed={!later} onClick={() => setLater(false)} className={`${choice} ${!later ? "border-ui-border-interactive bg-ui-bg-highlight" : "border-ui-border-base"}`}>
                  <Text size="small" weight="plus">Now</Text>
                  <Text size="xsmall" className="text-ui-fg-subtle">Readers can see it straight away</Text>
                </button>
                <button type="button" aria-pressed={later} onClick={() => setLater(true)} className={`${choice} ${later ? "border-ui-border-interactive bg-ui-bg-highlight" : "border-ui-border-base"}`}>
                  <Text size="small" weight="plus">On a date</Text>
                  <Text size="xsmall" className="text-ui-fg-subtle">It appears by itself later</Text>
                </button>
              </div>
              {later && (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="when">Date and time</Label>
                  <Input id="when" type="datetime-local" size="small" value={date} onChange={(e) => setDate(e.target.value)} />
                </div>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-2">
              <Text size="base" weight="plus">{st === "scheduled" ? "It will appear on" : "It went live on"}</Text>
              <Input type="datetime-local" size="small" value={date} onChange={(e) => setDate(e.target.value)} aria-label="Publish date" />
              <Text size="xsmall" className="text-ui-fg-subtle">Change the date and press Save date, or take the post off the blog with Unpublish.</Text>
            </div>
          )}
        </Drawer.Body>
        <Drawer.Footer>
          <Drawer.Close asChild><Button size="small" variant="secondary">Not yet</Button></Drawer.Close>
          {st === "draft" ? (
            <Button size="small" isLoading={saving} disabled={later && !date} onClick={() => onPublish(later ? date : "")}>
              {later ? "Schedule post" : "Publish now"}
            </Button>
          ) : (
            <>
              <Button size="small" variant="secondary" isLoading={saving} onClick={() => onUnpublish()}>Unpublish</Button>
              <Button size="small" isLoading={saving} disabled={date === form.published_at} onClick={() => onPublish(date)}>Save date</Button>
            </>
          )}
        </Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}
