import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { Badge, Button, Container, Input, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"
import { bookCourier, decide, getOrderKc, openPrint, RISK_COLOR, RISK_LABEL, syncCouriers, taka } from "../lib/kc"

const STEPS = [
  { key: "placed", label: "Placed" },
  { key: "confirmed", label: "Confirmed" },
  { key: "shipped", label: "With courier" },
  { key: "delivered", label: "Delivered" },
] as const
const ADV_KEY = "kc-order-advanced"

/**
 * One clear panel at the top of every order: where it is, what to do next, the money in plain words.
 * Medusa's own sections (payments, fulfilment, JSON…) are folded away under "Advanced".
 */
const OrderCockpit = ({ data: order }: DetailWidgetProps<AdminOrder>) => {
  const qc = useQueryClient()
  const root = useRef<HTMLDivElement>(null)
  const [note, setNote] = useState("")
  const [advanced, setAdvanced] = useState(() => localStorage.getItem(ADV_KEY) === "1")
  const { data, isLoading } = useQuery({ queryKey: ["kc-order", order.id], queryFn: () => getOrderKc(order.id) })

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
    onSuccess: (_r, d) => { toast.success(d === "confirmed" ? "Confirmed — customer got an SMS" : "Order cancelled"); refresh() },
    onError: (e: any) => toast.error(e.message),
  })
  const bookM = useMutation({
    mutationFn: (c: "steadfast" | "pathao") => bookCourier(order.id, c, note || undefined),
    onSuccess: (r) => { toast.success(`Booked with ${r.courier.name} · ${r.courier.tracking_code}`); refresh() },
    onError: (e: any) => toast.error(e.message),
  })
  const syncM = useMutation({ mutationFn: syncCouriers, onSuccess: (r) => { toast.success(r.changed ? "Status updated" : "No change from the courier yet"); refresh() } })

  if (isLoading || !data) {
    return <Container ref={root as any} className="p-6"><Text size="small" className="text-ui-fg-muted">Loading order…</Text></Container>
  }

  const d = data
  const at = STEPS.findIndex((s) => s.key === d.stage)
  const first = d.customer.name.split(" ")[0] || "the customer"
  const tel = d.customer.phone ? d.customer.phone.replace(/^\+?88/, "") : ""
  const wa = tel ? `https://wa.me/88${tel}` : ""

  // ---- the one thing to do now ----
  let next: { tone: string; title: string; body: React.ReactNode }
  if (d.stage === "cancelled") {
    next = { tone: "bg-[#FFE4EE]", title: "This order is cancelled", body: <Text size="small">Nothing to do. {d.staff_note ? `Note: ${d.staff_note}` : ""}</Text> }
  } else if (d.stage === "placed") {
    next = {
      tone: "bg-[#FFF4C2]",
      title: `Step 1 · Call ${first} to confirm`,
      body: (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {tel && <a href={`tel:${tel}`} className="txt-compact-small-plus rounded-full bg-[#10201A] px-4 py-2 text-white">📞 Call {tel}</a>}
            {wa && <a href={wa} target="_blank" rel="noreferrer" className="txt-compact-small-plus rounded-full bg-[#25D366] px-4 py-2 text-white">WhatsApp</a>}
            <Badge size="2xsmall" color={RISK_COLOR[d.risk.level]}>{RISK_LABEL[d.risk.level]} · {d.risk.score}/100</Badge>
          </div>
          <Text size="xsmall" className="text-ui-fg-subtle">{d.risk.reasons.join(" · ")}</Text>
          <Text size="xsmall" className="text-ui-fg-subtle">The customer also got an SMS link — if they tap it, this step completes by itself.</Text>
          <Input size="small" placeholder="Note from the call (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex gap-2">
            <Button size="small" isLoading={decideM.isPending && decideM.variables === "confirmed"} onClick={() => decideM.mutate("confirmed")}>✓ Customer confirmed</Button>
            <Button size="small" variant="secondary" isLoading={decideM.isPending && decideM.variables === "cancelled"} onClick={() => confirm("Cancel this order? The customer gets an SMS.") && decideM.mutate("cancelled")}>Cancel order</Button>
          </div>
        </div>
      ),
    }
  } else if (d.stage === "confirmed") {
    const none = !d.couriers.steadfast && !d.couriers.pathao
    next = {
      tone: "bg-[#E4F7EA]",
      title: "Step 2 · Pack it and book the courier",
      body: (
        <div className="flex flex-col gap-3">
          <Text size="small">Print the packing slip, pack the items, then book. The tracking number is texted to {first} automatically.</Text>
          <div className="flex flex-wrap gap-2">
            <Button size="small" variant="secondary" onClick={() => openPrint("slip", [order.id])}>🖨 Packing slip</Button>
            {(["steadfast", "pathao"] as const).map((c) => (
              <Button key={c} size="small" disabled={!d.couriers[c]} isLoading={bookM.isPending && bookM.variables === c} onClick={() => bookM.mutate(c)}>
                🚚 Book {c === "steadfast" ? "Steadfast" : "Pathao"}
              </Button>
            ))}
          </div>
          {none && <Text size="xsmall" className="text-ui-fg-muted">Add Steadfast or Pathao keys on the server to book from here.</Text>}
        </div>
      ),
    }
  } else if (d.stage === "shipped") {
    next = {
      tone: "bg-[#E3F3FF]",
      title: `Step 3 · On the way with ${d.courier?.name === "pathao" ? "Pathao" : "Steadfast"}`,
      body: (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-white px-3 py-1.5 font-mono text-[15px] font-bold shadow-borders-base">{d.courier?.tracking_code}</span>
            <Badge size="2xsmall" color="blue">{d.courier?.courier_status || d.courier?.status}</Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="small" variant="secondary" onClick={() => openPrint("label", [order.id])}>🖨 Label</Button>
            {d.courier?.tracking_url && <a href={d.courier.tracking_url} target="_blank" rel="noreferrer"><Button size="small" variant="secondary">Courier tracking ↗</Button></a>}
            <Button size="small" variant="secondary" isLoading={syncM.isPending} onClick={() => syncM.mutate()}>Check status now</Button>
          </div>
          <Text size="xsmall" className="text-ui-fg-muted">Checked automatically every 30 minutes. When it's delivered, the cash is recorded and {first} gets a thank-you SMS.</Text>
        </div>
      ),
    }
  } else {
    next = { tone: "bg-[#D4F53C]", title: "Delivered ✓ — all done", body: <Text size="small">{d.cod ? `Cash ${taka(d.money.total)} collected by the courier.` : "Paid online."} {first} was asked for a review.</Text> }
  }

  return (
    <div ref={root} className="flex flex-col gap-3">
      <Container className="overflow-hidden p-0">
        {/* title + progress */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 pt-5">
          <div>
            <p className="text-[26px] font-black leading-none text-ui-fg-base">Order #{d.display_id}</p>
            <Text size="xsmall" className="mt-1 text-ui-fg-muted">{new Date(d.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</Text>
          </div>
          <div className="flex gap-2">
            <Button size="small" variant="secondary" onClick={() => openPrint("invoice", [order.id])}>Invoice</Button>
            {d.stage !== "cancelled" && d.stage !== "delivered" && (
              <>
                <Button size="small" variant="secondary" onClick={() => openPrint("slip", [order.id])}>Packing slip</Button>
                <Button size="small" variant="secondary" onClick={() => openPrint("label", [order.id])}>Label</Button>
              </>
            )}
          </div>
        </div>
        {d.stage !== "cancelled" && (
          <ol className="grid grid-cols-4 gap-1 px-6 py-5">
            {STEPS.map((s, i) => (
              <li key={s.key} className="relative flex flex-col items-center text-center">
                {i > 0 && <span className={`absolute right-1/2 top-3.5 h-1 w-full ${i <= at ? "bg-[#009245]" : "bg-ui-border-base"}`} />}
                <span className={`relative z-10 flex h-7 w-7 items-center justify-center rounded-full border-2 border-[#10201A] text-[12px] font-bold ${i <= at ? "bg-[#009245] text-white" : i === at + 1 ? "bg-[#D4F53C] text-[#10201A]" : "bg-white text-[#10201A]"}`}>{i <= at ? "✓" : i + 1}</span>
                <span className={`txt-compact-xsmall-plus mt-1.5 ${i <= at ? "text-ui-fg-base" : "text-ui-fg-muted"}`}>{s.label}</span>
              </li>
            ))}
          </ol>
        )}
        {/* next step */}
        <div className={`mx-4 mb-4 rounded-xl border-2 border-[#10201A] p-4 ${next.tone}`}>
          <p className="mb-2 text-[16px] font-bold text-[#10201A]">{next.title}</p>
          {next.body}
        </div>
      </Container>

      <div className="grid gap-3 md:grid-cols-2">
        <Container className="p-5">
          <Text size="xsmall" weight="plus" className="uppercase tracking-wide text-ui-fg-muted">Customer</Text>
          <p className="mt-1 text-[16px] font-bold">{d.customer.name || "—"}</p>
          {d.customer.phone && <a href={`tel:${tel}`} className="txt-compact-small-plus text-ui-fg-interactive">{tel}</a>}
          <Text size="small" className="mt-1">{d.customer.address}</Text>
          <Badge size="2xsmall" className="mt-1">{d.customer.city}</Badge>
          {d.customer.email && <Text size="xsmall" className="mt-2 text-ui-fg-muted">{d.customer.email}</Text>}
          {d.rider_note && <p className="mt-3 rounded-lg bg-[#FFF4C2] px-3 py-2 text-[13px]">📝 {d.rider_note}</p>}
          <Text size="xsmall" className="mt-3 text-ui-fg-muted">{d.risk.orders} earlier order(s) from this number</Text>
        </Container>
        <Container className="p-5">
          <Text size="xsmall" weight="plus" className="uppercase tracking-wide text-ui-fg-muted">Money</Text>
          <p className="mt-1 text-[16px] font-bold">
            {d.stage === "cancelled" ? "Nothing to collect" : d.cod ? (d.paid ? `Cash ${taka(d.money.total)} collected` : `Collect ${taka(d.money.total)} in cash`) : `Paid ${taka(d.money.total)} by ${d.payment_label}`}
          </p>
          <dl className="mt-3 flex flex-col gap-1 text-[13px]">
            <div className="flex justify-between"><dt className="text-ui-fg-subtle">Items</dt><dd>{taka(d.money.items)}</dd></div>
            {d.money.discount > 0 && <div className="flex justify-between"><dt className="text-ui-fg-subtle">Discount</dt><dd>−{taka(d.money.discount)}</dd></div>}
            <div className="flex justify-between"><dt className="text-ui-fg-subtle">Delivery</dt><dd>{d.money.delivery ? taka(d.money.delivery) : "Free"}</dd></div>
            <div className="mt-1 flex justify-between border-t border-ui-border-base pt-1.5 font-bold"><dt>Total</dt><dd>{taka(d.money.total)}</dd></div>
          </dl>
        </Container>
      </div>

      <Container className="divide-y p-0">
        <div className="flex items-center justify-between px-5 py-3">
          <Text size="small" weight="plus">Items ({d.items.reduce((n, i) => n + i.quantity, 0)})</Text>
        </div>
        {d.items.map((i) => (
          <div key={i.id} className="flex items-center gap-3 px-5 py-3">
            {i.thumbnail ? <img src={i.thumbnail} className="h-11 w-11 rounded-lg border bg-white object-contain" /> : <div className="h-11 w-11 rounded-lg bg-ui-bg-subtle" />}
            <div className="min-w-0 flex-1">
              <Text size="small" weight="plus" className="truncate">{i.title}</Text>
              <Text size="xsmall" className="text-ui-fg-muted">{[i.variant, i.bundle && `Bundle: ${i.bundle}`].filter(Boolean).join(" · ")}</Text>
            </div>
            <Text size="small"><span className="text-ui-fg-muted">{i.quantity} ×</span> {taka(i.unit_price)}</Text>
          </div>
        ))}
      </Container>

      <button onClick={() => setAdvanced((a) => !a)} className="txt-compact-small-plus self-start rounded-full px-3 py-1.5 text-ui-fg-subtle hover:bg-ui-bg-subtle-hover">
        {advanced ? "▲ Hide advanced details" : "▼ Advanced details (payments, fulfilment, edits, JSON)"}
      </button>
    </div>
  )
}

export const config = defineWidgetConfig({ zone: "order.details.before" })
export default OrderCockpit
