import { Button, Container, Input, Label, Switch, Text, toast, usePrompt } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect } from "react"
import { digitsOnly } from "../../lib/digits"
import { useDraft } from "../../lib/drafts"
import { T, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"

export type Delivery = { inside_fee: number; outside_fee: number; free_over: number; from_admin: boolean }
export const useDelivery = () => useQuery({ queryKey: ["kc-delivery"], queryFn: () => sdk.client.fetch<{ delivery: Delivery; shop_url: string }>("/admin/kc/delivery") })
export const money = (n: number) => `৳${n.toLocaleString("en-IN")}`

const whole = (s: string, max: number) => (/^\d+$/.test(s) && Number(s) <= max ? Number(s) : null)

/** Shop settings: the two delivery charges and free delivery. Saving changes what the checkout charges and what the shop prints together. */
const DeliveryFees = () => {
  const qc = useQueryClient()
  const t = useT()
  const prompt = usePrompt()
  const { data, isError } = useDelivery()
  // only what the owner changed; everything else shows what the checkout charges now
  const [edit, setEdit] = useDraft<{ inside: string; outside: string; free: boolean; over: string }>("delivery")
  const live = data?.delivery
  const inside = edit.inside ?? String(live?.inside_fee ?? "")
  const outside = edit.outside ?? String(live?.outside_fee ?? "")
  const free = edit.free ?? !!live?.free_over
  const over = edit.over ?? (live?.free_over ? String(live.free_over) : "")
  const nIn = whole(inside, 10000), nOut = whole(outside, 10000), nOver = free ? whole(over, 1000000) : 0
  const ok = nIn !== null && nOut !== null && nOver !== null && (!free || nOver > 0)
  const change: Record<string, number> = {}
  if (live && ok) {
    if (nIn !== live.inside_fee) change.inside_fee = nIn!
    if (nOut !== live.outside_fee) change.outside_fee = nOut!
    if (nOver !== live.free_over) change.free_over = nOver!
  }
  const dirty = Object.keys(change).length > 0
  const typed = Object.keys(edit).length > 0
  useEffect(() => { if (live && ok && typed && !dirty) setEdit({}) }, [!!live, ok, typed, dirty])

  const save = useMutation({
    mutationFn: () => sdk.client.fetch<{ delivery: Delivery; shop_url: string }>("/admin/kc/delivery", { method: "POST", body: change }),
    onSuccess: (r) => {
      toast.success(t("Delivery charge saved", "ডেলিভারি চার্জ সেভ হয়েছে"), { description: t("Checkout charges it now. The shop's pages change within a few minutes.", "চেকআউটে এখনই কাজ করছে। দোকানের লেখা কয়েক মিনিটের মধ্যে বদলে যাবে।") })
      qc.setQueryData(["kc-delivery"], r)
      setEdit({})
    },
    onError: (e: any) => { toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }); qc.invalidateQueries({ queryKey: ["kc-delivery"] }) },
  })

  // "80" typed after "70" is 7080: asked once before it reaches the checkout
  const odd = ok && ((nIn! > 500 && change.inside_fee !== undefined) || (nOut! > 500 && change.outside_fee !== undefined) || (nOver! > 0 && nOver! < 500 && change.free_over !== undefined))
  const submit = async () => {
    if (!dirty || save.isPending) return
    if (odd && !(await prompt({
      title: t("Is this amount right?", "সংখ্যাটা কি ঠিক?"),
      description: `${t("Inside Dhaka", "ঢাকার ভিতরে")} ${money(nIn!)}, ${t("outside Dhaka", "ঢাকার বাইরে")} ${money(nOut!)}. ${nOver! > 0 ? t(`Free delivery from ${money(nOver!)}.`, `${money(nOver!)} থেকে ডেলিভারি ফ্রি।`) : t("No free delivery.", "ফ্রি ডেলিভারি নেই।")}`,
      confirmText: t("Yes, save it", "হ্যাঁ, সেভ করুন"),
      cancelText: t("No, let me fix it", "না, ঠিক করি"),
    }))) return
    save.mutate()
  }

  if (isError) return <Container className="px-6 py-4"><Text size="small" className="text-ui-fg-subtle"><T en="Could not load the delivery charge. Reload the page." bn="ডেলিভারি চার্জ লোড হয়নি। পেজটা আবার খুলুন।" /></Text></Container>
  if (!live) return <Container className="px-6 py-4"><Text size="small" className="text-ui-fg-subtle"><T en="Loading…" bn="লোড হচ্ছে…" /></Text></Container>

  const feeBox = (id: string, label: string, value: string, bad: boolean, set: (v: string) => void) => (
    <div className="space-y-1">
      <Label htmlFor={id}>{label}</Label>
      <Input id={id} type="text" inputMode="numeric" className="tabular-nums" aria-invalid={bad} value={value} onFocus={(e) => e.target.select()} onChange={(e) => set(digitsOnly(e.target.value))} />
    </div>
  )
  return (
    <Container className="px-6 py-4">
      <form className="max-w-[520px] space-y-5" onSubmit={(e) => { e.preventDefault(); submit() }}>
        <div className="grid gap-4 sm:grid-cols-2">
          {feeBox("dl-in", t("Inside Dhaka (৳)", "ঢাকার ভিতরে (৳)"), inside, nIn === null, (v) => setEdit({ ...edit, inside: v }))}
          {feeBox("dl-out", t("Outside Dhaka (৳)", "ঢাকার বাইরে (৳)"), outside, nOut === null, (v) => setEdit({ ...edit, outside: v }))}
        </div>
        <div className="space-y-3 border-t pt-4">
          <div className="flex items-center gap-3">
            <Switch id="dl-free-on" className="shrink-0" checked={free} onCheckedChange={(v) => setEdit({ ...edit, free: v })} />
            <Label htmlFor="dl-free-on" className="cursor-pointer"><T en="Free delivery on big orders" bn="বড় অর্ডারে ডেলিভারি ফ্রি" /></Label>
          </div>
          {free && (
            <div className="space-y-1 sm:max-w-[248px]">
              <Label htmlFor="dl-over"><T en="Free from this amount (৳)" bn="কত টাকার কেনাকাটায় ফ্রি (৳)" /></Label>
              <Input id="dl-over" type="text" inputMode="numeric" className="tabular-nums" placeholder="3000" value={over} onFocus={(e) => e.target.select()} onChange={(e) => setEdit({ ...edit, over: digitsOnly(e.target.value) })} />
            </div>
          )}
        </div>
        <div className="rounded-lg bg-ui-bg-subtle px-4 py-3" aria-live="polite">
          <Text size="xsmall" weight="plus" className="uppercase tracking-wide text-ui-fg-muted"><T en="What the customer pays" bn="ক্রেতা যা দেবেন" /></Text>
          <Text size="small" className="mt-1 text-ui-fg-base">
            {ok
              ? `${t("Inside Dhaka", "ঢাকার ভিতরে")} ${money(nIn!)}, ${t("outside Dhaka", "ঢাকার বাইরে")} ${money(nOut!)}. ${nOver! > 0 ? t(`Orders of ${money(nOver!)} or more are delivered free.`, `${money(nOver!)} বা তার বেশি কেনাকাটায় ডেলিভারি ফ্রি।`) : t("No free delivery.", "ফ্রি ডেলিভারি নেই।")}`
              : t("Type whole taka in every box.", "প্রতিটি ঘরে পুরো টাকার সংখ্যা লিখুন।")}
          </Text>
        </div>
        <Button type="submit" className="w-full sm:w-auto" disabled={!dirty} isLoading={save.isPending}><T en="Save" bn="সেভ" /></Button>
      </form>
    </Container>
  )
}

export default DeliveryFees
