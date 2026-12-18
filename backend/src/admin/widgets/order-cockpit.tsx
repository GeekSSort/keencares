import { defineWidgetConfig } from "@medusajs/admin-sdk"
import type { AdminOrder, DetailWidgetProps } from "@medusajs/framework/types"
import { ArrowUpRightMini, Check, Phone, TruckFast } from "@medusajs/icons"
import { Badge, Button, Container, Input, Skeleton, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useRef, useState } from "react"
import { bookCourier, Courier, COURIER_NAMES, courierName, COURIERS, decide, getOrderKc, markDeliveredByHand, openPrint, restock, RISK_COLOR, RISK_LABEL, syncCouriers, taka } from "../lib/kc"
import { useT } from "../lib/lang.js"

const STEPS = [
  { key: "placed", label: "Placed", bn: "অর্ডার এসেছে" },
  { key: "confirmed", label: "Confirmed", bn: "নিশ্চিত" },
  { key: "shipped", label: "With courier", bn: "কুরিয়ারে" },
  { key: "delivered", label: "Delivered", bn: "পৌঁছেছে" },
] as const
const ADV_KEY = "kc-order-advanced"
const RISK_BN: Record<string, string> = { low: "ঝুঁকি কম", medium: "মাঝারি ঝুঁকি", high: "বেশি ঝুঁকি" }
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
  const t = useT()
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
    const later = setTimeout(apply, 600)
    return () => {
      mo.disconnect()
      clearTimeout(later)
    }
  }, [advanced, data])

  const refresh = () => {
    qc.invalidateQueries({ queryKey: ["kc-order", order.id] })
    qc.invalidateQueries({ queryKey: ["orders"] })
    qc.invalidateQueries({ queryKey: ["order"] })
  }
  const decideM = useMutation({
    mutationFn: (d: "confirmed" | "cancelled") => decide(order.id, d, note || undefined),
    onSuccess: (_r, d) => { toast.success(d === "confirmed" ? t("Confirmed. The customer got an SMS.", "নিশ্চিত হয়েছে। ক্রেতা SMS পেয়েছে।") : t("Order cancelled", "অর্ডার বাতিল হয়েছে")); refresh() },
    onError: (e: any) => toast.error(e.message),
  })
  const bookM = useMutation({
    mutationFn: (c: Courier) => bookCourier(order.id, c, note || undefined),
    onSuccess: (r) => { toast.success(t(`Booked with ${courierName(r.courier.name)} · ${r.courier.tracking_code}`, `${courierName(r.courier.name)}-এ বুক হয়েছে · ${r.courier.tracking_code}`)); refresh() },
    onError: (e: any) => toast.error(e.message),
  })
  const syncM = useMutation({
    mutationFn: syncCouriers,
    onSuccess: (r) => { toast.success(r.changed ? t("Status updated", "অবস্থা আপডেট হয়েছে") : t("No change from the courier yet", "কুরিয়ার থেকে এখনো নতুন কিছু নেই")); refresh() },
    onError: (e: any) => toast.error(t("Could not reach the courier", "কুরিয়ারের সাথে যোগাযোগ হয়নি"), { description: e?.message }),
  })
  // marking delivered by hand: which courier it really was, and the tracking number from their panel
  const [handOpen, setHandOpen] = useState(false)
  const [handCourier, setHandCourier] = useState<Courier | "other" | null>(null)
  const [handOther, setHandOther] = useState("")
  const [handTracking, setHandTracking] = useState("")
  const deliverM = useMutation({
    mutationFn: (v: { courier?: string; tracking?: string }) => markDeliveredByHand(order.id, v),
    onSuccess: () => {
      toast.success(t("Marked delivered. The customer got the thank-you SMS.", "পৌঁছেছে বলে লেখা হলো। ক্রেতা ধন্যবাদ SMS পেয়েছে।"))
      setHandOpen(false); setHandOther(""); setHandTracking("")
      refresh()
    },
    onError: (e: any) => toast.error(t("Could not mark it delivered", "সেভ হয়নি"), { description: e?.message }),
  })
  const restockM = useMutation({
    mutationFn: (undo: boolean) => restock(order.id, undo),
    onSuccess: (r, undo) => {
      if (undo) toast.success(t(`${r.pieces} pieces taken off the shelf again`, `${r.pieces}টি আবার স্টক থেকে বাদ গেল`), { description: r.short ? t(`${r.short} were no longer on the shelf. Check the count on Inventory.`, `${r.short}টি আর তাকে ছিল না। স্টক পাতায় গুনে দেখুন।`) : undefined })
      else toast.success(r.pieces ? t(`${r.pieces} pieces back on the shelf`, `${r.pieces}টি স্টকে ফিরল`) : t("Marked as back", "ফেরত এসেছে বলে লেখা হলো"), { description: [r.uncounted?.length ? t(`Not counted, so unchanged: ${r.uncounted.join(", ")}`, `গোনা হয় না, তাই বদলায়নি: ${r.uncounted.join(", ")}`) : "", r.failed?.length ? t(`Could not add: ${r.failed.join(", ")}. Correct those on Inventory.`, `যোগ হয়নি: ${r.failed.join(", ")}। স্টক পাতায় ঠিক করুন।`) : ""].filter(Boolean).join(" ") || undefined })
      refresh()
    },
    onError: (e: any) => toast.error(t("Stock not changed", "স্টক বদলায়নি"), { description: e?.message }),
  })
  const goodsBack = async () => {
    if (await prompt({ title: t("The parcel is back in your hands?", "পার্সেল কি হাতে ফিরেছে?"), description: t("Its pieces are added to the shelf count. Press No if you already counted them in on Inventory.", "এর পণ্যগুলো স্টকে যোগ হবে। স্টক পাতায় আগেই গুনে তুলে থাকলে “না” চাপুন।"), confirmText: t("Yes, add to stock", "হ্যাঁ, স্টকে তুলুন"), cancelText: t("No", "না") })) restockM.mutate(false)
  }
  const cancel = async () => {
    if (await prompt({ title: t("Cancel this order?", "অর্ডার বাতিল করবেন?"), description: t("The customer gets an SMS saying it was cancelled.", "ক্রেতা বাতিলের SMS পাবে।"), confirmText: t("Cancel order", "অর্ডার বাতিল করুন"), cancelText: t("Keep order", "রাখুন") })) decideM.mutate("cancelled")
  }


  if (isError) {
    return (
      <Container ref={root as any} className="flex items-center justify-between gap-4 p-6">
        <Text size="small" className="text-ui-fg-subtle">{t("Could not load this order's panel.", "অর্ডারের তথ্য আনা যায়নি।")}</Text>
        <Button size="small" variant="secondary" onClick={() => refetch()}>{t("Try again", "আবার চেষ্টা করুন")}</Button>
      </Container>
    )
  }
  if (isLoading || !data) {
    return (
      <Container ref={root as any} className="space-y-5 p-6" aria-busy="true" aria-label={t("Loading order", "অর্ডার আসছে")}>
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
  const first = d.customer.name.split(" ")[0] || t("the customer", "ক্রেতা")
  const tel = d.customer.phone ? d.customer.phone.replace(/^\+?88/, "") : ""
  const wa = tel ? `https://wa.me/88${tel}` : ""

  // it records the money and texts the customer, and there is no way back, so the order and the amount are read out first
  const markDelivered = async () => {
    const yes = await prompt({ title: t(`Order #${d.display_id}: has the customer got it?`, `অর্ডার #${d.display_id}: ক্রেতা কি পেয়েছে?`), description: d.cod && !d.paid ? t(`${d.customer.name} · ${taka(d.money.total)} in cash is recorded as received. This cannot be undone.`, `${d.customer.name} · নগদ ${taka(d.money.total)} পাওয়া গেছে বলে লেখা হবে। আর ফেরানো যাবে না।`) : t(`${d.customer.name} · This cannot be undone.`, `${d.customer.name} · আর ফেরানো যাবে না।`), confirmText: t("Yes, delivered", "হ্যাঁ, পেয়েছে"), cancelText: t("No", "না") })
    if (yes) deliverM.mutate({ courier: handPick === "other" ? handOther.trim() : handPick, tracking: handTracking.trim() })
  }

  // ---- the one thing to do now ----
  let next: { title: string; body: React.ReactNode }
  if (d.stage === "cancelled") {
    next = { title: t("This order is cancelled", "অর্ডারটি বাতিল হয়েছে"), body: <Text size="small">{t("Nothing to do.", "আর কিছু করার নেই।")} {d.staff_note ? `${t("Note", "নোট")}: ${d.staff_note}` : ""}</Text> }
  } else if (d.stage === "returned") {
    next = {
      title: t(`${courierName(d.courier?.name)} cancelled or returned this parcel`, `${courierName(d.courier?.name)} পার্সেলটি বাতিল বা ফেরত দিয়েছে`),
      body: (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-ui-bg-base px-3 py-1.5 font-mono text-[14px] font-semibold text-ui-fg-base shadow-borders-base">{d.courier?.tracking_code}</span>
            <Badge size="2xsmall" color="red">{d.courier?.courier_status || d.courier?.status}</Badge>
          </div>
          <Text size="small" className="max-w-[65ch]">
            {d.restocked != null ? (d.restocked ? t(`The goods are back on the shelf (${d.restocked} pieces added).`, `পণ্য স্টকে ফিরেছে (${d.restocked}টি যোগ হয়েছে)।`) : t("The goods are marked as back. Their stock is not counted, so no number changed.", "পণ্য ফিরেছে বলে লেখা আছে। এগুলোর স্টক গোনা হয় না, তাই কোনো সংখ্যা বদলায়নি।")) : t(`When the parcel is really back in the shop, press "Goods are back". Call ${first} if you need to know what happened.`, `পার্সেল সত্যিই দোকানে ফিরলে “মাল ফেরত এসেছে” চাপুন। কী হয়েছে জানতে ${first}-কে কল করুন।`)}
            {d.paid && !d.cod ? t(" The customer already paid: refund them separately.", " ক্রেতা আগেই টাকা দিয়েছে: আলাদা করে ফেরত দিন।") : ""}
          </Text>
          <div className="flex flex-wrap gap-2">
            {tel && <a href={`tel:${tel}`} className={`${linkButton} bg-ui-bg-base text-ui-fg-base shadow-buttons-neutral hover:bg-ui-bg-base-hover`}><Phone /> {t("Call", "কল করুন")} {tel}</a>}
            {d.restocked != null ? (
              <Button size="small" variant="secondary" isLoading={restockM.isPending} onClick={() => restockM.mutate(true)}>{t("Undo: not back after all", "ফিরিয়ে নিন: আসলে ফেরেনি")}</Button>
            ) : (
              <>
                <Button size="small" isLoading={restockM.isPending} onClick={goodsBack}>{t("Goods are back: add to stock", "মাল ফেরত এসেছে: স্টকে তুলুন")}</Button>
                <Button size="small" variant="secondary" isLoading={deliverM.isPending} onClick={() => setHandOpen(true)}>{t("Delivered by hand", "নিজে পৌঁছে দিয়েছি")}</Button>
              </>
            )}
          </div>
        </div>
      ),
    }
  } else if (d.stage === "placed") {
    next = {
      title: t(`Step 1 · Call ${first} to confirm`, `ধাপ 1 · ${first}-কে কল করে নিশ্চিত করুন`),
      body: (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            {tel && <a href={`tel:${tel}`} className={`${linkButton} bg-ui-button-inverted tabular-nums text-ui-fg-on-color hover:bg-ui-button-inverted-hover`}><Phone /> {t("Call", "কল করুন")} {tel}</a>}
            {wa && <a href={wa} target="_blank" rel="noreferrer" className={`${linkButton} bg-ui-bg-base text-ui-fg-base shadow-buttons-neutral hover:bg-ui-bg-base-hover`}>WhatsApp <ArrowUpRightMini /></a>}
            <Badge size="2xsmall" color={RISK_COLOR[d.risk.level]}>{t(RISK_LABEL[d.risk.level], RISK_BN[d.risk.level] || RISK_LABEL[d.risk.level])} · {d.risk.score}/100</Badge>
          </div>
          <Text size="xsmall" className="text-ui-fg-subtle">{d.risk.reasons.join(" · ")}</Text>
          <Text size="xsmall" className="max-w-[65ch] text-ui-fg-subtle">{t("The customer also got an SMS link. If they tap it, this step completes by itself.", "ক্রেতা SMS-এ একটি লিংকও পেয়েছে। সে চাপলে এই ধাপ নিজে থেকেই হয়ে যাবে।")}</Text>
          <Input size="small" placeholder={t("Note from the call (optional)", "কলের নোট (চাইলে)")} aria-label={t("Note from the call", "কলের নোট")} value={note} onChange={(e) => setNote(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <Button size="small" isLoading={decideM.isPending && decideM.variables === "confirmed"} onClick={() => decideM.mutate("confirmed")}><Check /> {t("Customer confirmed", "ক্রেতা নিশ্চিত করেছে")}</Button>
            <Button size="small" variant="secondary" isLoading={decideM.isPending && decideM.variables === "cancelled"} onClick={cancel}>{t("Cancel order", "অর্ডার বাতিল")}</Button>
            <Button size="small" variant="secondary" isLoading={deliverM.isPending} onClick={() => setHandOpen(true)}>{t("Delivered by hand", "নিজে পৌঁছে দিয়েছি")}</Button>
          </div>
        </div>
      ),
    }
  } else if (d.stage === "confirmed") {
    const none = !offered.some((c) => d.couriers[c])
    next = {
      title: t("Step 2 · Pack it and book the courier", "ধাপ 2 · প্যাক করে কুরিয়ার বুক করুন"),
      body: (
        <div className="flex flex-col gap-3">
          <Text size="small" className="max-w-[65ch]">{t(`Print the packing slip, pack the items, then book. The tracking number is texted to ${first} automatically.`, `প্যাকিং স্লিপ প্রিন্ট করুন, প্যাক করুন, তারপর বুক করুন। ট্র্যাকিং নম্বর ${first}-এর কাছে SMS-এ চলে যাবে।`)}</Text>
          <div className="flex flex-wrap gap-2">
            <Button size="small" variant="secondary" onClick={() => openPrint("slip", [order.id])}>{t("Print packing slip", "প্যাকিং স্লিপ প্রিন্ট")}</Button>
            {offered.map((c) => (
              <Button key={c} size="small" disabled={!d.couriers[c]} isLoading={bookM.isPending && bookM.variables === c} onClick={() => bookM.mutate(c)}>
                <TruckFast /> {t(`Book ${COURIER_NAMES[c]}`, `${COURIER_NAMES[c]} বুক করুন`)}
              </Button>
            ))}
            <Button size="small" variant="secondary" isLoading={deliverM.isPending} onClick={() => setHandOpen(true)}>{t("Delivered by hand", "নিজে পৌঁছে দিয়েছি")}</Button>
            <Button size="small" variant="secondary" isLoading={decideM.isPending && decideM.variables === "cancelled"} onClick={cancel}>{t("Cancel order", "অর্ডার বাতিল")}</Button>
          </div>
          {none && <Text size="xsmall" className="text-ui-fg-muted">{t("Add a courier's keys on Courier settings to book from here.", "এখান থেকে বুক করতে Courier settings-এ কুরিয়ারের চাবি দিন।")}</Text>}
        </div>
      ),
    }
  } else if (d.stage === "shipped") {
    next = {
      title: t(`Step 3 · On the way with ${courierName(d.courier?.name)}`, `ধাপ 3 · ${courierName(d.courier?.name)}-এর সাথে পথে আছে`),
      body: (
        <div className="flex flex-col gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-md bg-ui-bg-base px-3 py-1.5 font-mono text-[14px] font-semibold text-ui-fg-base shadow-borders-base">{d.courier?.tracking_code}</span>
            <Badge size="2xsmall" color="grey">{d.courier?.courier_status || d.courier?.status}</Badge>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button size="small" variant="secondary" onClick={() => openPrint("label", [order.id])}>{t("Print label", "লেবেল প্রিন্ট")}</Button>
            {d.courier?.tracking_url && <a href={d.courier.tracking_url} target="_blank" rel="noreferrer" className={`${linkButton} bg-ui-bg-base text-ui-fg-base shadow-buttons-neutral hover:bg-ui-bg-base-hover`}>{t("Courier tracking", "কুরিয়ার ট্র্যাকিং")} <ArrowUpRightMini /></a>}
            <Button size="small" variant="secondary" isLoading={syncM.isPending} onClick={() => syncM.mutate()}>{t("Check status now", "এখন অবস্থা দেখুন")}</Button>
            <Button size="small" variant="secondary" isLoading={deliverM.isPending} onClick={() => setHandOpen(true)}>{t("Delivered by hand", "নিজে পৌঁছে দিয়েছি")}</Button>
          </div>
          <Text size="xsmall" className="max-w-[65ch] text-ui-fg-muted">{t(`Checked automatically every 30 minutes. When it's delivered, the cash is recorded and ${first} gets a thank-you SMS.`, `প্রতি 30 মিনিটে নিজে থেকে দেখা হয়। পৌঁছালে টাকার হিসাব উঠে যাবে আর ${first} ধন্যবাদ SMS পাবে।`)}</Text>
        </div>
      ),
    }
  } else {
    next = { title: t("Delivered. All done.", "পৌঁছে গেছে। কাজ শেষ।"), body: <Text size="small">{d.cod ? t(`Cash ${taka(d.money.total)} collected.`, `নগদ ${taka(d.money.total)} পাওয়া গেছে।`) : t("Paid online.", "অনলাইনে পরিশোধ।")} {t(`${first} was asked for a review.`, `${first}-কে রিভিউ দিতে বলা হয়েছে।`)}</Text> }
  }

  return (
    <div ref={root} className="flex flex-col gap-3">
      <Container className="overflow-hidden p-0">
        {/* title + progress */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-6 pt-5">
          <div>
            <p className="text-[24px] font-semibold leading-none tracking-tight tabular-nums text-ui-fg-base">{t("Order", "অর্ডার")} #{d.display_id}</p>
            <Text size="xsmall" className="mt-1.5 tabular-nums text-ui-fg-muted">{new Date(d.created_at).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short" })}</Text>
          </div>
          <div className="flex gap-2">
            <Button size="small" variant="secondary" onClick={() => openPrint("invoice", [order.id])}>{t("Invoice", "ইনভয়েস")}</Button>
            {!["cancelled", "returned", "delivered"].includes(d.stage) && (
              <>
                <Button size="small" variant="secondary" onClick={() => openPrint("slip", [order.id])}>{t("Packing slip", "প্যাকিং স্লিপ")}</Button>
                <Button size="small" variant="secondary" onClick={() => openPrint("label", [order.id])}>{t("Label", "লেবেল")}</Button>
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
                <span className={`txt-compact-xsmall-plus mt-1.5 ${i <= at ? "text-ui-fg-base" : "text-ui-fg-muted"}`}>{t(s.label, s.bn)}</span>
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
            <p className="mb-3 text-[16px] font-semibold tracking-tight text-ui-fg-base">{t("Delivered by hand", "নিজে পৌঁছে দিয়েছি")}</p>
            <div className="flex flex-wrap items-end gap-3">
              <div className="space-y-1">
                <Text size="xsmall" className="text-ui-fg-subtle">{t("Which courier?", "কোন কুরিয়ার?")}</Text>
                <div className="flex gap-1.5">
                  {([...handChoices, "other"] as const).map((c) => (
                    <button key={c} type="button" onClick={() => setHandCourier(c)}
                      className={`txt-compact-small-plus h-8 rounded-full px-3 ${handPick === c ? "bg-ui-bg-highlight text-ui-fg-interactive shadow-[0_0_0_2px_#00873F]" : "bg-ui-bg-base text-ui-fg-subtle hover:bg-ui-bg-subtle-hover"}`}>
                      {c === "other" ? t("Other / our own man", "অন্য / নিজেদের লোক") : COURIER_NAMES[c]}
                    </button>
                  ))}
                </div>
              </div>
              {handPick === "other" && (
                <div className="space-y-1">
                  <Text size="xsmall" className="text-ui-fg-subtle">{t("Courier or rider's name", "কে পৌঁছে দিল")}</Text>
                  <Input size="small" value={handOther} onChange={(e) => setHandOther(e.target.value)} placeholder={t("e.g. RedX, or a name", "যেমন: RedX, বা একটি নাম")} className="w-40" />
                </div>
              )}
              <div className="space-y-1">
                <Text size="xsmall" className="text-ui-fg-subtle">{t("Tracking ID (from the courier's panel, optional)", "ট্র্যাকিং আইডি (থাকলে)")}</Text>
                <Input size="small" value={handTracking} onChange={(e) => setHandTracking(e.target.value)} placeholder="e.g. 8345H291" className="w-56 font-mono" />
              </div>
              <div className="flex gap-2">
                <Button size="small" isLoading={deliverM.isPending} onClick={markDelivered}>{t("Mark delivered", "পৌঁছেছে, সেভ করুন")}</Button>
                <Button size="small" variant="secondary" onClick={() => setHandOpen(false)}>{t("Cancel", "বাতিল")}</Button>
              </div>
            </div>
            <Text size="xsmall" className="mt-3 max-w-[65ch] text-ui-fg-muted">{t("The cash is recorded as collected and the customer gets the thank-you SMS. With a tracking ID the parcel is also marked shipped, so the order's history stays true.", "টাকা পাওয়া গেছে বলে লেখা হবে আর ক্রেতা ধন্যবাদ SMS পাবে।")}</Text>
          </div>
        )}
      </Container>

      <div className="grid gap-3 md:grid-cols-2">
        <Container className="p-5">
          <p className={caption}>{t("Customer", "ক্রেতা")}</p>
          <p className="mt-1 text-[16px] font-semibold text-ui-fg-base">{d.customer.name || t("No name given", "নাম দেওয়া নেই")}</p>
          {d.customer.phone && <a href={`tel:${tel}`} className="txt-compact-small-plus tabular-nums text-ui-fg-interactive hover:text-ui-fg-interactive-hover">{tel}</a>}
          <Text size="small" className="mt-1">{d.customer.address}</Text>
          {d.customer.city && <Badge size="2xsmall" className="mt-1">{d.customer.city}</Badge>}
          {d.customer.email && <Text size="xsmall" className="mt-2 text-ui-fg-muted">{d.customer.email}</Text>}
          {d.rider_note && (
            <div className="mt-3 rounded-lg border border-ui-tag-orange-border bg-ui-tag-orange-bg px-3 py-2">
              <p className={caption}>{t("Note for the rider", "রাইডারের জন্য নোট")}</p>
              <Text size="small">{d.rider_note}</Text>
            </div>
          )}
          <Text size="xsmall" className="mt-3 tabular-nums text-ui-fg-muted">{t(`${d.risk.orders} earlier order(s) from this number`, `এই নম্বর থেকে আগে ${d.risk.orders}টি অর্ডার`)}</Text>
        </Container>
        <Container className="p-5">
          <p className={caption}>{t("Money", "টাকা")}</p>
          <p className="mt-1 text-[16px] font-semibold tabular-nums text-ui-fg-base">
            {d.stage === "cancelled" || (d.stage === "returned" && !d.paid) ? t("Nothing to collect", "কিছু নিতে হবে না") : d.cod ? (d.paid ? t(`Cash ${taka(d.money.total)} collected`, `নগদ ${taka(d.money.total)} পাওয়া গেছে`) : t(`Collect ${taka(d.money.total)} in cash`, `নগদ ${taka(d.money.total)} নিতে হবে`)) : t(`Paid ${taka(d.money.total)} by ${d.payment_label}`, `${taka(d.money.total)} পরিশোধ, ${d.payment_label}`)}
          </p>
          <dl className="mt-3 flex flex-col gap-1 text-[13px] tabular-nums">
            <div className="flex justify-between"><dt className="text-ui-fg-subtle">{t("Items", "পণ্য")}</dt><dd>{taka(d.money.items)}</dd></div>
            {d.money.discount > 0 && <div className="flex justify-between"><dt className="text-ui-fg-subtle">{t("Discount", "ছাড়")}</dt><dd>−{taka(d.money.discount)}</dd></div>}
            <div className="flex justify-between"><dt className="text-ui-fg-subtle">{t("Delivery", "ডেলিভারি")}</dt><dd>{d.money.delivery ? taka(d.money.delivery) : t("Free", "ফ্রি")}</dd></div>
            <div className="mt-1 flex justify-between border-t border-ui-border-base pt-1.5 font-semibold"><dt>{t("Total", "মোট")}</dt><dd>{taka(d.money.total)}</dd></div>
          </dl>
        </Container>
      </div>

      <Container className="divide-y p-0">
        <div className="px-5 py-3">
          <Text size="small" weight="plus" className="tabular-nums">{t("Items", "পণ্য")} ({d.items.reduce((n, i) => n + i.quantity, 0)})</Text>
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
        {advanced ? t("Hide advanced details", "বাড়তি তথ্য লুকান") : t("Show advanced details (payments, fulfilment, edits, JSON)", "বাড়তি তথ্য দেখান (ডেভেলপারের জন্য)")}
      </button>
    </div>
  )
}

export const config = defineWidgetConfig({ zone: "order.details.before" })
export default OrderCockpit
