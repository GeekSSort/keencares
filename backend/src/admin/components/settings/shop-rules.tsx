import { Button, Container, Heading, Input, Label, Text, toast } from "@medusajs/ui"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { useEffect, useState } from "react"
import { digitsOnly } from "../../lib/digits"
import { T, useT } from "../../lib/lang"
import { sdk } from "../../lib/sdk"
import { numberBox } from "../../lib/number-box.js"

type Rules = { cashier_discount_max: number | null; owner_phone: string }

/** Shop settings: how much a cashier may take off a sale, and the number that gets the end-of-day SMS. */
const ShopRules = () => {
  const qc = useQueryClient()
  const t = useT()
  const { data } = useQuery({ queryKey: ["kc-rules"], queryFn: () => sdk.client.fetch<{ rules: Rules }>("/admin/kc/rules") })
  const [max, setMax] = useState("")
  const [phone, setPhone] = useState("")
  useEffect(() => { if (data) { setMax(data.rules.cashier_discount_max === null ? "" : String(data.rules.cashier_discount_max)); setPhone(data.rules.owner_phone) } }, [data])
  const n = Number(max)
  const maxOk = max === "" || (Number.isInteger(n) && n >= 0 && n <= 100)
  const phoneOk = phone === "" || /^01[3-9]\d{8}$/.test(phone)
  const save = useMutation({
    mutationFn: () => sdk.client.fetch<{ rules: Rules }>("/admin/kc/rules", { method: "POST", body: { cashier_discount_max: max === "" ? null : n, owner_phone: phone || null } }),
    onSuccess: () => { toast.success(t("Shop rules saved", "দোকানের নিয়ম সেভ হয়েছে")); qc.invalidateQueries({ queryKey: ["kc-rules"] }); qc.invalidateQueries({ queryKey: ["kc-counter"] }) },
    onError: (e: any) => toast.error(t("Not saved", "সেভ হয়নি"), { description: e.message }),
  })
  return (
    <Container className="space-y-4 px-6 py-4">
      <Heading level="h2"><T en="Shop rules" bn="দোকানের নিয়ম" /></Heading>
      {data && data.rules.cashier_discount_max === null && (
        <Text size="small" className="rounded-xl bg-ui-tag-orange-bg px-4 py-3">{t("Right now a cashier can give any discount, even the whole price. Type a limit below, for example 10, and Save.", "এখন ক্যাশিয়ার যত খুশি ছাড় দিতে পারে, পুরো দামও। নিচে একটি সীমা লিখুন, যেমন 10, তারপর সেভ করুন।")}</Text>
      )}
      <form className="flex flex-wrap items-start gap-x-6 gap-y-4" onSubmit={(e) => { e.preventDefault(); if (maxOk && phoneOk) save.mutate() }}>
        <div className="space-y-1">
          <Label htmlFor="r-max" size="small"><T en="Most a cashier can take off a sale (%)" bn="ক্যাশিয়ার সবচেয়ে বেশি কত ছাড় দিতে পারে (%)" /></Label>
          <Input id="r-max" min={0} max={100} step={1} placeholder={t("No limit", "সীমা নেই")} className="w-32 tabular-nums" value={max} {...numberBox((e) => setMax(e.target.value))} />
          <Text size="xsmall" className={maxOk ? "text-ui-fg-muted" : "text-ui-fg-error"}>{maxOk ? t("Empty = no limit. 0 = cashiers cannot give a discount. You can always give any.", "খালি = সীমা নেই। 0 = ক্যাশিয়ার ছাড় দিতে পারবে না। আপনি সব সময় যত খুশি দিতে পারেন।") : t("A whole number from 0 to 100.", "0 থেকে 100-এর মধ্যে পুরো সংখ্যা।")}</Text>
        </div>
        <div className="space-y-1">
          <Label htmlFor="r-phone" size="small"><T en="Your mobile number for the daily SMS" bn="রোজকার SMS-এর জন্য আপনার মোবাইল নম্বর" /></Label>
          <Input id="r-phone" inputMode="numeric" maxLength={11} placeholder="01XXXXXXXXX" className="w-44 tabular-nums" value={phone} onChange={(e) => setPhone(digitsOnly(e.target.value))} />
          <Text size="xsmall" className={phoneOk ? "text-ui-fg-muted" : "text-ui-fg-error"}>{phoneOk ? t("When the day is closed at the till: sales, profit and whether the cash matched.", "কাউন্টারে দিন শেষ করলে আসবে: বিক্রি, লাভ, আর নগদ মিলেছে কি না।") : t("11 digits, starting with 01.", "11 সংখ্যা, শুরু 01 দিয়ে।")}</Text>
        </div>
        <Button type="submit" className="mt-6" disabled={!maxOk || !phoneOk} isLoading={save.isPending}><T en="Save" bn="সেভ" /></Button>
      </form>
    </Container>
  )
}

export default ShopRules
