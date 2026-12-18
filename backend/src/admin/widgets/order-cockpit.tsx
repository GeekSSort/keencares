import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { ArrowUpRightMini, Check, Phone, TruckFast } from "@medusajs/icons"
import { Badge, Button, Container, Input, Skeleton, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"
import { bookCourier, Courier, COURIER_NAMES, courierName, COURIERS, decide, getOrderKc, markDeliveredByHand, openPrint, restock, RISK_COLOR, RISK_LABEL, syncCouriers, taka } from "../lib/kc"

const STEPS = [
  { key: "placed", label: "Placed" },
  { key: "confirmed", label: "Confirmed" },
  { key: "shipped", label: "With courier" },
  { key: "delivered", label: "Delivered" },
] as const
const ADV_KEY = "kc-order-advanced"
// Medusa UI tag tokens, so every block flips with dark mode
const TONE = {
  cancelled: "bg-ui-tag-red-bg border-ui-tag-red-border",
  returned: "bg-ui-tag-red-bg border-ui-tag-red-border",
  placed: "bg-ui-tag-orange-bg border-ui-tag-orange-border",
  confirmed: "bg-ui-bg-highlight border-ui-border-interactive",
  shipped: "bg-ui-bg-subtle border-ui-border-base",
  delivered: "bg-ui-tag-green-bg border-ui-tag-green-border",
} as const
const linkButton = "txt-compact-small-plus inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 outline-hidden transition-[background-color,transform] duration-200 focus-visible:shadow-borders-focus active:scale-[0.98]"
const caption = "txt-compact-xsmall-plus text-ui-fg-muted"

/**
 * One clear panel at the top of every order: where it is, what to do next, the money in plain words.
 * Medusa's own sections (payments, fulfilment, JSON…) are folded away under "Advanced".
 */
const OrderCockpit = ({ data: order }: DetailWidgetProps<AdminOrder>) => {
  const qc = useQueryClient()
  const prompt = usePrompt()
  const root = useRef<HTMLDivElement>(null)
  const [note, setNote] = useState("")
  const [advanced, setAdvanced] = useState(() => localStorage.getItem(ADV_KEY) === "1")
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: ["kc-order", order.id], queryFn: () => getOrderKc(order.id) })

  // fold Medusa's default sections (everything after this panel in the main column)
  useEffect(() => {
    localStorage.setItem(ADV_KEY, advanced ? "1" : "0")
    const el = root.current
    const column = el?.closest(".flex.w-full.min-w-0.flex-col") as HTMLElement | null
    if (!el || !column) return
    const mine = [...column.children].find((c) => c.contains(el))
    // side column: Medusa's own "Customer" card repeats what the panel shows
    const sideCustomer = () =>
      [...document.querySelectorAll("h2")].find((h) => h.textContent?.trim() === "Customer")?.closest(".shadow-elevation-card-rest") as HTMLElement | null
    const apply = () => {
      ;[...column.children].forEach((c) => c !== mine && ((c as HTMLElement).style.display = advanced ? "" : "none"))
      const sc = sideCustomer()
      if (sc) sc.style.display = advanced ? "" : "none"
    }
    apply()
    const mo = new MutationObserver(apply)
    mo.observe(column, { childList: true })
    const t = setTimeout(apply, 600)
    return () => {
      mo.disconnect()
      clearTimeout(t)
    }
  }, [advanced, data])

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["kc-order", order.id] })
    qc.invalidateQueries({ queryKey: ["orders"] })
    qc.invalidateQueries({ queryKey: ["order"] })
  }
  const decideM = useMutation({
    mutationFn: (d: "confirmed" | "cancelled") => decide(order.id, d, note || undefined),
    onSuccess: (_r, d) => { toast.success(d === "confirmed" ? "Confirmed. The customer got an SMS." : "Order cancelled"); refresh() },
    onError: (e: any) => toast.error(e.message),
  })
  const bookM = useMutation({
    mutationFn: (c: Courier) => bookCourier(order.id, c, note || undefined),
    onSuccess: (r) => { toast.success(`Booked with ${courierName(r.courier.name)} · ${r.courier.tracking_code}`); refresh() },
    onError: (e: any) => toast.error(e.message),
  })
  const syncM = useMutation({
    mutationFn: syncCouriers,
    onSuccess: (r) => { toast.success(r.changed ? "Status updated" : "No change from the courier yet"); refresh() },
    onError: (e: any) => toast.error("Could not reach the courier", { description: e?.message }),
  })
  // marking delivered by hand: which courier it really was, and the tracking number from their panel
  const [handOpen, setHandOpen] = useState(false)
  const [handCourier, setHandCourier] = useState<Courier | "other" | null>(null)
  const [handOther, setHandOther] = useState("")
  const [handTracking, setHandTracking] = useState("")
  const deliverM = useMutation({
    mutationFn: (v: { courier?: string; tracking?: string }) => markDeliveredByHand(order.id, v),
    onSuccess: () => {
      toast.success("Marked delivered. The customer got the thank-you SMS.")
      setHandOpen(false); setHandOther(""); setHandTracking("")
      refresh()
    },
    onError: (e: any) => toast.error("Could not mark it delivered", { description: e?.message }),
  })
  const restockM = useMutation({
    mutationFn: (undo: boolean) => restock(order.id, undo),
    onSuccess: (r, undo) => {
      if (undo) toast.success(`${r.pieces} pieces taken off the shelf again`, { description: r.short ? `${r.short} were no longer on the shelf. Check the count on Inventory.` : undefined })
      else toast.success(r.pieces ? `${r.pieces} pieces back on the shelf` : "Marked as back", { description: [r.uncounted?.length ? `Not counted, so unchanged: ${r.uncounted.join(", ")}` : "", r.failed?.length ? `Could not add: ${r.failed.join(", ")}. Correct those on Inventory.` : ""].filter(Boolean).join(" ") || undefined })
      refresh()
    },
    onError: (e: any) => toast.error("Stock not changed", { description: e?.message }),
  })
  const goodsBack = async () => {
    if (await prompt({ title: "The parcel is back in your hands?", description: "Its pieces are added to the shelf count. Press No if you already counted them in on Inventory.", confirmText: "Yes, add to stock", cancelText: "No" })) restockM.mutate(false)
  }
  const cancel = async () => {
    if (await prompt({ title: "Cancel this order?", description: "The customer gets an SMS saying it was cancelled.", confirmText: "Cancel order", cancelText: "Keep order" })) decideM.mutate("cancelled")
  }


  if (isError) {
    return (
      <Container ref={root as any} className="flex items-center justify-between gap-4 p-6">
        <Text size="small" className="text-ui-fg-subtle">Could not load this order's panel.</Text>
        <Button size="small" variant="secondary" onClick={() => refetch()}>Try again</Button>
      </Container>
    )
  }
  if (isLoading || !data) {
    return (
      <Container ref={root as any} className="space-y-5 p-6" aria-busy="true" aria-label="Loading order">
        <Skeleton className="h-7 w-44" />
        <Skeleton className="h-8 w-full" />
        <Skeleton className="h-28 w-full rounded-xl" />
      </Container>
    )
  }

  const d = data
  const offered = Object.keys(d.couriers) as Courier[]
  // "Delivered by hand" offers those, plus the courier that already holds this parcel (a hidden one may); it starts on that one
  const holder = d.courier?.name && COURIERS.includes(d.courier.name) ? d.courier.name : null
  const handChoices = holder && !offered.includes(holder) ? [holder, ...offered] : offered
  const handPick = handCourier ?? holder ?? offered[0] ?? "other"
  const at = STEPS.findIndex((s) => s.key === d.stage)
  const first = d.customer.name.split(" ")[0] || "the customer"
  const tel = d.customer.phone ? d.customer.phone.replace(/^\+?88/, "") : ""
  const wa = tel ? `https://wa.me/88${tel}` : ""

  // ---- the one thing to do now ----
  let next: { title: string; body: React.ReactNode }
  if (d.stage === "cancelled") {
    next = { title: "This order is cancelled", body: <Text size="small">Nothing to do. {d.staff_note ? `Note: ${d.staff_note}` : ""}</Text> }
  } else if (d.stage === "returned") {
    next = {
      title: `${courierName(d.courier?.name)} cancelled or returned this parcel`,
      body: (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-ui-bg-base px-3 py-1.5 font-mono text-[14px] font-semibold text-ui-fg-base shadow-borders-base">{d.courier?.tracking_code}</span>
            <Badge size="2xsmall" color="red">{d.courier?.courier_status || d.courier?.status}</Badge>
          </div>
          <Text size="small" className="max-w-[65ch]">
            {d.restocked != null ? (d.restocked ? `The goods are back on the shelf (${d.restocked} pieces added).` : "The goods are marked as back. Their stock is not counted, so no number changed.") : `When the parcel is really back in the shop, press "Goods are back". Call ${first} if you need to know what happened.`}
            {d.paid && !d.cod ? " The customer already paid: refund them separately." : ""}
          </Text>
          <div className="flex flex-wrap gap-2">
            {tel && <a href={`tel:${tel}`} className={`${linkButton} bg-ui-bg-base text-ui-fg-base shadow-buttons-neutral hover:bg-ui-bg-base-hover`}><Phone /> Call {tel}</a>}
            {d.restocked != null ? (
              <Button size="small" variant="secondary" isLoading={restockM.isPending} onClick={() => restockM.mutate(true)}>Undo: not back after all</Button>
            ) : (
              <>
                <Button size="small" isLoading={restockM.isPending} onClick={goodsBack}>Goods are back: add to stock</Button>
                <Button size="small" variant="secondary" isLoading={deliverM.isPending} onClick={() => setHandOpen(true)}>Delivered by hand</Button>
              </>
            )}
          </div>
        </div>
      ),
    }
  } else if (d.stage === "placed") {
    next = {
      title: `Step 1 · Call ${first} to confirm`,
      body: (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {tel && <a href={`tel:${tel}`} className={`${linkButton} bg-ui-button-inverted tabular-nums text-ui-fg-on-color hover:bg-ui-button-inverted-hover`}><Phone /> Call {tel}</a>}
            {wa && <a href={wa} target="_blank" rel="noreferrer" className={`${linkButton} bg-ui-bg-base text-ui-fg-base shadow-buttons-neutral hover:bg-ui-bg-base-hover`}>WhatsApp <ArrowUpRightMini /></a>}
            <Badge size="2xsmall" color={RISK_COLOR[d.risk.level]}>{RISK_LABEL[d.risk.level]} · {d.risk.score}/100</Badge>
          </div>
          <Text size="xsmall" className="text-ui-fg-subtle">{d.risk.reasons.join(" · ")}</Text>
          <Text size="xsmall" className="max-w-[65ch] text-ui-fg-subtle">The customer also got an SMS link. If they tap it, this step completes by itself.</Text>
          <Input size="small" placeholder="Note from the call (optional)" aria-label="Note from the call" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <Button size="small" isLoading={decideM.isPending && decideM.variables === "confirmed"} onClick={() => decideM.mutate("confirmed")}><Check /> Customer confirmed</Button>
            <Button size="small" variant="secondary" isLoading={decideM.isPending && decideM.variables === "cancelled"} onClick={cancel}>Cancel order</Button>
            <Button size="small" variant="secondary" isLoading={deliverM.isPending} onClick={() => setHandOpen(true)}>Delivered by hand</Button>
          </div>
        </div>
      ),
    }
  } else if (d.stage === "confirmed") {
    const none = !offered.some((c) => d.couriers[c])
    next = {
      title: "Step 2 · Pack it and book the courier",
      body: (
        <div className="flex flex-col gap-3">
          <Text size="small" className="max-w-[65ch]">Print the packing slip, pack the items, then book. The tracking number is texted to {first} automatically.</Text>
          <div className="flex flex-wrap gap-2">
            <Button size="small" variant="secondary" onClick={() => openPrint("slip", [order.id])}>Print packing slip</Button>
            {offered.map((c) => (
              <Button key={c} size="small" disabled={!d.couriers[c]} isLoading={bookM.isPending && bookM.variables === c} onClick={() => bookM.mutate(c)}>
                <TruckFast /> Book {COURIER_NAMES[c]}
              </Button>
            ))}
            <Button size="small" variant="secondary" isLoading={deliverM.isPending} onClick={() => setHandOpen(true)}>Delivered by hand</Button>
          </div>
          {none && <Text size="xsmall" className="text-ui-fg-muted">Add a courier's keys on Courier settings to book from here.</Text>}
        </div>
      ),
    }
  } else if (d.stage === "shipped") {
    next = {
      title: `Step 3 · On the way with ${courierName(d.courier?.name)}`,
      body: (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-ui-bg-base px-3 py-1.5 font-mono text-[14px] font-semibold text-ui-fg-base shadow-borders-base">{d.courier?.tracking_code}</span>
            <Badge size="2xsmall" color="grey">{d.courier?.courier_status || d.courier?.status}</Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="small" variant="secondary" onClick={() => openPrint("label", [order.id])}>Print label</Button>
            {d.courier?.tracking_url && <a href={d.courier.tracking_url} target="_blank" rel="noreferrer" className={`${linkButton} bg-ui-bg-base text-ui-fg-base shadow-buttons-neutral hover:bg-ui-bg-base-hover`}>Courier tracking <ArrowUpRightMini /></a>}
            <Button size="small" variant="secondary" isLoading={syncM.isPending} onClick={() => syncM.mutate()}>Check status now</Button>
            <Button size="small" variant="secondary" isLoading={deliverM.isPending} onClick={() => setHandOpen(true)}>Delivered by hand</Button>
          </div>
          <Text size="xsmall" className="max-w-[65ch] text-ui-fg-muted">Checked automatically every 30 minutes. When it's delivered, the cash is recorded and {first} gets a thank-you SMS.</Text>
        </div>
      ),
    }
  } else {
    next = { title: "Delivered. All done.", body: <Text size="small">{d.cod ? `Cash ${taka(d.money.total)} collected by the courier.` : "Paid online."} {first} was asked for a review.</Text> }
  }

  return (
    <div ref={root} className="flex flex-col gap-3">
      <Container className="overflow-hidden p-0">
        {/* title + progress */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 pt-5">
          <div>
            <p className="text-[24px] font-semibold leading-none tracking-tight tabular-nums text-ui-fg-base">Order #{d.display_id}</p>
            <Text size="xsmall" className="mt-1.5 tabular-nums text-ui-fg-muted">{new Date(d.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</Text>
          </div>
          <div className="flex gap-2">
            <Button size="small" variant="secondary" onClick={() => openPrint("invoice", [order.id])}>Invoice</Button>
            {!["cancelled", "returned", "delivered"].includes(d.stage) && (
              <>
                <Button size="small" variant="secondary" onClick={() => openPrint("slip", [order.id])}>Packing slip</Button>
                <Button size="small" variant="secondary" onClick={() => openPrint("label", [order.id])}>Label</Button>
              </>
            )}
          </div>
        </div>
        {d.stage !== "cancelled" && d.stage !== "returned" && (
          <ol className="grid grid-cols-4 gap-1 px-6 py-5">
            {STEPS.map((s, i) => (
              <li key={s.key} aria-current={i === at ? "step" : undefined} className="relative flex flex-col items-center text-center">
                {i > 0 && <span className={`absolute right-1/2 top-3 h-0.5 w-full ${i <= at ? "bg-ui-bg-interactive" : "bg-ui-border-base"}`} />}
                <span className={`relative z-10 flex h-6 w-6 items-center justify-center rounded-full text-[12px] font-semibold tabular-nums ${i <= at ? "bg-ui-bg-interactive text-ui-fg-on-color" : i === at + 1 ? "bg-[#BDEB3B] text-[#10201A]" : "bg-ui-bg-base text-ui-fg-muted shadow-borders-base"}`}>{i <= at ? <Check /> : i + 1}</span>
                <span className={`txt-compact-xsmall-plus mt-1.5 ${i <= at ? "text-ui-fg-base" : "text-ui-fg-muted"}`}>{s.label}</span>
              </li>
            ))}
          </ol>
        )}
        {/* next step */}
        <div className={`mx-4 mb-4 rounded-xl border p-4 ${d.stage === "cancelled" || d.stage === "returned" ? "mt-5" : ""} ${TONE[d.stage]}`}>
          <p className="mb-2 text-[16px] font-semibold tracking-tight text-ui-fg-base">{next.title}</p>
          {next.body}
        </div>
        {handOpen && !["cancelled", "delivered"].includes(d.stage) && (
          <div className="mx-4 mb-4 rounded-xl border border-ui-border-base bg-ui-bg-subtle p-4" data-testid="hand-delivery-form">
            <p className="mb-3 text-[16px] font-semibold tracking-tight text-ui-fg-base">Delivered by hand</p>
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1">
                <Text size="xsmall" className="text-ui-fg-subtle">Which courier?</Text>
                <div className="flex gap-1.5">
                  {([...handChoices, "other"] as const).map((c) => (
                    <button key={c} type="button" onClick={() => setHandCourier(c)}
                      className={`txt-compact-small-plus h-8 rounded-full px-3 ${handPick === c ? "bg-ui-bg-highlight text-ui-fg-interactive shadow-[0_0_0_2px_#00873F]" : "bg-ui-bg-base text-ui-fg-subtle hover:bg-ui-bg-subtle-hover"}`}>
                      {c === "other" ? "Other" : COURIER_NAMES[c]}
                    </button>
                  ))}
                </div>
              </div>
              {handPick === "other" && (
                <div className="space-y-1">
                  <Text size="xsmall" className="text-ui-fg-subtle">Courier name</Text>
                  <Input size="small" value={handOther} onChange={(e) => setHandOther(e.target.value)} placeholder="e.g. RedX" className="w-40" />
                </div>
              )}
              <div className="space-y-1">
                <Text size="xsmall" className="text-ui-fg-subtle">Tracking ID (from the courier's panel, optional)</Text>
                <Input size="small" value={handTracking} onChange={(e) => setHandTracking(e.target.value)} placeholder="e.g. 8345H291" className="w-56 font-mono" />
              </div>
              <div className="flex gap-2">
                <Button size="small" isLoading={deliverM.isPending} onClick={() => deliverM.mutate({ courier: handPick === "other" ? handOther.trim() : handPick, tracking: handTracking.trim() })}>Mark delivered</Button>
                <Button size="small" variant="secondary" onClick={() => setHandOpen(false)}>Cancel</Button>
              </div>
            </div>
            <Text size="xsmall" className="mt-3 max-w-[65ch] text-ui-fg-muted">The cash is recorded as collected and the customer gets the thank-you SMS. With a tracking ID the parcel is also marked shipped, so the order's history stays true.</Text>
          </div>
        )}
      </Container>

      <div className="grid gap-3 md:grid-cols-2">
        <Container className="p-5">
          <p className={caption}>Customer</p>
          <p className="mt-1 text-[16px] font-semibold text-ui-fg-base">{d.customer.name || "No name given"}</p>
          {d.customer.phone && <a href={`tel:${tel}`} className="txt-compact-small-plus tabular-nums text-ui-fg-interactive hover:text-ui-fg-interactive-hover">{tel}</a>}
          <Text size="small" className="mt-1">{d.customer.address}</Text>
          {d.customer.city && <Badge size="2xsmall" className="mt-1">{d.customer.city}</Badge>}
          {d.customer.email && <Text size="xsmall" className="mt-2 text-ui-fg-muted">{d.customer.email}</Text>}
          {d.rider_note && (
            <div className="mt-3 rounded-lg border border-ui-tag-orange-border bg-ui-tag-orange-bg px-3 py-2">
              <p className={caption}>Note for the rider</p>
              <Text size="small">{d.rider_note}</Text>
            </div>
          )}
          <Text size="xsmall" className="mt-3 tabular-nums text-ui-fg-muted">{d.risk.orders} earlier order(s) from this number</Text>
        </Container>
        <Container className="p-5">
          <p className={caption}>Money</p>
          <p className="mt-1 text-[16px] font-semibold tabular-nums text-ui-fg-base">
            {d.stage === "cancelled" || (d.stage === "returned" && !d.paid) ? "Nothing to collect" : d.cod ? (d.paid ? `Cash ${taka(d.money.total)} collected` : `Collect ${taka(d.money.total)} in cash`) : `Paid ${taka(d.money.total)} by ${d.payment_label}`}
          </p>
          <dl className="mt-3 flex flex-col gap-1 text-[13px] tabular-nums">
            <div className="flex justify-between"><dt className="text-ui-fg-subtle">Items</dt><dd>{taka(d.money.items)}</dd></div>
            {d.money.discount > 0 && <div className="flex justify-between"><dt className="text-ui-fg-subtle">Discount</dt><dd>−{taka(d.money.discount)}</dd></div>}
            <div className="flex justify-between"><dt className="text-ui-fg-subtle">Delivery</dt><dd>{d.money.delivery ? taka(d.money.delivery) : "Free"}</dd></div>
            <div className="mt-1 flex justify-between border-t border-ui-border-base pt-1.5 font-semibold"><dt>Total</dt><dd>{taka(d.money.total)}</dd></div>
          </dl>
        </Container>
      </div>

      <Container className="divide-y p-0">
        <div className="px-5 py-3">
          <Text size="small" weight="plus" className="tabular-nums">Items ({d.items.reduce((n, i) => n + i.quantity, 0)})</Text>
        </div>
        {d.items.map((i) => (
          <div key={i.id} className="flex items-center gap-3 px-5 py-3">
            {i.thumbnail ? <img src={i.thumbnail} alt="" className="h-11 w-11 rounded-lg border border-ui-border-base bg-white object-contain" /> : <div className="h-11 w-11 rounded-lg bg-ui-bg-subtle" />}
            <div className="min-w-0 flex-1">
              <Text size="small" weight="plus" className="truncate">{i.title}</Text>
              <Text size="xsmall" className="text-ui-fg-muted">{[i.variant, i.bundle && `Bundle: ${i.bundle}`].filter(Boolean).join(" · ")}</Text>
            </div>
            <Text size="small" className="tabular-nums"><span className="text-ui-fg-muted">{i.quantity} ×</span> {taka(i.unit_price)}</Text>
          </div>
        ))}
      </Container>

      <button type="button" aria-expanded={advanced} onClick={() => setAdvanced((a) => !a)} className="txt-compact-small-plus self-start rounded-md px-3 py-1.5 text-ui-fg-subtle outline-hidden transition-colors duration-200 hover:bg-ui-bg-subtle-hover focus-visible:shadow-borders-focus">
        {advanced ? "Hide advanced details" : "Show advanced details (payments, fulfilment, edits, JSON)"}
      </button>
    </div>
  )
}

export const config = defineWidgetConfig({ zone: "order.details.before" })
export default OrderCockpit
