import { Button, Checkbox, Drawer, Input, Text } from "@medusajs/ui"
import { useState } from "react"
import { T, useT } from "../lib/lang"
import { usePhoneStep } from "../lib/phone-step"
import { useShopProducts } from "./category-products"

/**
 * "Which products are on this offer page": every product with a tick box and a search box. Ticking adds a product at the end, so the page
 * shows them in the order they were ticked. Nothing is saved here: Done hands the list back to the form, which saves it with the page.
 */
export default function OfferProducts({ chosen, onDone, onClose }: { chosen: string[]; onDone: (ids: string[]) => void; onClose: () => void }) {
  const t = useT()
  const { data, isLoading } = useShopProducts()
  const [ids, setIds] = useState<string[]>(chosen)
  const [q, setQ] = useState("")
  const [onlyPicked, setOnlyPicked] = useState(false)
  usePhoneStep(true, t("Choose products", "পণ্য বাছুন"), onClose)
  const picked = new Set(ids)
  const words = q.trim().toLowerCase()
  const shown = (data ?? []).filter((p) => (!words || p.title.toLowerCase().includes(words)) && (!onlyPicked || picked.has(p.id)))
  const toggle = (id: string, on: boolean) => setIds((now) => (on ? [...now.filter((x) => x !== id), id] : now.filter((x) => x !== id)))

  return (
    <Drawer open onOpenChange={(open) => { if (!open) onClose() }}>
      <Drawer.Content>
        <Drawer.Header>
          <Drawer.Title>{t("Products on this page", "এই পেজের পণ্য")}</Drawer.Title>
          <Drawer.Description><T en="Tick the products for the offer, then Done. They show in the order you tick them." bn="অফারের পণ্যে টিক দিন, তারপর Done। যে ক্রমে টিক দেবেন সেই ক্রমে দেখাবে।" /></Drawer.Description>
        </Drawer.Header>
        <Drawer.Body className="flex min-h-0 flex-col gap-3">
          <Input type="search" autoComplete="off" placeholder={t("Search a product", "পণ্য খুঁজুন")} aria-label={t("Search a product", "পণ্য খুঁজুন")} value={q} onChange={(e) => setQ(e.target.value)} />
          <label className="flex items-center gap-2 txt-compact-small">
            <Checkbox checked={onlyPicked} onCheckedChange={(v) => setOnlyPicked(v === true)} />
            <T en={`Show only the ${ids.length} ticked`} bn={`শুধু টিক দেওয়া ${ids.length}টি দেখান`} />
          </label>
          <div className="min-h-0 flex-1 overflow-y-auto rounded-lg border">
            {isLoading ? (
              <Text size="small" className="p-4 text-ui-fg-muted"><T en="Loading the products…" bn="পণ্য আনা হচ্ছে…" /></Text>
            ) : !shown.length ? (
              <Text size="small" className="p-4 text-ui-fg-muted"><T en="No product found." bn="কোনো পণ্য পাওয়া যায়নি।" /></Text>
            ) : (
              <ul className="divide-y">
                {shown.map((p) => (
                  <li key={p.id}>
                    <label className="flex min-h-12 cursor-pointer items-center gap-3 px-3 py-2 hover:bg-ui-bg-base-hover">
                      <Checkbox checked={picked.has(p.id)} onCheckedChange={(v) => toggle(p.id, v === true)} />
                      {p.thumbnail ? <img src={p.thumbnail} alt="" className="h-10 w-10 shrink-0 rounded-md bg-ui-bg-subtle object-contain" /> : <span aria-hidden className="h-10 w-10 shrink-0 rounded-md bg-ui-bg-subtle" />}
                      <span className="min-w-0 flex-1 truncate txt-compact-medium">{p.title}</span>
                      {picked.has(p.id) && <span className="shrink-0 rounded-full bg-ui-tag-green-bg px-2 text-[11px] font-semibold tabular-nums text-ui-tag-green-text">{ids.indexOf(p.id) + 1}</span>}
                    </label>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </Drawer.Body>
        <Drawer.Footer>
          <Text size="small" className="mr-auto text-ui-fg-subtle">{t(`${ids.length} ticked`, `${ids.length}টি টিক দেওয়া`)}</Text>
          <Button variant="secondary" onClick={onClose}><T en="Cancel" bn="বাতিল" /></Button>
          <Button onClick={() => onDone(ids)}><T en="Done" bn="Done" /></Button>
        </Drawer.Footer>
      </Drawer.Content>
    </Drawer>
  )
}
