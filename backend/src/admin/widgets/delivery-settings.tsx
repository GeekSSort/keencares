import { defineWidgetConfig } from "@medusajs/admin-sdk"
import { Button, Container, Heading, Input, Label, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { T, useT } from "../lib/lang"
import { sdk } from "../lib/sdk"

type Delivery = { free_over: number; from_admin: boolean }

/** Settings > Store: the order amount from which delivery is free. Saving changes the checkout and the shop's texts together. */
const DeliverySettings = () => {
  const qc = useQueryClient()
  const t = useT()
  const { data } = useQuery({ queryKey: ["kc-delivery"], queryFn: () => sdk.client.fetch<{ delivery: Delivery }>("/admin/kc/delivery") })
  const [amount, setAmount] = useState("")
  useEffect(() => { if (data) setAmount(String(data.delivery.free_over)) }, [data])
  const n = Number(amount)
  const ok = amount !== "" && Number.isInteger(n) && n >= 0 && n <= 1000000
  const save = useMutation({
    mutationFn: () => sdk.client.fetch<{ delivery: Delivery }>("/admin/kc/delivery", { method: "POST", body: { free_over: n } }),
    onSuccess: (r) => {
      toast.success(r.delivery.free_over > 0 ? t(`Free delivery over ৳${r.delivery.free_over.toLocaleString("en-IN")}`, `৳${r.delivery.free_over.toLocaleString("en-IN")}-এর বেশি অর্ডারে ফ্রি ডেলিভারি`) : t("Free delivery is off", "ফ্রি ডেলিভারি বন্ধ"), {
        description: t("The checkout uses it now. The shop's texts pick it up within a minute.", "চেকআউটে এখনই কাজ করছে। দোকানের লেখা এক মিনিটের মধ্যে বদলে যাবে।"),
      })
      qc.invalidateQueries({ queryKey: ["kc-delivery"] })
    },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }),
  })
  const changed = !!data && n !== data.delivery.free_over
  return (
    <Container className="space-y-4 px-6 py-4">
      <Heading level="h2"><T en="Delivery" bn="ডেলিভারি" /></Heading>
      <form className="flex flex-wrap items-start gap-x-6 gap-y-4" onSubmit={(e) => { e.preventDefault(); if (ok && changed) save.mutate() }}>
        <div className="space-y-1">
          <Label htmlFor="dl-free" size="small"><T en="Free delivery on orders over (৳)" bn="কত টাকার বেশি অর্ডারে ডেলিভারি ফ্রি (৳)" /></Label>
          <Input id="dl-free" type="number" min={0} max={1000000} step={1} inputMode="numeric" className="w-40 tabular-nums" disabled={!data} value={amount} onChange={(e) => setAmount(e.target.value)} />
          <Text size="xsmall" className={ok || amount === "" ? "text-ui-fg-muted" : "text-ui-fg-error"}>
            {ok || amount === "" ? t("Whole taka. 0 = no free delivery. The delivery fees themselves do not change.", "পুরো টাকা। 0 = ফ্রি ডেলিভারি নেই। ডেলিভারি চার্জ বদলায় না।") : t("A whole number of taka, 0 or more.", "0 বা তার বেশি পুরো সংখ্যা।")}
          </Text>
          {data && !data.delivery.from_admin && (
            <Text size="xsmall" className="text-ui-fg-muted">
              <T en="Now using the server's setting. Saving here takes over from it." bn="এখন সার্ভারের সেটিং চলছে। এখানে সেভ করলে এটাই চলবে।" />
            </Text>
          )}
        </div>
        <Button type="submit" className="mt-6" disabled={!ok || !changed} isLoading={save.isPending}><T en="Save" bn="সেভ" /></Button>
      </form>
    </Container>
  )
}

export const config = defineWidgetConfig({ zone: "store.details.after" })
export default DeliverySettings
